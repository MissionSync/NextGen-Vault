const NEXT_BASE = 'https://nextgen-vault.local'

/**
 * Auth callback `next` values must stay on this site.
 * Accepts only a path with one leading slash. Protocol-relative (`//`),
 * backslash, and absolute URLs are sent to the fallback instead.
 */
export function safeNextPath(raw: string | null | undefined, fallback = '/dashboard'): string {
    if (typeof raw !== 'string' || raw.length === 0) return fallback
    if (raw !== raw.trim()) return fallback
    if (/[\u0000-\u001F\u007F]/.test(raw)) return fallback
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback
    if (raw.includes('\\') || raw.includes('://')) return fallback

    let url: URL
    try {
        url = new URL(raw, NEXT_BASE)
    } catch {
        return fallback
    }
    if (url.origin !== NEXT_BASE) return fallback

    let decodedPath: string
    try {
        decodedPath = decodeURIComponent(url.pathname)
    } catch {
        return fallback
    }
    if (!decodedPath.startsWith('/') || decodedPath.startsWith('//') || decodedPath.includes('\\') || decodedPath.includes('://')) {
        return fallback
    }

    return `${url.pathname}${url.search}${url.hash}`
}

/** Signed-in visitors leave these pages. Recovery pages are not included. */
export function isPublicSignInPath(pathname: string): boolean {
    return pathname === '/login' || pathname === '/signup'
}

/** Server-action redirects reject the client promise. Rethrow so navigation still happens. */
export function isNextRedirect(error: unknown): boolean {
    if (typeof error !== 'object' || error === null || !('digest' in error)) return false
    const digest = (error as { digest: unknown }).digest
    return typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')
}
