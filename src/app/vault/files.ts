'use server'

import { logActivity } from '@/lib/vault/activity-log'
import { decryptFile, encryptFile, getMasterKey } from '@/lib/vault/crypto'
import {
    FILE_LIST_COLUMNS,
    MAX_FILE_BYTES,
    assertAllowedUpload,
    assertWithinQuota,
    clampDescription,
    FREE_STORAGE_LIMIT_BYTES,
    isFileCategory,
    isUuid,
    sanitizeFileName,
    storageObjectPath,
} from '@/lib/vault/policy'
import { requireUser } from '@/lib/vault/session'
import type { VaultDownload, VaultFile } from '@/types/vault'

interface SecretRow {
    storage_path: string
    encryption_key: string
    mime_type: string
    file_name: string
    file_size: number
    user_id: string
}

function toPublicFile(row: Record<string, unknown>, shared = false): VaultFile {
    return {
        id: String(row.id),
        file_name: String(row.file_name),
        file_size: Number(row.file_size),
        mime_type: String(row.mime_type),
        category: String(row.category),
        description: row.description == null ? null : String(row.description),
        created_at: String(row.created_at),
        updated_at: String(row.updated_at),
        shared,
    }
}

async function storageLimitBytes(supabase: Awaited<ReturnType<typeof requireUser>>['supabase'], userId: string) {
    const { data, error } = await supabase
        .from('subscriptions')
        .select('storage_limit_bytes')
        .eq('user_id', userId)
        .maybeSingle()

    if (error || !data?.storage_limit_bytes) {
        return FREE_STORAGE_LIMIT_BYTES
    }
    return Number(data.storage_limit_bytes)
}

async function usedStorageBytes(supabase: Awaited<ReturnType<typeof requireUser>>['supabase'], userId: string) {
    const { data, error } = await supabase
        .from('files')
        .select('file_size')
        .eq('user_id', userId)

    if (error) {
        throw new Error('Failed to check storage usage')
    }
    return (data || []).reduce((sum, row) => sum + Number(row.file_size), 0)
}

async function readFileSecret(
    supabase: Awaited<ReturnType<typeof requireUser>>['supabase'],
    fileId: string,
): Promise<SecretRow | null> {
    const { data, error } = await supabase.rpc('vault_file_secret', { p_file_id: fileId })
    if (error) {
        throw new Error('File not found')
    }
    const row = Array.isArray(data) ? data[0] : data
    if (!row?.storage_path || !row?.encryption_key) {
        return null
    }
    return row as SecretRow
}

export async function listFiles(category?: string): Promise<VaultFile[]> {
    const { supabase, user } = await requireUser()
    let query = supabase
        .from('files')
        .select(FILE_LIST_COLUMNS)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

    if (category) {
        if (!isFileCategory(category)) {
            throw new Error('Unknown file category')
        }
        query = query.eq('category', category)
    }

    const { data, error } = await query
    if (error) {
        throw new Error('Failed to fetch files')
    }
    return (data || []).map((row) => toPublicFile(row, false))
}

export async function listSharedFiles(): Promise<VaultFile[]> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('files')
        .select(FILE_LIST_COLUMNS)
        .neq('user_id', user.id)
        .order('created_at', { ascending: false })

    if (error) {
        throw new Error('Failed to fetch shared files')
    }
    return (data || []).map((row) => toPublicFile(row, true))
}

export async function uploadFile(formData: FormData): Promise<VaultFile> {
    const { supabase, user } = await requireUser()
    const file = formData.get('file')
    if (!(file instanceof File)) {
        throw new Error('File is required')
    }

    const categoryValue = String(formData.get('category') || 'documents')
    if (!isFileCategory(categoryValue)) {
        throw new Error('Unknown file category')
    }

    const plaintext = Buffer.from(await file.arrayBuffer())
    const mimeType = assertAllowedUpload({ size: plaintext.length, type: file.type, name: file.name })
    const limit = await storageLimitBytes(supabase, user.id)
    const used = await usedStorageBytes(supabase, user.id)
    assertWithinQuota(used, plaintext.length, limit)

    const fileId = crypto.randomUUID()
    const storagePath = storageObjectPath(user.id, fileId)
    const { body, wrappedKey } = encryptFile(plaintext, getMasterKey())

    const { error: uploadError } = await supabase.storage
        .from('vault-files')
        .upload(storagePath, body, {
            contentType: 'application/octet-stream',
            upsert: false,
        })

    if (uploadError) {
        throw new Error('Upload failed')
    }

    const { data, error: dbError } = await supabase
        .from('files')
        .insert({
            id: fileId,
            user_id: user.id,
            file_name: sanitizeFileName(file.name),
            file_size: plaintext.length,
            mime_type: mimeType,
            category: categoryValue,
            description: clampDescription(formData.get('description')),
            encryption_key: wrappedKey,
            storage_path: storagePath,
        })
        .select(FILE_LIST_COLUMNS)
        .single()

    if (dbError || !data) {
        await supabase.storage.from('vault-files').remove([storagePath])
        throw new Error('Upload failed')
    }

    await logActivity(supabase, user.id, 'upload', 'file', fileId, {
        file_name: sanitizeFileName(file.name),
        size: plaintext.length,
        category: categoryValue,
    })

    return toPublicFile(data, false)
}

export async function downloadFile(fileId: string): Promise<VaultDownload> {
    if (!isUuid(fileId)) {
        throw new Error('File not found')
    }
    const { supabase } = await requireUser()
    const secret = await readFileSecret(supabase, fileId)
    if (!secret) {
        throw new Error('File not found')
    }
    if (Number(secret.file_size) > MAX_FILE_BYTES) {
        throw new Error('File exceeds the 50 MB size limit')
    }

    const { data, error } = await supabase.storage.from('vault-files').download(secret.storage_path)
    if (error || !data) {
        throw new Error('Download failed')
    }

    const encrypted = Buffer.from(await data.arrayBuffer())
    let plaintext: Buffer
    try {
        plaintext = decryptFile(encrypted, secret.encryption_key, getMasterKey())
    } catch {
        throw new Error('Download failed')
    }

    return {
        fileName: sanitizeFileName(secret.file_name),
        mimeType: secret.mime_type || 'application/octet-stream',
        dataBase64: plaintext.toString('base64'),
    }
}

export async function deleteFile(fileId: string): Promise<void> {
    if (!isUuid(fileId)) {
        throw new Error('File not found')
    }
    const { supabase, user } = await requireUser()
    const secret = await readFileSecret(supabase, fileId)
    if (!secret || secret.user_id !== user.id) {
        throw new Error('File not found')
    }

    const { error: storageError } = await supabase.storage.from('vault-files').remove([secret.storage_path])
    if (storageError) {
        throw new Error('Failed to delete stored file')
    }

    const { error: dbError } = await supabase
        .from('files')
        .delete()
        .eq('id', fileId)
        .eq('user_id', user.id)

    if (dbError) {
        throw new Error('Failed to delete file')
    }

    await logActivity(supabase, user.id, 'delete', 'file', fileId, {
        file_name: sanitizeFileName(secret.file_name),
    })
}

export async function bulkDeleteFiles(fileIds: string[]): Promise<{ success: number; failed: number }> {
    let success = 0
    let failed = 0
    for (const fileId of fileIds) {
        try {
            await deleteFile(fileId)
            success += 1
        } catch {
            failed += 1
        }
    }
    return { success, failed }
}

export async function bulkUpdateCategory(fileIds: string[], category: string): Promise<{ success: number; failed: number }> {
    if (!isFileCategory(category)) {
        throw new Error('Unknown file category')
    }
    const ids = fileIds.filter((id) => isUuid(id))
    if (ids.length !== fileIds.length) {
        throw new Error('Failed to update categories')
    }

    const { supabase, user } = await requireUser()
    const { error } = await supabase
        .from('files')
        .update({ category })
        .in('id', ids)
        .eq('user_id', user.id)

    if (error) {
        return { success: 0, failed: fileIds.length }
    }
    return { success: ids.length, failed: 0 }
}
