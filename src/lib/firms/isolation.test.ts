import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { isFirmAppPath } from './paths'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')
const clientId = '11111111-1111-4111-8111-111111111111'
const firmOwnerId = '22222222-2222-4222-8222-222222222222'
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

function extractFunction(sql: string, name: string): string {
    const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`)
    const end = sql.indexOf('$$;', start)
    if (start < 0 || end < 0) {
        throw new Error(`missing ${name}`)
    }
    return sql.slice(start, end + 3)
}

assert(isFirmAppPath('/firm'), '/firm is the firm app')
assert(isFirmAppPath('/firm/settings'), '/firm/settings is the firm app')
assert(!isFirmAppPath('/for-firms'), '/for-firms stays public')
assert(!isFirmAppPath('/for-firms/pricing'), 'a marketing subpath is not the firm app')

const schema = readFileSync(join(root, 'database/firms-schema.sql'), 'utf8')
const schemaCode = schema.replace(/--.*$/gm, '')
assert(/IF NOT EXISTS/.test(schema), 'firm schema uses IF NOT EXISTS')
assert(/DROP POLICY IF EXISTS/.test(schema), 'firm schema drops policies before creating them')
for (const banned of ['files', 'passwords', 'beneficiaries', 'activity_log', 'storage.objects', 'vault_file_secret']) {
    assert(!schemaCode.includes(banned), `firm schema does not grant ${banned}`)
}

const firmPage = readFileSync(join(root, 'src/app/firm/page.tsx'), 'utf8')
assert(firmPage.includes('requireFirmMember'), 'firm page checks membership on each request')
for (const banned of ['from(\'files\')', 'from(\'passwords\')', 'from(\'beneficiaries\')', 'vault_file_secret']) {
    assert(!firmPage.includes(banned), `firm page does not read ${banned}`)
}

const script = readFileSync(join(root, 'scripts/create-firm.ts'), 'utf8')
assert(script.includes("status: 'pilot'"), 'provisioning creates a pilot firm')
assert(script.includes("role: 'owner'"), 'provisioning adds an owner')
assert(!script.includes('console.log(process.env'), 'provisioning does not print environment values')
assert(!script.includes('console.log(serviceKey'), 'provisioning does not print the service role key')

async function main() {
const db = new PGlite()
await db.exec(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE anon NOLOGIN;
    GRANT USAGE ON SCHEMA public TO authenticated;
    CREATE TABLE public.files (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        file_name text NOT NULL,
        file_size bigint NOT NULL,
        mime_type text NOT NULL,
        storage_path text NOT NULL,
        encryption_key text NOT NULL
    );
    CREATE TABLE public.passwords (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        password text NOT NULL
    );
    CREATE SCHEMA IF NOT EXISTS storage;
    CREATE TABLE storage.objects (
        id uuid PRIMARY KEY,
        bucket_id text NOT NULL,
        name text NOT NULL
    );
    CREATE TABLE public.vault_access_grants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id uuid NOT NULL,
        beneficiary_id uuid NOT NULL,
        grantee_user_id uuid NOT NULL
    );
    ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.passwords ENABLE ROW LEVEL SECURITY;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.files, public.passwords TO authenticated;
    GRANT USAGE ON SCHEMA storage TO authenticated;
    GRANT SELECT ON storage.objects TO authenticated;
    CREATE POLICY "Users can view their own files" ON public.files FOR SELECT TO authenticated
        USING (user_id = auth.uid());
    CREATE POLICY "Users can view their own passwords" ON public.passwords FOR SELECT TO authenticated
        USING (user_id = auth.uid());
    CREATE POLICY "Users can view their own objects" ON storage.objects FOR SELECT TO authenticated
        USING (auth.uid()::text = split_part(name, '/', 1));
`)

const restore = readFileSync(join(root, 'database/restore-security.sql'), 'utf8')
await db.exec(extractFunction(restore, 'vault_file_secret'))
await db.exec(`
    REVOKE ALL ON FUNCTION public.vault_file_secret(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.vault_file_secret(uuid) TO authenticated;
`)
await db.exec(schema)
await db.exec(`
    INSERT INTO auth.users (id, email) VALUES
        ('${clientId}', 'client@example.com'),
        ('${firmOwnerId}', 'owner@example.com');
    INSERT INTO public.files (id, user_id, file_name, file_size, mime_type, storage_path, encryption_key)
    VALUES ('${fileId}', '${clientId}', 'will.pdf', 12, 'application/pdf', '${clientId}/${fileId}', 'v1.secret');
    INSERT INTO public.passwords (id, user_id, password)
    VALUES ('${fileId}', '${clientId}', 'v1.secret');
    INSERT INTO storage.objects (id, bucket_id, name)
    VALUES ('${fileId}', 'vault-files', '${clientId}/${fileId}');
    INSERT INTO public.firms (id, name, slug, status)
    VALUES ('44444444-4444-4444-8444-444444444444', 'Smith Law', 'smith-law', 'pilot');
    INSERT INTO public.firm_members (firm_id, user_id, role)
    VALUES ('44444444-4444-4444-8444-444444444444', '${firmOwnerId}', 'owner');
    INSERT INTO public.firm_clients (firm_id, name, email, client_user_id, status)
    VALUES ('44444444-4444-4444-8444-444444444444', 'Ada', 'client@example.com', '${clientId}', 'active');
`)

async function asUser<T>(userId: string, query: string): Promise<T[]> {
    await db.exec('RESET ROLE')
    await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId}', false)`)
    await db.exec('SET ROLE authenticated')
    const result = await db.query<T>(query)
    await db.exec('RESET ROLE')
    return result.rows
}

const files = await asUser<{ n: number }>(firmOwnerId, 'SELECT count(*)::int AS n FROM public.files')
const passwords = await asUser<{ n: number }>(firmOwnerId, 'SELECT count(*)::int AS n FROM public.passwords')
const objects = await asUser<{ n: number }>(firmOwnerId, 'SELECT count(*)::int AS n FROM storage.objects')
const secret = await asUser<{ n: number }>(firmOwnerId, `SELECT count(*)::int AS n FROM public.vault_file_secret('${fileId}')`)
assert(files[0]?.n === 0, 'firm owner selects zero client files')
assert(passwords[0]?.n === 0, 'firm owner selects zero client passwords')
assert(objects[0]?.n === 0, 'firm owner selects zero client storage objects')
assert(secret[0]?.n === 0, 'firm owner vault_file_secret returns zero rows')

const ownerFiles = await asUser<{ n: number }>(clientId, 'SELECT count(*)::int AS n FROM public.files')
const ownerSecret = await asUser<{ file_name: string }>(clientId, `SELECT file_name FROM public.vault_file_secret('${fileId}')`)
assert(ownerFiles[0]?.n === 1, 'the client can still read their own file')
assert(ownerSecret[0]?.file_name === 'will.pdf', 'the client can still read their file secret')

const visibleFirm = await asUser<{ name: string }>(firmOwnerId, 'SELECT name FROM public.firms')
assert(visibleFirm.length === 1 && visibleFirm[0]?.name === 'Smith Law', 'firm owner can read their firm row')

await db.exec('RESET ROLE')
await db.exec(`DELETE FROM public.firm_members WHERE user_id = '${firmOwnerId}'`)
const afterRemoval = await asUser<{ n: number }>(firmOwnerId, 'SELECT count(*)::int AS n FROM public.firms')
const afterClients = await asUser<{ n: number }>(firmOwnerId, 'SELECT count(*)::int AS n FROM public.firm_clients')
assert(afterRemoval[0]?.n === 0, 'removing membership hides the firm on the next read')
assert(afterClients[0]?.n === 0, 'removing membership hides client rows on the next read')

await db.close()

if (failed > 0) {
    console.error(`${failed} failed`)
    process.exit(1)
}
console.log('Firm isolation checks passed')
}

main().catch((error) => {
    console.error(error)
    process.exit(1)
})
