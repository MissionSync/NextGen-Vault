import { createClient } from './supabase/client'
import { FileMetadata } from './storage'

/**
 * Bulk delete multiple files
 */
export async function bulkDeleteFiles(fileIds: string[]): Promise<{ success: number; failed: number }> {
    const supabase = createClient()
    let success = 0
    let failed = 0

    for (const fileId of fileIds) {
        try {
            // Get file metadata to find storage path
            const { data: metadata, error: metadataError } = await supabase
                .from('files')
                .select('storage_path, file_name')
                .eq('id', fileId)
                .single()

            if (metadataError || !metadata) {
                failed++
                continue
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
                failed++
            } else {
                success++
            }
        } catch (error) {
            console.error('Error deleting file:', error)
            failed++
        }
    }

    return { success, failed }
}

/**
 * Bulk update category for multiple files
 */
export async function bulkUpdateCategory(fileIds: string[], category: string): Promise<{ success: number; failed: number }> {
    const supabase = createClient()

    const { error } = await supabase
        .from('files')
        .update({ category })
        .in('id', fileIds)

    if (error) {
        console.error('Bulk category update error:', error)
        return { success: 0, failed: fileIds.length }
    }

    return { success: fileIds.length, failed: 0 }
}

/**
 * Export all files metadata to CSV
 */
export function exportFilesToCSV(files: FileMetadata[]): void {
    const headers = ['File Name', 'Category', 'Size (bytes)', 'Size (formatted)', 'Description', 'Upload Date']

    const formatBytes = (bytes: number): string => {
        if (bytes === 0) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    const rows = files.map(file => [
        file.file_name,
        file.category,
        file.file_size.toString(),
        formatBytes(file.file_size),
        file.description || '',
        new Date(file.created_at).toLocaleString()
    ])

    // Sanitize cells to prevent CSV formula injection (=, +, -, @, \t, \r)
    const sanitizeCell = (cell: string): string => {
        const sanitized = cell.replace(/"/g, '""')
        if (/^[=+\-@\t\r]/.test(sanitized)) {
            return `"'${sanitized}"`
        }
        return `"${sanitized}"`
    }

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(sanitizeCell).join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `vault-files-export-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    window.URL.revokeObjectURL(url)
}
