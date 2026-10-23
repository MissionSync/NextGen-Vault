export const MAX_LOGO_BYTES = 512 * 1024

const LOGO_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/
const FIRM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function startsWith(bytes: Uint8Array, prefix: number[]): boolean {
    if (bytes.byteLength < prefix.length) return false
    return prefix.every((value, index) => bytes[index] === value)
}

function channel(hex: string, offset: number): number {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(hex: string): number {
    return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)
}

export function contrastRatio(hex: string, against = '#ffffff'): number {
    const left = relativeLuminance(hex)
    const right = relativeLuminance(against)
    const lighter = Math.max(left, right)
    const darker = Math.min(left, right)
    return (lighter + 0.05) / (darker + 0.05)
}

/** Returns the color when it is a #rrggbb with at least 4.5:1 contrast against white. */
export function readableBrandColor(value: string | null | undefined): string | null {
    if (!value || !/^#[0-9a-fA-F]{6}$/.test(value)) return null
    return contrastRatio(value) >= 4.5 ? value : null
}

export function firmLogoUrl(logoPath: string | null | undefined, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL): string | null {
    if (!logoPath || !supabaseUrl || !LOGO_PATH.test(logoPath)) return null
    const base = supabaseUrl.replace(/\/$/, '')
    const path = logoPath.split('/').map((part) => encodeURIComponent(part)).join('/')
    return `${base}/storage/v1/object/public/firm-assets/${path}`
}

/** PNG, JPEG, or WebP, decided from the file bytes. SVG is not accepted. */
export function assertLogoFile(bytes: Uint8Array): 'png' | 'jpg' | 'webp' {
    if (bytes.byteLength > MAX_LOGO_BYTES) {
        throw new Error('Logo files must be 512 KB or smaller.')
    }
    if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
    if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpg'
    if (
        startsWith(bytes, [0x52, 0x49, 0x46, 0x46])
        && bytes.byteLength >= 12
        && bytes[8] === 0x57
        && bytes[9] === 0x45
        && bytes[10] === 0x42
        && bytes[11] === 0x50
    ) {
        return 'webp'
    }
    throw new Error('Logo files must be PNG, JPEG, or WebP.')
}

export function firmLogoObjectPath(firmId: string, kind: 'png' | 'jpg' | 'webp'): string {
    const folder = firmId.toLowerCase()
    if (!FIRM_ID.test(folder)) {
        throw new Error('The logo could not be saved.')
    }
    return `${folder}/${crypto.randomUUID()}.${kind}`
}
