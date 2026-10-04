import type { VaultFile } from '@/types/vault'

export function exportFilesToCSV(files: VaultFile[]): void {
    const headers = ['File Name', 'Category', 'Size (bytes)', 'Size (formatted)', 'Description', 'Upload Date']

    const formatBytes = (bytes: number): string => {
        if (bytes === 0) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    const rows = files.map((file) => [
        file.file_name,
        file.category,
        file.file_size.toString(),
        formatBytes(file.file_size),
        file.description || '',
        new Date(file.created_at).toLocaleString(),
    ])

    const sanitizeCell = (cell: string): string => {
        const sanitized = cell.replace(/"/g, '""')
        if (/^[=+\-@\t\r]/.test(sanitized)) {
            return `"'${sanitized}"`
        }
        return `"${sanitized}"`
    }

    const csvContent = [
        headers.join(','),
        ...rows.map((row) => row.map(sanitizeCell).join(',')),
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `vault-files-export-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    window.URL.revokeObjectURL(url)
}

export function base64ToBlob(dataBase64: string, mimeType: string): Blob {
    const binary = atob(dataBase64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index)
    }
    return new Blob([bytes], { type: mimeType })
}
