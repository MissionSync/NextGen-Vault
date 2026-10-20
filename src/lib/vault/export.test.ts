import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { buildVaultExport } from './export-archive'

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
        assert(text.includes('200 MB'), message)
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
    rmSync(dir, { recursive: true, force: true })

    const route = readFileSync(join(root, 'src/app/api/export/route.ts'), 'utf8')
    assert(route.includes('vault_owner_file_secret'), 'export reads the owner-only file secret')
    assert(!route.includes('vault_file_secret'), 'export does not use the grantee file secret')
    assert(route.includes(".eq('user_id', user.id)"), 'export queries the signed-in user')
    assert(route.includes("'ownerId'"), 'export rejects an owner id in the request')
    assert(route.includes("'export'"), 'export is written to the activity log')
    assert(route.includes('includePasswords'), 'passwords are included only when requested')
    const button = readFileSync(join(root, 'src/components/export-vault.tsx'), 'utf8')
    assert(button.includes('Download everything'), 'the export button is labeled Download everything')
    assert(button.includes('Include saved passwords (plain text)'), 'the password option is explicit')
    assert(readFileSync(join(root, 'src/app/dashboard/settings/page.tsx'), 'utf8').includes('ExportVaultButton'), 'settings can download everything')
    assert(readFileSync(join(root, 'src/app/dashboard/files/page.tsx'), 'utf8').includes('ExportVaultButton'), 'the files page can download everything')
}

async function main() {
    mainSync()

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
