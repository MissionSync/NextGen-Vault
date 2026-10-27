import { createClient as createServiceClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { logActivity } from '@/lib/vault/activity-log'
import { decryptFile, decryptSecret, getMasterKey, isServerEncrypted } from '@/lib/vault/crypto'
import { buildVaultExport, type ExportFileInput } from '@/lib/vault/export-archive'
import {
    EXPORT_SIGNED_URL_SECONDS,
    exportObjectPath,
    exportPathOwnedBy,
    exportReauthLimitedError,
    exportTooLargeError,
    MAX_EXPORT_BYTES,
    passwordExportAllowed,
    removeExpiredExportBucket,
    removeExpiredExportObjects,
} from '@/lib/vault/export-delivery'

function vaultExportAdminBucket() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !serviceKey) return null
    const bucket = createServiceClient(url, serviceKey).storage.from('vault-exports')
    return {
        list: (path: string, options?: { limit?: number; offset?: number }) => bucket.list(path, options),
        remove: (paths: string[]) => bucket.remove(paths),
    }
}

function cell(value: unknown): string {
    if (value == null) return ''
    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
}

export async function POST(request: Request) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const nowMs = Date.now()
    try {
        await removeExpiredExportObjects(supabase.storage.from('vault-exports'), user.id, nowMs)
        const adminBucket = vaultExportAdminBucket()
        if (adminBucket) {
            await removeExpiredExportBucket(adminBucket, nowMs)
        }
    } catch {
        // Cleanup is opportunistic. A storage failure still allows this export.
    }

    const body = await request.json().catch(() => ({}))
    if (body && typeof body === 'object' && 'ownerId' in body) {
        return NextResponse.json({ error: 'Export is limited to the signed-in vault' }, { status: 400 })
    }
    const wantsPasswords = body?.includePasswords === true
    let includePasswords = false
    if (wantsPasswords) {
        const password = typeof body?.password === 'string' ? body.password : ''
        if (!user.email || password.length === 0) {
            return NextResponse.json({ error: 'Confirm your password to include saved passwords.' }, { status: 401 })
        }
        const { data: allowed, error: limitError } = await supabase.rpc('export_reauth_attempt_allowed')
        if (limitError || allowed !== true) {
            return NextResponse.json({ error: exportReauthLimitedError() }, { status: 429 })
        }
        const { error: reauthError } = await supabase.auth.signInWithPassword({
            email: user.email,
            password,
        })
        if (reauthError) {
            return NextResponse.json({ error: 'Confirm your password to include saved passwords.' }, { status: 401 })
        }
        includePasswords = passwordExportAllowed(true, reauthError == null)
        if (!includePasswords) {
            return NextResponse.json({ error: 'Confirm your password to include saved passwords.' }, { status: 401 })
        }
    }

    const { data: fileRows, error: fileError } = await supabase
        .from('files')
        .select('id, file_name, file_size, category, description, created_at')
        .eq('user_id', user.id)
    if (fileError) {
        return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
    }

    const listed = fileRows || []
    const declared = listed.reduce((sum, row) => sum + Number(row.file_size || 0), 0)
    if (declared > MAX_EXPORT_BYTES) {
        return NextResponse.json({ error: exportTooLargeError() }, { status: 413 })
    }

    let masterKey: Buffer
    try {
        masterKey = getMasterKey()
    } catch {
        return NextResponse.json({ error: 'Export is not configured' }, { status: 500 })
    }

    const files: ExportFileInput[] = []
    for (const row of listed) {
        const { data: secret, error: secretError } = await supabase.rpc('vault_owner_file_secret', { p_file_id: row.id })
        const secretRow = Array.isArray(secret) ? secret[0] : secret
        if (secretError || !secretRow?.storage_path || !secretRow?.encryption_key || secretRow.user_id !== user.id) {
            return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
        }
        const { data: blob, error: downloadError } = await supabase.storage.from('vault-files').download(secretRow.storage_path)
        if (downloadError || !blob) {
            return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
        }
        try {
            const bytes = decryptFile(Buffer.from(await blob.arrayBuffer()), String(secretRow.encryption_key), masterKey)
            files.push({
                name: String(row.file_name),
                category: String(row.category),
                bytes,
                uploadedAt: String(row.created_at),
                description: row.description == null ? null : String(row.description),
            })
        } catch {
            return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
        }
    }

    const { data: activityRows, error: activityError } = await supabase
        .from('activity_log')
        .select('action, resource_type, resource_id, created_at, metadata')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
    if (activityError) {
        return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
    }

    const { data: beneficiaryRows, error: beneficiaryError } = await supabase
        .from('beneficiaries')
        .select('name, email, relation, status, access_mode, released_at, invited_at, accepted_at')
        .eq('user_id', user.id)
    if (beneficiaryError) {
        return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
    }

    let passwords: string[][] | null = null
    if (includePasswords) {
        const { data: passwordRows, error: passwordError } = await supabase
            .from('passwords')
            .select('title, username, password, url, category, notes')
            .eq('user_id', user.id)
        if (passwordError) {
            return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
        }
        passwords = []
        for (const row of passwordRows || []) {
            const stored = String(row.password)
            let plaintext = stored
            if (isServerEncrypted(stored)) {
                try {
                    plaintext = decryptSecret(stored, masterKey)
                } catch {
                    return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
                }
            }
            passwords.push([
                cell(row.title),
                cell(row.username),
                plaintext,
                cell(row.url),
                cell(row.category),
                cell(row.notes),
            ])
        }
    }

    let zip: Buffer
    try {
        zip = buildVaultExport({
            files,
            activity: (activityRows || []).map((row) => [
                cell(row.action),
                cell(row.resource_type),
                cell(row.resource_id),
                cell(row.created_at),
                cell(row.metadata),
            ]),
            beneficiaries: (beneficiaryRows || []).map((row) => [
                cell(row.name),
                cell(row.email),
                cell(row.relation),
                cell(row.status),
                cell(row.access_mode),
                cell(row.released_at),
                cell(row.invited_at),
                cell(row.accepted_at),
            ]),
            passwords,
        })
    } catch (error) {
        const message = error instanceof Error ? error.message : 'The vault could not be exported'
        const status = message === exportTooLargeError() ? 413 : 500
        return NextResponse.json({ error: message }, { status })
    }

    const path = exportObjectPath(user.id)
    const { error: uploadError } = await supabase.storage.from('vault-exports').upload(path, new Uint8Array(zip), {
        contentType: 'application/zip',
        upsert: false,
    })
    if (uploadError) {
        return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
    }

    const { data: signed, error: signError } = await supabase.storage
        .from('vault-exports')
        .createSignedUrl(path, EXPORT_SIGNED_URL_SECONDS)
    if (signError || !signed?.signedUrl) {
        return NextResponse.json({ error: 'The vault could not be exported' }, { status: 500 })
    }

    await logActivity(supabase, user.id, 'export', 'vault', undefined, {
        fileCount: files.length,
        includePasswords,
    })

    return NextResponse.json({ url: signed.signedUrl, path, expiresIn: EXPORT_SIGNED_URL_SECONDS })
}

export async function DELETE(request: Request) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const path = typeof body?.path === 'string' ? body.path : ''
    if (!exportPathOwnedBy(user.id, path)) {
        return NextResponse.json({ error: 'The export could not be deleted' }, { status: 400 })
    }

    const { error } = await supabase.storage.from('vault-exports').remove([path])
    if (error) {
        return NextResponse.json({ error: 'The export could not be deleted' }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
}
