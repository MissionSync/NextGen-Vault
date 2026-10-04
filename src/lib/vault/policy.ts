export const MAX_FILE_BYTES = 50 * 1024 * 1024
export const FREE_STORAGE_LIMIT_BYTES = 5 * 1024 * 1024 * 1024

export const FILE_CATEGORIES = [
    'documents',
    'photos',
    'videos',
    'passwords',
    'financial',
    'medical',
    'other',
] as const

export type FileCategory = (typeof FILE_CATEGORIES)[number]

/** Columns safe to return to the browser. Key material and object paths stay on the server. */
export const FILE_LIST_COLUMNS = 'id, file_name, file_size, mime_type, category, description, created_at, updated_at'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ALLOWED_MIME_TYPES = new Set([
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/json',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/heic',
    'image/heif',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'audio/mpeg',
    'audio/wav',
    'audio/wave',
    'audio/ogg',
    'audio/mp4',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
])

const EXTENSION_MIME: Record<string, string> = {
    pdf: 'application/pdf',
    txt: 'text/plain',
    csv: 'text/csv',
    json: 'application/json',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    heic: 'image/heic',
    heif: 'image/heif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip',
}

export function isUuid(value: string): boolean {
    return UUID_PATTERN.test(value)
}

export function storageObjectPath(userId: string, fileId: string): string {
    if (!isUuid(userId) || !isUuid(fileId)) {
        throw new Error('Invalid storage path')
    }
    return `${userId}/${fileId}`
}

export function isFileCategory(value: string): value is FileCategory {
    return (FILE_CATEGORIES as readonly string[]).includes(value)
}

export function sanitizeFileName(name: string): string {
    const base = name.split(/[/\\]/).pop() || 'file'
    const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').trim()
    return (cleaned || 'file').slice(0, 255)
}

export function resolveMimeType(type: string, name: string): string | null {
    const normalized = type.trim().toLowerCase()
    if (ALLOWED_MIME_TYPES.has(normalized)) {
        return normalized
    }
    if (normalized === '' || normalized === 'application/octet-stream') {
        const extension = name.split('.').pop()?.toLowerCase() || ''
        return EXTENSION_MIME[extension] || null
    }
    return null
}

export function assertAllowedUpload(file: { size: number; type: string; name: string }): string {
    if (!Number.isFinite(file.size) || file.size <= 0) {
        throw new Error('File is empty')
    }
    if (file.size > MAX_FILE_BYTES) {
        throw new Error('File exceeds the 50 MB size limit')
    }
    const mimeType = resolveMimeType(file.type, file.name)
    if (!mimeType) {
        throw new Error('File type is not allowed')
    }
    return mimeType
}

export function assertWithinQuota(usedBytes: number, incomingBytes: number, limitBytes: number): void {
    if (incomingBytes < 0 || usedBytes < 0 || limitBytes < 0) {
        throw new Error('Invalid storage quota')
    }
    if (usedBytes + incomingBytes > limitBytes) {
        throw new Error('This upload exceeds your plan storage limit')
    }
}

export function clampDescription(value: unknown): string | null {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    if (!trimmed) return null
    return trimmed.slice(0, 2000)
}
