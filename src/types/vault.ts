export interface VaultFile {
    id: string
    file_name: string
    file_size: number
    mime_type: string
    category: string
    description: string | null
    created_at: string
    updated_at: string
    shared?: boolean
}

export interface VaultPassword {
    id: string
    title: string
    username: string
    password: string
    url: string | null
    category: 'social_media' | 'general'
    notes: string | null
    created_at: string
}

export interface VaultDownload {
    fileName: string
    mimeType: string
    dataBase64: string
}
