import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { buildVaultExport } from './export-archive'
import {
    EXPORT_OBJECT_MAX_AGE_MS,
    EXPORT_REAUTH_MAX_FAILURES,
    EXPORT_REAUTH_WINDOW_MINUTES,
    EXPORT_SIGNED_URL_SECONDS,
    expiredExportObjectNames,
    exportLimitLabel,
    exportObjectPath,
    exportPathOwnedBy,
    exportTooLargeError,
    MAX_EXPORT_BYTES,
    passwordExportAllowed,
    removeExpiredExportBucket,
    removeExpiredExportObjects,
} from './export-delivery'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')
const ownerId = '11111111-1111-4111-8111-111111111111'
const otherId = '22222222-2222-4222-8222-222222222222'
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

function assertThrows(fn: () => unknown, message: string) {
    try {
        fn()
        assert(false, message)
    } catch (error) {
        const text = error instanceof Error ? error.message : String(error)
        assert(text === exportTooLargeError(), message)
    }
}

function sha256(bytes: Uint8Array): string {
    return createHash('sha256').update(bytes).digest('hex')
}

function unzipTo(zip: Buffer): string {
    const dir = mkdtempSync(join(tmpdir(), 'vault-export-'))
    const zipPath = join(dir, 'vault.zip')
    writeFileSync(zipPath, zip)
    execFileSync('/usr/bin/unzip', ['-t', zipPath], { stdio: 'pipe' })
    execFileSync('/usr/bin/unzip', ['-o', zipPath, '-d', dir], { stdio: 'pipe' })
    return dir
}

function mainSync() {
    const empty = buildVaultExport({ files: [], activity: [], beneficiaries: [], passwords: null })
    const emptyDir = unzipTo(empty)
    const manifest = readFileSync(join(emptyDir, 'manifest.csv'), 'utf8')
    assert(manifest === 'name,category,size,sha256,uploaded_at,description\n', 'an empty vault export has a header-only manifest')
    assert(readFileSync(join(emptyDir, 'activity-log.csv'), 'utf8').startsWith('action,resource_type'), 'an empty export includes the activity header')
    assert(readFileSync(join(emptyDir, 'beneficiaries.csv'), 'utf8').startsWith('name,email'), 'an empty export includes the beneficiary header')
    assert(!readFileSync(join(emptyDir, 'README.txt'), 'utf8').includes('passwords.csv contains'), 'passwords are excluded by default')
    let passwordsMissing = false
    try {
        readFileSync(join(emptyDir, 'passwords.csv'))
    } catch {
        passwordsMissing = true
    }
    assert(passwordsMissing, 'passwords.csv is omitted unless requested')
    rmSync(emptyDir, { recursive: true, force: true })

    const withPasswords = buildVaultExport({
        files: [],
        activity: [],
        beneficiaries: [],
        passwords: [['Bank', 'ada', 's3cret', '', 'general', '']],
    })
    const passwordDir = unzipTo(withPasswords)
    const passwordCsv = readFileSync(join(passwordDir, 'passwords.csv'), 'utf8')
    const passwordReadme = readFileSync(join(passwordDir, 'README.txt'), 'utf8')
    assert(passwordCsv.includes('s3cret'), 'a requested password export contains the plain text password')
    assert(passwordReadme.includes('passwords.csv contains saved passwords in plain text.'), 'the readme warns that passwords are plain text')
    rmSync(passwordDir, { recursive: true, force: true })

    const duplicate = buildVaultExport({
        files: [
            { name: 'will.pdf', category: 'documents', bytes: Buffer.from('one'), uploadedAt: '2026-01-01', description: null },
            { name: 'will.pdf', category: 'documents', bytes: Buffer.from('two'), uploadedAt: '2026-01-02', description: null },
        ],
        activity: [],
        beneficiaries: [],
        passwords: null,
    })
    const duplicateDir = unzipTo(duplicate)
    assert(readFileSync(join(duplicateDir, 'files/documents/will.pdf'), 'utf8') === 'one', 'the first duplicate keeps its name')
    assert(readFileSync(join(duplicateDir, 'files/documents/will (2).pdf'), 'utf8') === 'two', 'a duplicate file name is de-duplicated')
    rmSync(duplicateDir, { recursive: true, force: true })

    assertThrows(
        () => buildVaultExport({
            files: [{ name: 'big.bin', category: 'documents', bytes: Buffer.from('12345'), uploadedAt: '2026-01-01', description: null }],
            activity: [],
            beneficiaries: [],
            passwords: null,
            maxBytes: 4,
        }),
        'an export over the plaintext cap is rejected',
    )

    const notes = Buffer.from('notes')
    const statement = Buffer.from('statement')
    const big = Buffer.alloc(45 * 1024 * 1024, 7)
    const archive = buildVaultExport({
        files: [
            { name: 'notes.txt', category: 'documents', bytes: notes, uploadedAt: '2026-01-01T00:00:00Z', description: 'a, note' },
            { name: 'big.bin', category: 'documents', bytes: big, uploadedAt: '2026-01-02T00:00:00Z', description: null },
            { name: 'statement.pdf', category: 'financial', bytes: statement, uploadedAt: '2026-01-03T00:00:00Z', description: null },
        ],
        activity: [['export', 'vault', '', '2026-01-04T00:00:00Z', '{}']],
        beneficiaries: [['Ada', 'ada@example.com', 'child', 'pending', 'on_release', '', '', '']],
        passwords: null,
    })
    const dir = unzipTo(archive)
    const extracted = [
        ['files/documents/notes.txt', notes],
        ['files/documents/big.bin', big],
        ['files/financial/statement.pdf', statement],
    ] as const
    const manifestRows = readFileSync(join(dir, 'manifest.csv'), 'utf8').trim().split('\n').slice(1)
    assert(manifestRows.length === 3, 'the manifest lists three files')
    assert(new Set(manifestRows.map((row) => row.split(',')[1])).size === 2, 'the three files cover two categories')
    for (const [path, bytes] of extracted) {
        const onDisk = readFileSync(join(dir, path))
        const digest = sha256(onDisk)
        assert(onDisk.equals(Buffer.from(bytes)), `${path} bytes match the plaintext`)
        assert(manifestRows.some((row) => row.includes(digest)), `${path} sha256 is in the manifest`)
    }
    assert(readFileSync(join(dir, 'manifest.csv'), 'utf8').includes('"a, note"'), 'a comma in a description is quoted')
    assert(archive.byteLength <= MAX_EXPORT_BYTES, 'the sample archive fits under the export cap')
    assert(readFileSync(join(dir, 'README.txt'), 'utf8').includes(exportLimitLabel()), 'the readme states the export cap')
    rmSync(dir, { recursive: true, force: true })

    assert(passwordExportAllowed(false, true) === false, 'passwords stay out when the box is unchecked')
    assert(passwordExportAllowed(true, false) === false, 'passwords stay out without a fresh sign-in')
    assert(passwordExportAllowed(true, true) === true, 'passwords are included only after re-authentication')
    assert(EXPORT_SIGNED_URL_SECONDS <= 120, 'the export link expires within two minutes')
    const firstPath = exportObjectPath(ownerId)
    const secondPath = exportObjectPath(ownerId)
    assert(firstPath.startsWith(`${ownerId}/`) && firstPath.endsWith('.zip'), 'an export object stays in the owner folder')
    assert(firstPath !== secondPath, 'export object names are generated')
    let badFolder = false
    try {
        exportObjectPath('../other')
    } catch {
        badFolder = true
    }
    assert(badFolder, 'an export path rejects a non-user folder')
    assert(MAX_EXPORT_BYTES < 50 * 1024 * 1024, 'the export cap stays under the 50 MB free-plan upload limit')
    assert(exportTooLargeError().includes(exportLimitLabel()), 'a vault over the cap gets that limit in the message')
    assert(exportPathOwnedBy(ownerId, firstPath), 'the owner path is deletable')
    assert(!exportPathOwnedBy(otherId, firstPath), 'another account cannot name this export for deletion')
    assert(!exportPathOwnedBy(ownerId, `${ownerId}/logo.svg`), 'only a generated zip can be deleted')
    const now = Date.parse('2026-10-21T12:00:00Z')
    const expired = expiredExportObjectNames([
        { name: 'old.zip', createdAt: new Date(now - EXPORT_OBJECT_MAX_AGE_MS - 1000).toISOString() },
        { name: 'fresh.zip', createdAt: new Date(now - 60 * 1000).toISOString() },
        { name: '../escape.zip', createdAt: new Date(now - EXPORT_OBJECT_MAX_AGE_MS - 1000).toISOString() },
    ], now)
    assert(expired.length === 1 && expired[0] === 'old.zip', 'cleanup selects objects older than a few minutes')

    const route = readFileSync(join(root, 'src/app/api/export/route.ts'), 'utf8')
    assert(route.includes('vault_owner_file_secret'), 'export reads the owner-only file secret')
    assert(!route.includes('vault_file_secret'), 'export does not use the grantee file secret')
    assert(route.includes(".eq('user_id', user.id)"), 'export queries the signed-in user')
    assert(route.includes("'ownerId'"), 'export rejects an owner id in the request')
    assert(route.includes("'export'"), 'export is written to the activity log')
    assert(route.includes('includePasswords'), 'passwords are included only when requested')
    const limitAt = route.indexOf('export_reauth_attempt_allowed')
    const signAt = route.indexOf('signInWithPassword')
    assert(limitAt !== -1 && signAt !== -1 && limitAt < signAt, 'the per-user attempt limit runs before signInWithPassword')
    assert(!route.includes('record_export_reauth_failure'), 'the attempt is consumed by the atomic check, not a later insert')
    assert(route.includes('exportReauthLimitedError()'), 'too many password attempts return the shared limit message')
    assert(route.includes('signInWithPassword'), 'including passwords re-authenticates with the current password')
    assert(route.includes('passwordExportAllowed'), 'the password decision is the re-authentication check')
    assert(route.includes("from('vault-exports')"), 'the zip is uploaded to private export storage')
    assert(route.includes('createSignedUrl(path, EXPORT_SIGNED_URL_SECONDS)'), 'the response is a short-lived signed url')
    assert(
        route.includes("removeExpiredExportObjects(supabase.storage.from('vault-exports'), user.id, nowMs)"),
        'export lists and removes the signed-in user\'s expired objects through the storage API',
    )
    assert(route.includes('SUPABASE_SERVICE_ROLE_KEY'), 'a full bucket sweep uses the service role storage client')
    assert(route.includes('removeExpiredExportBucket(adminBucket, nowMs)'), 'the bucket sweep lists and removes expired objects')
    assert(!route.includes('cleanup_expired_vault_exports'), 'export does not call the SQL storage sweep')
    assert(!route.includes('expiredExportObjectNames'), 'the route delegates expiry selection to the storage cleanup helper')
    assert(route.includes('export async function DELETE'), 'a finished download can delete its export object')
    assert(route.includes('exportPathOwnedBy'), 'delete checks the object belongs to the signed-in user')
    assert(route.includes('MAX_EXPORT_BYTES'), 'the route uses the shared export cap')
    assert(route.includes('exportTooLargeError()'), 'an oversized vault gets the shared limit message')
    assert(!route.includes('200 MB'), 'the route does not advertise the old 200 MB cap')
    assert(!route.includes('Content-Disposition'), 'the response is not the zip attachment')
    const button = readFileSync(join(root, 'src/components/export-vault.tsx'), 'utf8')
    assert(button.includes('Download everything'), 'the export button is labeled Download everything')
    assert(button.includes('Include saved passwords (plain text)'), 'the password option is explicit')
    assert(button.includes('Current password'), 'the password option asks for the current password')
    assert(button.includes('payload.url'), 'the button follows the signed download url')
    assert(button.includes('payload.path'), 'the button deletes the export after the download')
    assert(button.includes("method: 'DELETE'"), 'the button asks the API to delete the downloaded export')
    assert(button.includes('exportLimitLabel()'), 'the button shows the shared export cap')
    assert(!button.includes('200 MB'), 'the button does not advertise the old 200 MB cap')
    assert(!button.includes('response.blob'), 'the button does not read the API response as a zip body')
    assert(readFileSync(join(root, 'src/app/dashboard/settings/page.tsx'), 'utf8').includes('ExportVaultButton'), 'settings can download everything')
    assert(readFileSync(join(root, 'src/app/dashboard/files/page.tsx'), 'utf8').includes('ExportVaultButton'), 'the files page can download everything')
}

async function testExportCleanup() {
    const now = Date.parse('2026-10-21T12:00:00Z')
    const fresh = new Date(now - 60 * 1000).toISOString()
    const stale = new Date(now - EXPORT_OBJECT_MAX_AGE_MS - 1000).toISOString()
    const files = [
        { name: 'fresh.zip', created_at: fresh },
        { name: 'old.zip', created_at: stale },
        { name: '../escape.zip', created_at: stale },
    ]
    for (let index = 0; index < 100; index += 1) {
        files.push({ name: `page-${index}.zip`, created_at: fresh })
    }
    files.push({ name: 'second-page-old.zip', created_at: stale })

    const removed: string[][] = []
    let listCalls = 0
    const bucket = {
        async list(path: string, options?: { limit?: number; offset?: number }) {
            listCalls += 1
            assert(path === ownerId, 'cleanup lists the signed-in user folder')
            const offset = options?.offset ?? 0
            const limit = options?.limit ?? 100
            return { data: files.slice(offset, offset + limit), error: null }
        },
        async remove(paths: string[]) {
            removed.push(paths)
            return { error: null }
        },
    }
    const paths = await removeExpiredExportObjects(bucket, ownerId.toUpperCase(), now)
    assert(listCalls === 2, 'cleanup pages through the storage list')
    assert(paths.includes(`${ownerId}/old.zip`), 'an expired zip is removed through storage')
    assert(paths.includes(`${ownerId}/second-page-old.zip`), 'an expired zip past the first page is removed')
    assert(paths.every((path) => path === `${ownerId}/old.zip` || path === `${ownerId}/second-page-old.zip`), 'fresh exports and escaped names stay in storage')
    assert(removed.length === 1, 'expired names are removed in one storage call')

    const skipped = await removeExpiredExportObjects(bucket, '../other', now)
    assert(skipped.length === 0 && listCalls === 2, 'cleanup ignores a folder that is not a user id')

    const broken = {
        async list() {
            return { data: null, error: { message: 'unavailable' } }
        },
        async remove() {
            throw new Error('should not remove')
        },
    }
    const none = await removeExpiredExportObjects(broken, ownerId, now)
    assert(none.length === 0, 'a storage list error skips cleanup')

    const failingRemove = {
        async list() {
            return { data: [{ name: 'old.zip', created_at: stale }], error: null }
        },
        async remove() {
            return { error: { message: 'denied' } }
        },
    }
    const failedRemove = await removeExpiredExportObjects(failingRemove, ownerId, now)
    assert(failedRemove.length === 0, 'a storage remove error reports that nothing was deleted')

    const swept: string[] = []
    const bucketSweep = {
        async list(path: string) {
            if (path === '') {
                return {
                    data: [
                        { name: ownerId },
                        { name: otherId },
                        { name: 'not-a-user' },
                        { name: 'readme.txt', created_at: stale },
                    ],
                    error: null,
                }
            }
            if (path === ownerId) {
                return {
                    data: [
                        { name: 'old.zip', created_at: stale },
                        { name: 'fresh.zip', created_at: fresh },
                    ],
                    error: null,
                }
            }
            if (path === otherId) {
                return { data: [{ name: 'old.zip', created_at: stale }], error: null }
            }
            return { data: [], error: null }
        },
        async remove(paths: string[]) {
            swept.push(...paths)
            return { error: null }
        },
    }
    const sweepPaths = await removeExpiredExportBucket(bucketSweep, now)
    assert(sweepPaths.includes(`${ownerId}/old.zip`), 'the bucket sweep removes an expired zip from the first user')
    assert(sweepPaths.includes(`${otherId}/old.zip`), 'the bucket sweep removes an expired zip from another user')
    assert(!sweepPaths.some((path) => path.endsWith('fresh.zip') || path.includes('readme')), 'the bucket sweep leaves fresh objects and non-user names')
    assert(swept.length === 2, 'the bucket sweep deletes through storage remove')
}

async function main() {
    mainSync()
    await testExportCleanup()

    const db = new PGlite()
    await db.exec(`
        CREATE SCHEMA IF NOT EXISTS auth;
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
        LANGUAGE sql STABLE AS $$
            SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
        $$;
        CREATE ROLE authenticated NOLOGIN;
        CREATE ROLE anon NOLOGIN;
        GRANT USAGE ON SCHEMA public TO authenticated, anon;
        CREATE SCHEMA IF NOT EXISTS storage;
        GRANT USAGE ON SCHEMA storage TO authenticated, anon;
        CREATE TABLE storage.buckets (
            id text PRIMARY KEY,
            name text,
            public boolean,
            file_size_limit bigint
        );
        CREATE TABLE auth.users (id uuid PRIMARY KEY);
        CREATE TABLE storage.objects (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            bucket_id text,
            name text,
            created_at timestamptz NOT NULL DEFAULT NOW()
        );
        ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
        GRANT SELECT, INSERT, DELETE ON storage.objects TO authenticated;
        GRANT SELECT, INSERT ON storage.objects TO anon;
        CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[]
        LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/'); $$;
        CREATE TABLE public.files (
            id uuid PRIMARY KEY,
            user_id uuid NOT NULL,
            file_name text,
            file_size bigint,
            mime_type text,
            storage_path text,
            encryption_key text
        );
    `)
    await db.exec(readFileSync(join(root, 'database/vault-export.sql'), 'utf8'))
    await db.exec(`
        INSERT INTO public.files (id, user_id, file_name, file_size, mime_type, storage_path, encryption_key)
        VALUES ('${fileId}', '${ownerId}', 'will.pdf', 3, 'application/pdf', '${ownerId}/${fileId}', 'v1.secret');
    `)

    async function asUser<T>(userId: string | null, role: 'authenticated' | 'anon', query: string): Promise<T[]> {
        await db.exec('RESET ROLE')
        await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId ?? ''}', false)`)
        await db.exec(`SET ROLE ${role}`)
        const result = await db.query<T>(query)
        await db.exec('RESET ROLE')
        return result.rows
    }

    const owned = await asUser<{ encryption_key: string }>(
        ownerId,
        'authenticated',
        `SELECT encryption_key FROM public.vault_owner_file_secret('${fileId}')`,
    )
    assert(owned[0]?.encryption_key === 'v1.secret', 'the owner can read their own export secret')
    const other = await asUser<{ n: number }>(
        otherId,
        'authenticated',
        `SELECT count(*)::int AS n FROM public.vault_owner_file_secret('${fileId}')`,
    )
    assert(other[0]?.n === 0, 'another account cannot read the owner export secret')
    try {
        await asUser(null, 'anon', `SELECT encryption_key FROM public.vault_owner_file_secret('${fileId}')`)
        assert(false, 'anonymous export secret calls are rejected')
    } catch {
        assert(true, 'anonymous export secret calls are rejected')
    }

    const sql = readFileSync(join(root, 'database/vault-export.sql'), 'utf8')
    assert(sql.includes('f.user_id = auth.uid()'), 'the export secret requires the file owner')
    assert(sql.includes("'vault-exports', 'vault-exports', false"), 'the export bucket is private')

    await db.exec('RESET ROLE')
    const bucket = await db.query<{ public: boolean; file_size_limit: number }>(
        `SELECT public, file_size_limit FROM storage.buckets WHERE id = 'vault-exports'`,
    )
    assert(bucket.rows[0]?.public === false, 'vault-exports is not a public bucket')
    assert(Number(bucket.rows[0]?.file_size_limit) === MAX_EXPORT_BYTES, 'vault-exports uses the shared export cap')

    const exportObject = '44444444-4444-4444-8444-444444444444'
    await asUser(
        ownerId,
        'authenticated',
        `INSERT INTO storage.objects (id, bucket_id, name) VALUES ('${exportObject}', 'vault-exports', '${ownerId}/${exportObject}.zip')`,
    )
    const ownerRows = await asUser<{ n: number }>(
        ownerId,
        'authenticated',
        `SELECT count(*)::int AS n FROM storage.objects WHERE bucket_id = 'vault-exports'`,
    )
    assert(ownerRows[0]?.n === 1, 'the owner can read their export object')
    const otherRows = await asUser<{ n: number }>(
        otherId,
        'authenticated',
        `SELECT count(*)::int AS n FROM storage.objects WHERE bucket_id = 'vault-exports'`,
    )
    assert(otherRows[0]?.n === 0, 'another account cannot read the export object')
    let otherUploadBlocked = false
    try {
        await asUser(
            otherId,
            'authenticated',
            `INSERT INTO storage.objects (bucket_id, name) VALUES ('vault-exports', '${ownerId}/${exportObject}.zip')`,
        )
    } catch {
        otherUploadBlocked = true
    }
    assert(otherUploadBlocked, 'another account cannot upload into the owner export folder')
    let badNameBlocked = false
    try {
        await asUser(
            ownerId,
            'authenticated',
            `INSERT INTO storage.objects (bucket_id, name) VALUES ('vault-exports', '${ownerId}/logo.svg')`,
        )
    } catch {
        badNameBlocked = true
    }
    assert(badNameBlocked, 'export storage rejects a name that is not a generated zip')
    let anonBlocked = false
    try {
        await asUser(
            null,
            'anon',
            `INSERT INTO storage.objects (bucket_id, name) VALUES ('vault-exports', '${ownerId}/${exportObject}.zip')`,
        )
    } catch {
        anonBlocked = true
    }
    assert(anonBlocked, 'anonymous callers cannot upload an export')

    await asUser(otherId, 'authenticated', `DELETE FROM storage.objects WHERE bucket_id = 'vault-exports'`)
    const afterOtherDelete = await asUser<{ n: number }>(
        ownerId,
        'authenticated',
        `SELECT count(*)::int AS n FROM storage.objects WHERE id = '${exportObject}'`,
    )
    assert(afterOtherDelete[0]?.n === 1, 'another account cannot delete the export object')
    await asUser(ownerId, 'authenticated', `DELETE FROM storage.objects WHERE id = '${exportObject}'`)
    const afterOwnerDelete = await asUser<{ n: number }>(
        ownerId,
        'authenticated',
        `SELECT count(*)::int AS n FROM storage.objects WHERE id = '${exportObject}'`,
    )
    assert(afterOwnerDelete[0]?.n === 0, 'the owner can delete their export object')

    let sweepGone = false
    try {
        await db.exec('RESET ROLE')
        await db.query('SELECT public.cleanup_expired_vault_exports()')
    } catch {
        sweepGone = true
    }
    assert(sweepGone, 'the SQL export sweep is not installed')
    assert(sql.includes(String(MAX_EXPORT_BYTES)), 'the export SQL uses the shared byte cap')
    assert(sql.includes('DROP FUNCTION IF EXISTS public.cleanup_expired_vault_exports()'), 'applying the script removes the SQL sweep')
    assert(!sql.includes('DELETE FROM storage.objects'), 'export SQL does not delete storage objects')
    assert(sql.includes('ON CONFLICT (user_id) DO UPDATE'), 're-auth attempts use one conditional upsert')
    assert(sql.includes(`attempts < ${EXPORT_REAUTH_MAX_FAILURES}`), 'the upsert increments only while attempts stay under the cap')
    assert(sql.includes(`attempts <= ${EXPORT_REAUTH_MAX_FAILURES}`), 'the attempt row cannot store more than the cap')
    assert(sql.includes(`interval '${EXPORT_REAUTH_WINDOW_MINUTES} minutes'`), 'export SQL uses the shared failure window')
    assert(!sql.includes('SELECT count(*) INTO'), 'the limit is not a count followed by a later insert')
    assert(sql.includes('DROP FUNCTION IF EXISTS public.record_export_reauth_failure()'), 'the separate failure insert is removed')

    await db.exec('RESET ROLE')
    await db.exec(`INSERT INTO auth.users (id) VALUES ('${ownerId}'), ('${otherId}')`)
    let allowedCount = 0
    for (let attempt = 0; attempt < EXPORT_REAUTH_MAX_FAILURES; attempt += 1) {
        const rows = await asUser<{ export_reauth_attempt_allowed: boolean }>(
            ownerId,
            'authenticated',
            'SELECT public.export_reauth_attempt_allowed()',
        )
        if (rows[0]?.export_reauth_attempt_allowed === true) allowedCount += 1
    }
    assert(allowedCount === EXPORT_REAUTH_MAX_FAILURES, 'five attempts in the window are consumed by the check itself')
    const blockedAttempts = await asUser<{ export_reauth_attempt_allowed: boolean }>(
        ownerId,
        'authenticated',
        'SELECT public.export_reauth_attempt_allowed()',
    )
    assert(blockedAttempts[0]?.export_reauth_attempt_allowed === false, 'a sixth attempt in the window is rejected')
    await db.exec('RESET ROLE')
    const storedAttempts = await db.query<{ attempts: number }>(
        `SELECT attempts FROM public.export_reauth_attempts WHERE user_id = '${ownerId}'`,
    )
    assert(Number(storedAttempts.rows[0]?.attempts) === EXPORT_REAUTH_MAX_FAILURES, 'the counter does not pass five when another attempt is rejected')
    const otherAttempts = await asUser<{ export_reauth_attempt_allowed: boolean }>(
        otherId,
        'authenticated',
        'SELECT public.export_reauth_attempt_allowed()',
    )
    assert(otherAttempts[0]?.export_reauth_attempt_allowed === true, 'another user is not blocked by these attempts')
    await db.exec('RESET ROLE')
    await db.exec(`UPDATE public.export_reauth_attempts SET window_start = NOW() - interval '16 minutes', attempts = ${EXPORT_REAUTH_MAX_FAILURES} WHERE user_id = '${ownerId}'`)
    const agedAttempts = await asUser<{ export_reauth_attempt_allowed: boolean }>(
        ownerId,
        'authenticated',
        'SELECT public.export_reauth_attempt_allowed()',
    )
    assert(agedAttempts[0]?.export_reauth_attempt_allowed === true, 'attempts older than 15 minutes no longer count')
    await db.exec('RESET ROLE')
    const resetAttempts = await db.query<{ attempts: number }>(
        `SELECT attempts FROM public.export_reauth_attempts WHERE user_id = '${ownerId}'`,
    )
    assert(Number(resetAttempts.rows[0]?.attempts) === 1, 'an expired window starts again at one attempt')
    let failuresHidden = false
    try {
        await asUser(ownerId, 'authenticated', 'SELECT count(*) FROM public.export_reauth_attempts')
    } catch {
        failuresHidden = true
    }
    assert(failuresHidden, 'clients cannot read the password-attempt table')
    let directWriteBlocked = false
    try {
        await asUser(
            ownerId,
            'authenticated',
            `INSERT INTO public.export_reauth_attempts (user_id, attempts) VALUES ('${ownerId}', 0)`,
        )
    } catch {
        directWriteBlocked = true
    }
    assert(directWriteBlocked, 'clients cannot write the password-attempt counter')
    let anonReauthBlocked = false
    try {
        await asUser(null, 'anon', 'SELECT public.export_reauth_attempt_allowed()')
    } catch {
        anonReauthBlocked = true
    }
    assert(anonReauthBlocked, 'anonymous callers cannot check the password-attempt limit')

    await db.exec('RESET ROLE')
    await db.exec(`
        CREATE TABLE public.export_reauth_failures (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT NOW()
        );
        INSERT INTO public.export_reauth_failures (user_id, created_at)
        SELECT '${otherId}', NOW() - interval '1 minute'
        FROM generate_series(1, 6);
        INSERT INTO public.export_reauth_failures (user_id, created_at)
        VALUES ('${otherId}', NOW() - interval '16 minutes');
    `)
    await db.exec(readFileSync(join(root, 'database/vault-export.sql'), 'utf8'))
    const migrated = await db.query<{ attempts: number }>(
        `SELECT attempts FROM public.export_reauth_attempts WHERE user_id = '${otherId}'`,
    )
    assert(Number(migrated.rows[0]?.attempts) === EXPORT_REAUTH_MAX_FAILURES, 'recent failure rows move into the attempt counter and stay capped at five')
    const oldFailures = await db.query<{ name: string | null }>(
        `SELECT to_regclass('public.export_reauth_failures')::text AS name`,
    )
    assert(oldFailures.rows[0]?.name == null, 'the old failure table is removed when the script is applied')
    const stillBlocked = await asUser<{ export_reauth_attempt_allowed: boolean }>(
        otherId,
        'authenticated',
        'SELECT public.export_reauth_attempt_allowed()',
    )
    assert(stillBlocked[0]?.export_reauth_attempt_allowed === false, 'a migrated lockout still rejects another attempt')

    await db.close()
    if (failed > 0) {
        console.error(`${failed} failed`)
        process.exit(1)
    }
    console.log('Vault export checks passed')
}

main().catch((error) => {
    console.error(error)
    process.exit(1)
})
