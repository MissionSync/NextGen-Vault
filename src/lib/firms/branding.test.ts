import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { assertLogoFile, contrastRatio, firmLogoUrl, readableBrandColor } from './brand-style'
import { firmInviteHtml } from './invite-email'
import { vaultEmailFrom } from '../vault/email-from'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')
const ownerA = '22222222-2222-4222-8222-222222222222'
const ownerB = '55555555-5555-4555-8555-555555555555'
const staffA = '66666666-6666-4666-8666-666666666666'
const firmA = '44444444-4444-4444-8444-444444444444'
const firmB = '77777777-7777-4777-8777-777777777777'

let failed = 0

function assert(condition: unknown, message: string) {
    if (!condition) {
        failed += 1
        console.error(`FAIL ${message}`)
    } else {
        console.log(`ok ${message}`)
    }
}

function assertThrows(fn: () => unknown, message: string) {
    try {
        fn()
        assert(false, message)
    } catch {
        assert(true, message)
    }
}

function walk(dir: string, found: string[] = []) {
    for (const entry of readdirSync(dir)) {
        const path = join(dir, entry)
        if (statSync(path).isDirectory()) {
            if (entry !== 'node_modules' && entry !== '.next') walk(path, found)
        } else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith('.test.ts')) {
            found.push(path)
        }
    }
    return found
}

assert(vaultEmailFrom('') === null, 'an empty sender is not configured')
assert(vaultEmailFrom('   ') === null, 'a blank sender is not configured')
assert(
    vaultEmailFrom('NextGen Vault <notifications@example.com>') === 'NextGen Vault <notifications@example.com>',
    'a configured sender is returned trimmed',
)
assert(readableBrandColor('#000000') === '#000000', 'black text on white meets contrast')
assert(contrastRatio('#000000') >= 4.5, 'black contrast is at least 4.5')
assert(readableBrandColor('#ffffff') === null, 'white on white is not used as a brand color')
assert(readableBrandColor('red') === null, 'a named color is not used as a brand color')
assertThrows(
    () => assertLogoFile({ size: 10, type: 'image/svg+xml', name: 'logo.svg', text: '<svg><script>alert(1)</script></svg>' }),
    'an SVG with a script is rejected',
)
assertThrows(
    () => assertLogoFile({ size: 512 * 1024 + 1, type: 'image/png', name: 'logo.png' }),
    'a logo over 512 KB is rejected',
)
assert(assertLogoFile({ size: 20, type: 'image/png', name: 'logo.png' }) === 'png', 'a png logo is accepted')
const logoFirm = '44444444-4444-4444-8444-444444444444'
assert(
    firmLogoUrl(`${logoFirm}/logo.png`, 'https://example.com') === `https://example.com/storage/v1/object/public/firm-assets/${logoFirm}/logo.png`,
    'logo URLs stay on the firm-assets bucket',
)
assert(firmLogoUrl('../secrets', 'https://example.com') === null, 'a logo path outside the firm folder is dropped')

const brandedMail = firmInviteHtml({
    firmName: '<Smith & Co>',
    clientName: 'Ada',
    inviteLink: 'https://example.com/signup?firm_invite=abc',
    logoUrl: 'javascript:alert(1)',
    color: 'red',
})
assert(!brandedMail.includes('javascript:'), 'a script logo URL is not inserted into the email')
assert(brandedMail.includes('#000000'), 'an unreadable brand color falls back to black')
assert(brandedMail.includes('&lt;Smith &amp; Co&gt;'), 'firm name stays escaped when a logo is supplied')

for (const path of walk(join(root, 'src'))) {
    const source = readFileSync(path, 'utf8')
    assert(!source.includes('onboarding@resend.dev'), `${path} does not hard-code the Resend onboarding sender`)
}

const brandingSql = readFileSync(join(root, 'database/firm-branding.sql'), 'utf8')
const inviteBrandSql = brandingSql.slice(
    brandingSql.indexOf('CREATE OR REPLACE FUNCTION public.firm_invite_branding'),
    brandingSql.indexOf('REVOKE ALL ON FUNCTION public.firm_invite_branding'),
)
assert(inviteBrandSql.includes('f.name, f.logo_path, f.brand_color'), 'invite branding returns name, logo, and color')
assert(!inviteBrandSql.includes('support_email'), 'invite branding does not return the support email')
assert(!inviteBrandSql.includes('email'), 'invite branding does not return an email address')
const brandingCode = brandingSql.replace(/--.*$/gm, '')
for (const banned of ['passwords', 'beneficiaries', 'activity_log', 'vault_file_secret']) {
    assert(!brandingCode.includes(banned), `branding sql does not mention ${banned}`)
}
assert(brandingCode.includes("bucket_id = 'firm-assets'"), 'public logo reads are limited to the firm-assets bucket')

const settingsPage = readFileSync(join(root, 'src/app/firm/settings/page.tsx'), 'utf8')
assert(settingsPage.includes("redirect('/firm')"), 'staff are sent away from firm branding settings')
assert(settingsPage.includes("role !== 'owner'"), 'firm branding settings are owner-only')
const actions = readFileSync(join(root, 'src/app/firm/actions.ts'), 'utf8')
assert(actions.includes('vaultEmailFrom'), 'firm invitations use the configured sender')
assert(actions.includes('update_firm_branding'), 'branding is saved through the owner function')
const inviteRoute = readFileSync(join(root, 'src/app/api/beneficiaries/invite/route.ts'), 'utf8')
assert(inviteRoute.includes('vaultEmailFrom'), 'beneficiary invitations use the configured sender')
assert(inviteRoute.includes('emailBrandForOwner'), 'beneficiary email uses the firm name when the owner is a firm client')
const shell = readFileSync(join(root, 'src/app/dashboard/dashboard-shell.tsx'), 'utf8')
assert(shell.includes('PRODUCT_NAME'), 'an unbranded vault uses the product name')
assert(shell.includes('Provided by '), 'a firm client vault says who provides it')
assert(shell.includes('Powered by {PRODUCT_NAME}'), 'a firm client vault still names NextGen Vault')
assert(!shell.includes('Legacy Vault'), 'the vault chrome does not use Legacy Vault as the product name')

async function main() {
    const db = new PGlite({ extensions: { pgcrypto } })
    await db.exec(`
        CREATE EXTENSION IF NOT EXISTS pgcrypto;
        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
        LANGUAGE sql STABLE AS $$
            SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
        $$;
        CREATE ROLE authenticated NOLOGIN;
        CREATE ROLE anon NOLOGIN;
        GRANT USAGE ON SCHEMA public TO authenticated, anon;
        CREATE SCHEMA IF NOT EXISTS storage;
        CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean);
        CREATE TABLE storage.objects (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            bucket_id text,
            name text
        );
        ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
        CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[]
        LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/'); $$;
        CREATE TABLE public.files (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL,
            file_name text NOT NULL
        );
    `)
    await db.exec(readFileSync(join(root, 'database/firms-schema.sql'), 'utf8'))
    await db.exec(readFileSync(join(root, 'database/firm-invites.sql'), 'utf8'))
    await db.exec(brandingSql)
    await db.exec(`
        INSERT INTO auth.users (id, email) VALUES
            ('${ownerA}', 'a@example.com'),
            ('${ownerB}', 'b@example.com'),
            ('${staffA}', 'staff@example.com');
        INSERT INTO public.firms (id, name, slug, status) VALUES
            ('${firmA}', 'Smith Law', 'smith-law', 'pilot'),
            ('${firmB}', 'Jones Law', 'jones-law', 'pilot');
        INSERT INTO public.firm_members (firm_id, user_id, role) VALUES
            ('${firmA}', '${ownerA}', 'owner'),
            ('${firmA}', '${staffA}', 'staff'),
            ('${firmB}', '${ownerB}', 'owner');
    `)

    async function asUser<T>(userId: string | null, role: 'authenticated' | 'anon', query: string): Promise<T[]> {
        await db.exec('RESET ROLE')
        await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId ?? ''}', false)`)
        await db.exec(`SET ROLE ${role}`)
        const result = await db.query<T>(query)
        await db.exec('RESET ROLE')
        return result.rows
    }

    async function fails(userId: string | null, role: 'authenticated' | 'anon', query: string, message: string) {
        try {
            await asUser(userId, role, query)
            assert(false, message)
        } catch (error) {
            const text = error instanceof Error ? error.message : String(error)
            assert(text.length > 0, message)
        }
    }

    await asUser(
        ownerA,
        'authenticated',
        `SELECT public.update_firm_branding('${firmA}', 'Smith & Co', '#112233', 'desk@smith.example', '${firmA}/logo.png')`,
    )
    const saved = await asUser<{ name: string; brand_color: string; support_email: string; logo_path: string }>(
        ownerA,
        'authenticated',
        `SELECT name, brand_color, support_email, logo_path FROM public.firms WHERE id = '${firmA}'`,
    )
    assert(saved[0]?.name === 'Smith & Co', 'an owner can save the firm name')
    assert(saved[0]?.brand_color === '#112233', 'an owner can save a hex brand color')
    assert(saved[0]?.support_email === 'desk@smith.example', 'an owner can save a support email')
    assert(saved[0]?.logo_path === `${firmA}/logo.png`, 'an owner can save a logo path in the firm folder')

    await fails(staffA, 'authenticated', `SELECT public.update_firm_branding('${firmA}', 'Nope', '#000000', NULL, NULL)`, 'staff cannot change branding')
    await fails(ownerA, 'authenticated', `SELECT public.update_firm_branding('${firmA}', 'Smith & Co', 'red', NULL, NULL)`, 'a non-hex color is rejected')
    await fails(ownerA, 'authenticated', `SELECT public.update_firm_branding('${firmA}', 'Smith & Co', '#112233', NULL, '${firmB}/logo.png')`, 'a logo path for another firm is rejected')

    const tokenA = await asUser<{ issue_firm_client_invite: string }>(
        ownerA,
        'authenticated',
        `SELECT public.issue_firm_client_invite('${firmA}', 'Ada', 'ada@example.com')`,
    )
    const tokenB = await asUser<{ issue_firm_client_invite: string }>(
        ownerB,
        'authenticated',
        `SELECT public.issue_firm_client_invite('${firmB}', 'Grace', 'grace@example.com')`,
    )
    const brandA = await asUser<{ firm_name: string; logo_path: string; brand_color: string }>(
        null,
        'anon',
        `SELECT firm_name, logo_path, brand_color FROM public.firm_invite_branding('${tokenA[0].issue_firm_client_invite}')`,
    )
    const brandB = await asUser<{ firm_name: string }>(
        null,
        'anon',
        `SELECT firm_name FROM public.firm_invite_branding('${tokenB[0].issue_firm_client_invite}')`,
    )
    assert(brandA[0]?.firm_name === 'Smith & Co', 'an open invite shows that firm name')
    assert(brandA[0]?.logo_path === `${firmA}/logo.png`, 'an open invite shows that firm logo path')
    assert(brandA[0]?.brand_color === '#112233', 'an open invite shows that firm color')
    assert(brandB[0]?.firm_name === 'Jones Law', 'a second firm invite shows the second firm')
    assert(brandA[0]?.firm_name !== brandB[0]?.firm_name, 'invite branding does not mix two firms')
    await fails(
        null,
        'anon',
        `SELECT support_email FROM public.firm_invite_branding('${tokenA[0].issue_firm_client_invite}')`,
        'invite branding has no support email column',
    )

    await db.close()
    if (failed > 0) {
        console.error(`${failed} failed`)
        process.exit(1)
    }
    console.log('Firm branding checks passed')
}

main().catch((error) => {
    console.error(error)
    process.exit(1)
})
