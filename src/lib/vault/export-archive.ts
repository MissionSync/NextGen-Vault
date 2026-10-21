import { createHash } from 'node:crypto'
import { isFileCategory, sanitizeFileName } from '@/lib/vault/policy'
import { buildStoredZip } from '@/lib/vault/zip'
import { exportLimitLabel, exportTooLargeError, MAX_EXPORT_BYTES } from '@/lib/vault/export-delivery'

export interface ExportFileInput {
    name: string
    category: string
    bytes: Uint8Array
    uploadedAt: string
    description: string | null
}

export interface VaultExportInput {
    files: ExportFileInput[]
    activity: string[][]
    beneficiaries: string[][]
    passwords: string[][] | null
    maxBytes?: number
}

function csvCell(value: string): string {
    if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
    return value
}

export function toCsv(header: string[], rows: string[][]): string {
    const lines = [header, ...rows].map((row) => row.map(csvCell).join(','))
    return `${lines.join('\n')}\n`
}

function uniqueFilePath(used: Set<string>, category: string, fileName: string): string {
    const folder = isFileCategory(category) ? category : 'other'
    const safeName = sanitizeFileName(fileName)
    const dot = safeName.lastIndexOf('.')
    const stem = dot > 0 ? safeName.slice(0, dot) : safeName
    const ext = dot > 0 ? safeName.slice(dot) : ''
    let path = `files/${folder}/${safeName}`
    let n = 2
    while (used.has(path)) {
        path = `files/${folder}/${stem} (${n})${ext}`
        n += 1
    }
    used.add(path)
    return path
}

export function buildVaultExport(input: VaultExportInput): Buffer {
    const limit = input.maxBytes ?? MAX_EXPORT_BYTES
    const total = input.files.reduce((sum, file) => sum + file.bytes.byteLength, 0)
    if (total > limit) {
        throw new Error(exportTooLargeError())
    }

    const used = new Set<string>()
    const manifestRows: string[][] = []
    const entries: { name: string; data: Uint8Array }[] = []

    for (const file of input.files) {
        const path = uniqueFilePath(used, file.category, file.name)
        const sha256 = createHash('sha256').update(file.bytes).digest('hex')
        manifestRows.push([
            path,
            isFileCategory(file.category) ? file.category : 'other',
            String(file.bytes.byteLength),
            sha256,
            file.uploadedAt,
            file.description || '',
        ])
        entries.push({ name: path, data: file.bytes })
    }

    const includePasswords = input.passwords !== null
    const readme = [
        'NextGen Vault export',
        'The files in this archive are the decrypted contents of this vault.',
        includePasswords
            ? 'passwords.csv contains saved passwords in plain text.'
            : 'Saved passwords are not included.',
        `This download includes at most ${exportLimitLabel()} of file contents.`,
        '',
    ].join('\n')

    entries.push(
        { name: 'README.txt', data: Buffer.from(readme, 'utf8') },
        {
            name: 'manifest.csv',
            data: Buffer.from(toCsv(['name', 'category', 'size', 'sha256', 'uploaded_at', 'description'], manifestRows), 'utf8'),
        },
        {
            name: 'activity-log.csv',
            data: Buffer.from(toCsv(['action', 'resource_type', 'resource_id', 'created_at', 'metadata'], input.activity), 'utf8'),
        },
        {
            name: 'beneficiaries.csv',
            data: Buffer.from(toCsv(
                ['name', 'email', 'relation', 'status', 'access_mode', 'released_at', 'invited_at', 'accepted_at'],
                input.beneficiaries,
            ), 'utf8'),
        },
    )
    if (includePasswords) {
        entries.push({
            name: 'passwords.csv',
            data: Buffer.from(toCsv(['title', 'username', 'password', 'url', 'category', 'notes'], input.passwords || []), 'utf8'),
        })
    }

    const zip = buildStoredZip(entries)
    if (zip.byteLength > limit) {
        throw new Error(exportTooLargeError())
    }
    return zip
}
