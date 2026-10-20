const MAX_LOGO_BYTES = 512 * 1024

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
    if (!logoPath || !supabaseUrl || !/^[0-9a-f-]{36}\/logo\.(png|jpg|svg)$/i.test(logoPath)) return null
    const base = supabaseUrl.replace(/\/$/, '')
    const path = logoPath.split('/').map((part) => encodeURIComponent(part)).join('/')
    return `${base}/storage/v1/object/public/firm-assets/${path}`
}

export function assertLogoFile(file: { size: number; type: string; name: string; text?: string }): 'png' | 'jpg' | 'svg' {
    if (file.size > MAX_LOGO_BYTES) {
        throw new Error('Logo files must be 512 KB or smaller.')
    }
    const type = file.type.toLowerCase()
    const name = file.name.toLowerCase()
    const isPng = type === 'image/png' || name.endsWith('.png')
    const isJpeg = type === 'image/jpeg' || name.endsWith('.jpg') || name.endsWith('.jpeg')
    const isSvg = type === 'image/svg+xml' || name.endsWith('.svg')
    if (!isPng && !isJpeg && !isSvg) {
        throw new Error('Logo files must be PNG, JPEG, or SVG.')
    }
    if (isSvg) {
        const text = file.text || ''
        if (/<script/i.test(text) || /javascript:/i.test(text) || /\son[a-z]+\s*=/i.test(text)) {
            throw new Error('That SVG is not allowed.')
        }
        return 'svg'
    }
    return isPng ? 'png' : 'jpg'
}
