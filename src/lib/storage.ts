import { createClient } from './supabase/client'
import { encryptData, generateKey, exportKey } from './crypto'
import { logActivity } from './activity'

export interface UploadOptions {
    description?: string
    category?: string
    onProgress?: (progress: number) => void
    ownerId?: string // The user_id who will own this file
}

export interface FileMetadata {
    id: string
    file_name: string
    file_size: number
    mime_type: string
    category: string
    description?: string
    encryption_key: string
    storage_path: string
    created_at: string
    updated_at: string
}

/**
 * Upload a file to Supabase Storage with client-side encryption
 */
export async function uploadFile(
    file: File,
    options: UploadOptions = {}
): Promise<FileMetadata> {
    const supabase = createClient()

    // Generate encryption key for this file
    const encryptionKey = await generateKey()

    // Read file as ArrayBuffer
    const fileBuffer = await file.arrayBuffer()

    // Encrypt the file
    const { iv, ciphertext } = await encryptData(encryptionKey, fileBuffer)

    // Combine IV and ciphertext for storage
    const combinedData = new Uint8Array(iv.length + ciphertext.byteLength)
    combinedData.set(iv, 0)
    combinedData.set(new Uint8Array(ciphertext), iv.length)

    // Create unique file path
    const timestamp = Date.now()
    const randomSuffix = Math.random().toString(36).substring(2, 15)
    const storagePath = `encrypted/${timestamp}_${randomSuffix}`

    // Upload encrypted file to Supabase Storage
    const { error: uploadError } = await supabase.storage
        .from('vault-files')
        .upload(storagePath, combinedData, {
            contentType: 'application/octet-stream',
            cacheControl: '3600',
        })

    if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`)
    }

    // Export encryption key to store in database
    const exportedKey = await exportKey(encryptionKey)

    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('User not authenticated')

    // Determine file owner (defaults to current user)
    const fileOwnerId = options.ownerId || user.id

    // Store file metadata in database
    const dbMetadata = {
        user_id: fileOwnerId,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
        category: options.category || 'documents',
        description: options.description,
        encryption_key: exportedKey,
        storage_path: storagePath,
    }

    const { data, error: dbError } = await supabase
        .from('files')
        .insert([dbMetadata])
        .select()
        .single()

    if (dbError) {
        // Cleanup: delete uploaded file if database insert fails
        await supabase.storage.from('vault-files').remove([storagePath])
        throw new Error(`Database error: ${dbError.message}`)
    }

    // Log activity
    await logActivity('upload', 'file', data.id, {
        file_name: file.name,
        size: file.size,
        category: options.category
    })

    return data as FileMetadata
}

/**
 * Download and decrypt a file
 */
export async function downloadFile(fileId: string): Promise<Blob> {
    const supabase = createClient()

    // Get file metadata
    const { data: metadata, error: metadataError } = await supabase
        .from('files')
        .select('*')
        .eq('id', fileId)
        .single()

    if (metadataError || !metadata) {
        throw new Error('File not found')
    }

    // Download encrypted file
    const { data: encryptedData, error: downloadError } = await supabase.storage
        .from('vault-files')
        .download(metadata.storage_path)

    if (downloadError || !encryptedData) {
        throw new Error(`Download failed: ${downloadError?.message}`)
    }

    // Convert blob to ArrayBuffer
    const buffer = await encryptedData.arrayBuffer()
    const combinedData = new Uint8Array(buffer)

    // Extract IV and ciphertext
    const iv = combinedData.slice(0, 12)
    const ciphertext = combinedData.slice(12)

    // Import encryption key
    const { importKey } = await import('./crypto')
    const key = await importKey(metadata.encryption_key)

    // Decrypt data
    const { decryptData } = await import('./crypto')
    const decryptedData = await decryptData(key, iv, ciphertext)

    // Return as blob with original mime type
    return new Blob([decryptedData], { type: metadata.mime_type })
}

/**
 * Delete a file from storage and database
 */
export async function deleteFile(fileId: string): Promise<void> {
    const supabase = createClient()

    // Get file metadata to find storage path
    const { data: metadata, error: metadataError } = await supabase
        .from('files')
        .select('storage_path, file_name')
        .eq('id', fileId)
        .single()

    if (metadataError || !metadata) {
        throw new Error('File not found')
    }

    // Delete from storage
    const { error: storageError } = await supabase.storage
        .from('vault-files')
        .remove([metadata.storage_path])

    if (storageError) {
        console.error('Storage deletion error:', storageError)
    }

    // Delete from database
    const { error: dbError } = await supabase
        .from('files')
        .delete()
        .eq('id', fileId)

    if (dbError) {
        throw new Error(`Database error: ${dbError.message}`)
    }

    // Log activity
    await logActivity('delete', 'file', fileId, {
        file_name: metadata.file_name
    })
}

/**
 * List all files for the current user
 */
export async function listFiles(category?: string): Promise<FileMetadata[]> {
    const supabase = createClient()

    let query = supabase
        .from('files')
        .select('*')
        .order('created_at', { ascending: false })

    if (category) {
        query = query.eq('category', category)
    }

    const { data, error } = await query

    if (error) {
        throw new Error(`Failed to fetch files: ${error.message}`)
    }

    return data as FileMetadata[]
}
