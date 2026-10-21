import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { firmInviteHtml } from './invite-email'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')
const ownerId = '22222222-2222-4222-8222-222222222222'
const staffId = '55555555-5555-4555-8555-555555555555'
const clientId = '11111111-1111-4111-8111-111111111111'
const otherId = '66666666-6666-4666-8666-666666666666'
const unconfirmedId = '77777777-7777-4777-8777-777777777777'
const firmId = '44444444-4444-4444-8444-444444444444'
const fileId = '33333333-3333-4333-8333-333333333333'

let failed = 0

function assert(condition: unknown, message: string) {
    if (!condition) {
        failed += 1
        console.error(`FAIL ${message}`)
    } else {
        console.log(`ok ${message}`)
    }
}

async function main() {
    const html = firmInviteHtml({ firmName: '<Smith & Co>', clientName: 'Ada', inviteLink: 'https://example.com/signup?firm_invite=abc' })
    assert(html.includes('&lt;Smith &amp; Co&gt;'), 'firm name is escaped in the invite email')
    assert(!html.includes('<Smith'), 'raw firm markup is not inserted into the email')

    const invitesSql = readFileSync(join(root, 'database/firm-invites.sql'), 'utf8')
    const hasUploaded = invitesSql.slice(
        invitesSql.indexOf('CREATE OR REPLACE FUNCTION public.firm_client_has_uploaded'),
        invitesSql.indexOf('REVOKE ALL ON FUNCTION public.firm_client_has_uploaded'),
    )
    assert(hasUploaded.includes('RETURNS boolean'), 'upload check returns only a boolean')
    assert(!hasUploaded.includes('file_name'), 'upload check does not return file names')
    assert(/status IN \('invited', 'active'\)/.test(invitesSql), 'a seat is an invited or active client')
    assert(invitesSql.includes('This firm has used all of its vault seats.'), 'a full firm is blocked with a clear message')
    const issueFn = invitesSql.slice(
        invitesSql.indexOf('CREATE OR REPLACE FUNCTION public.issue_firm_client_invite'),
        invitesSql.indexOf('REVOKE ALL ON FUNCTION public.issue_firm_client_invite'),
    )
    assert(issueFn.includes('FROM public.firms WHERE id = p_firm_id FOR UPDATE'), 'the seat check locks the firm row')
    assert(issueFn.includes('unique_violation'), 'a duplicate open email is reported as an existing seat')
    assert(invitesSql.includes('firm_clients_open_email_key'), 'open client emails are unique per firm')
    assert(invitesSql.includes('ON public.firm_clients (firm_id, lower(email))'), 'the unique index uses the normalized email')
    const acceptFn = invitesSql.slice(
        invitesSql.indexOf('CREATE OR REPLACE FUNCTION public.accept_firm_client_invite(p_token text)'),
        invitesSql.indexOf('REVOKE ALL ON FUNCTION public.accept_firm_client_invite(text)'),
    )
    assert(!acceptFn.includes('p_user_id'), 'accept does not take a caller-supplied user id')
    assert(acceptFn.includes('auth.uid()'), 'accept uses the authenticated user')
    assert(acceptFn.includes('email_confirmed_at'), 'accept requires a confirmed email')
    assert(invitesSql.includes('DROP FUNCTION IF EXISTS public.accept_firm_client_invite(text, uuid)'), 'the old anonymous accept signature is removed')
    assert(
        invitesSql.includes('GRANT EXECUTE ON FUNCTION public.accept_firm_client_invite(text) TO authenticated'),
        'only a signed-in user can accept',
    )
    assert(!invitesSql.includes('accept_firm_client_invite(text, uuid) TO anon'), 'anonymous callers are not granted accept')

    const db = new PGlite({ extensions: { pgcrypto } })
    await db.exec(`
        CREATE EXTENSION IF NOT EXISTS pgcrypto;
        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE TABLE auth.users (
            id uuid PRIMARY KEY,
            email text,
            email_confirmed_at timestamptz
        );
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
        LANGUAGE sql STABLE AS $$
            SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
        $$;
        CREATE ROLE authenticated NOLOGIN;
        CREATE ROLE anon NOLOGIN;
        GRANT USAGE ON SCHEMA public TO authenticated, anon;
        CREATE TABLE public.files (
            id uuid PRIMARY KEY,
            user_id uuid NOT NULL,
            file_name text NOT NULL
        );
        ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
        GRANT SELECT ON public.files TO authenticated;
        CREATE POLICY own_files ON public.files FOR SELECT TO authenticated USING (user_id = auth.uid());
    `)
    await db.exec(readFileSync(join(root, 'database/firms-schema.sql'), 'utf8'))
    await db.exec(invitesSql)
    await db.exec(`
        INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
            ('${ownerId}', 'owner@example.com', NOW()),
            ('${staffId}', 'staff@example.com', NOW()),
            ('${clientId}', 'client@example.com', NOW()),
            ('${otherId}', 'other@example.com', NOW()),
            ('${unconfirmedId}', 'pending@example.com', NULL);
        INSERT INTO public.firms (id, name, slug, seat_limit, status)
        VALUES ('${firmId}', 'Smith Law', 'smith-law', 1, 'pilot');
        INSERT INTO public.firm_members (firm_id, user_id, role) VALUES
            ('${firmId}', '${ownerId}', 'owner'),
            ('${firmId}', '${staffId}', 'staff');
    `)

    async function asUser<T>(userId: string | null, role: 'authenticated' | 'anon', query: string): Promise<T[]> {
        await db.exec('RESET ROLE')
        await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId ?? ''}', false)`)
        await db.exec(`SET ROLE ${role}`)
        const result = await db.query<T>(query)
        await db.exec('RESET ROLE')
        return result.rows
    }

    async function fails(userId: string, query: string, message: string) {
        try {
            await asUser(userId, 'authenticated', query)
            assert(false, message)
        } catch (error) {
            const text = error instanceof Error ? error.message : String(error)
            assert(text.includes('vault seats') || text.includes('invite not found') || text.includes('already has a seat'), message)
        }
    }

    const first = await asUser<{ issue_firm_client_invite: string }>(
        ownerId,
        'authenticated',
        `SELECT public.issue_firm_client_invite('${firmId}', 'Ada Lovelace', 'client@example.com')`,
    )
    const token = first[0]?.issue_firm_client_invite
    assert(typeof token === 'string' && token.length === 43, 'invite token is 32 bytes of base64url')
    await fails(
        ownerId,
        `SELECT public.issue_firm_client_invite('${firmId}', 'Second', 'second@example.com')`,
        'inviting past the seat limit is blocked',
    )

    const invited = await asUser<{ id: string }>(
        ownerId,
        'authenticated',
        `SELECT id FROM public.firm_clients WHERE email = 'client@example.com'`,
    )
    await asUser(ownerId, 'authenticated', `SELECT public.revoke_firm_client_invite('${invited[0].id}')`)
    const freed = await asUser<{ n: number }>(
        ownerId,
        'authenticated',
        `SELECT count(*)::int AS n FROM public.firm_clients WHERE status IN ('invited', 'active')`,
    )
    assert(freed[0]?.n === 0, 'revoking a pending invite frees the seat')

    const second = await asUser<{ issue_firm_client_invite: string }>(
        ownerId,
        'authenticated',
        `SELECT public.issue_firm_client_invite('${firmId}', 'Ada Lovelace', 'client@example.com')`,
    )
    const openToken = second[0]?.issue_firm_client_invite ?? ''
    const open = await asUser<{ firm_invite_is_open: boolean }>(
        null,
        'anon',
        `SELECT public.firm_invite_is_open('${openToken}')`,
    )
    assert(open[0]?.firm_invite_is_open === true, 'a fresh invite link is open')

    try {
        await asUser(null, 'anon', `SELECT public.accept_firm_client_invite('${openToken}')`)
        assert(false, 'an anonymous caller cannot accept an invite')
    } catch (error) {
        const text = error instanceof Error ? error.message : String(error)
        assert(text.includes('permission denied'), 'an anonymous caller cannot accept an invite')
    }
    await fails(
        otherId,
        `SELECT public.accept_firm_client_invite('${openToken}')`,
        'a different email cannot accept the invite',
    )
    await asUser(clientId, 'authenticated', `SELECT public.accept_firm_client_invite('${openToken}')`)
    const accepted = await asUser<{ status: string }>(
        ownerId,
        'authenticated',
        `SELECT status FROM public.firm_clients WHERE email = 'client@example.com' AND status = 'active'`,
    )
    assert(accepted.length === 1, 'the invited email can accept')
    await fails(
        clientId,
        `SELECT public.accept_firm_client_invite('${openToken}')`,
        'an accepted invite cannot be used again',
    )
    const closed = await asUser<{ firm_invite_is_open: boolean }>(
        null,
        'anon',
        `SELECT public.firm_invite_is_open('${openToken}')`,
    )
    assert(closed[0]?.firm_invite_is_open === false, 'a used invite is not open')

    const activeId = await asUser<{ id: string }>(
        ownerId,
        'authenticated',
        `SELECT id FROM public.firm_clients WHERE status = 'active'`,
    )
    const before = await asUser<{ firm_client_has_uploaded: boolean }>(
        ownerId,
        'authenticated',
        `SELECT public.firm_client_has_uploaded('${activeId[0].id}')`,
    )
    assert(before[0]?.firm_client_has_uploaded === false, 'a client with no files has not uploaded')
    await db.exec(`INSERT INTO public.files (id, user_id, file_name) VALUES ('${fileId}', '${clientId}', 'will.pdf')`)
    const after = await asUser<{ firm_client_has_uploaded: boolean }>(
        ownerId,
        'authenticated',
        `SELECT public.firm_client_has_uploaded('${activeId[0].id}')`,
    )
    assert(after[0]?.firm_client_has_uploaded === true, 'the upload check is true after one file')
    const leaked = await asUser<{ n: number }>(ownerId, 'authenticated', 'SELECT count(*)::int AS n FROM public.files')
    assert(leaked[0]?.n === 0, 'the upload check does not let the firm read files')

    const ownerAudit = await asUser<{ n: number }>(
        ownerId,
        'authenticated',
        `SELECT count(*)::int AS n FROM public.firm_audit_log WHERE action IN ('invite', 'accept', 'revoke')`,
    )
    assert((ownerAudit[0]?.n ?? 0) >= 3, 'invite, accept, and revoke are in the owner audit log')
    const staffAudit = await asUser<{ n: number }>(staffId, 'authenticated', 'SELECT count(*)::int AS n FROM public.firm_audit_log')
    assert(staffAudit[0]?.n === 0, 'staff cannot read the owner audit log')

    await asUser(clientId, 'authenticated', 'SELECT public.leave_firm()')
    const left = await asUser<{ n: number }>(
        ownerId,
        'authenticated',
        `SELECT count(*)::int AS n FROM public.firm_clients WHERE status = 'active'`,
    )
    assert(left[0]?.n === 0, 'a client leaving frees the seat')
    const stillThere = await asUser<{ n: number }>(clientId, 'authenticated', 'SELECT count(*)::int AS n FROM public.files')
    assert(stillThere[0]?.n === 1, 'leaving the firm keeps the client vault')

    await db.exec(`UPDATE public.firms SET seat_limit = 5 WHERE id = '${firmId}'`)
    const pending = await asUser<{ issue_firm_client_invite: string }>(
        ownerId,
        'authenticated',
        `SELECT public.issue_firm_client_invite('${firmId}', 'Pending', 'pending@example.com')`,
    )
    const pendingToken = pending[0]?.issue_firm_client_invite ?? ''
    await fails(
        unconfirmedId,
        `SELECT public.accept_firm_client_invite('${pendingToken}')`,
        'an unconfirmed email cannot accept the invite',
    )
    const stillInvited = await asUser<{ status: string }>(
        ownerId,
        'authenticated',
        `SELECT status FROM public.firm_clients WHERE email = 'pending@example.com'`,
    )
    assert(stillInvited[0]?.status === 'invited', 'a failed accept leaves the invite open')

    await db.exec('RESET ROLE')
    let duplicateBlocked = false
    try {
        await db.exec(`
            INSERT INTO public.firm_clients (firm_id, name, email, status) VALUES
                ('${firmId}', 'Dup', 'dup@example.com', 'invited'),
                ('${firmId}', 'Dup', 'DUP@example.com', 'invited');
        `)
    } catch (error) {
        const text = error instanceof Error ? error.message : String(error)
        duplicateBlocked = text.includes('firm_clients_open_email_key')
    }
    assert(duplicateBlocked, 'one firm cannot hold two open seats for the same email')

    await db.exec(`
        INSERT INTO public.firm_clients (firm_id, name, email, status)
        VALUES ('${firmId}', 'Again', 'again@example.com', 'invited');
        UPDATE public.firm_clients SET status = 'revoked' WHERE email = 'again@example.com';
        INSERT INTO public.firm_clients (firm_id, name, email, status)
        VALUES ('${firmId}', 'Again', 'again@example.com', 'invited');
    `)
    const reopened = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.firm_clients WHERE lower(email) = 'again@example.com'`,
    )
    assert(reopened.rows[0]?.n === 2, 'a revoked client can be invited again')

    await db.close()
    if (failed > 0) {
        console.error(`${failed} failed`)
        process.exit(1)
    }
    console.log('Firm invite checks passed')
}

main().catch((error) => {
    console.error(error)
    process.exit(1)
})
