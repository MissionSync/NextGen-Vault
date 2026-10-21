/** Signed export links expire quickly so a copied URL is not a standing download. */
export const EXPORT_SIGNED_URL_SECONDS = 120

/**
 * One cap for the finished zip and the bucket limit. Supabase Free rejects
 * uploads above 50 MiB. Raise this single value when the plan is known.
 */
export const MAX_EXPORT_BYTES = 48 * 1024 * 1024

/** Longer than the signed link, so a download can finish before cleanup. */
export const EXPORT_OBJECT_MAX_AGE_MS = 5 * 60 * 1000

/** Failed password checks stored per user. Server-side auth calls share one IP. */
export const EXPORT_REAUTH_MAX_FAILURES = 5
export const EXPORT_REAUTH_WINDOW_MINUTES = 15

const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const EXPORT_OBJECT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.zip$/

export function exportLimitLabel(): string {
    return `${MAX_EXPORT_BYTES / (1024 * 1024)} MB`
}

export function exportTooLargeError(): string {
    return `This vault is larger than the ${exportLimitLabel()} export limit.`
}

export function exportReauthLimitedError(): string {
    return `Too many password attempts. Try again in ${EXPORT_REAUTH_WINDOW_MINUTES} minutes.`
}

export function exportObjectPath(userId: string): string {
    const folder = userId.toLowerCase()
    if (!USER_ID.test(folder)) {
        throw new Error('The vault could not be exported')
    }
    return `${folder}/${crypto.randomUUID()}.zip`
}

export function exportPathOwnedBy(userId: string, path: string): boolean {
    const folder = userId.toLowerCase()
    return USER_ID.test(folder) && EXPORT_OBJECT.test(path) && path.startsWith(`${folder}/`)
}

export function expiredExportObjectNames(
    entries: { name: string; createdAt: string | null | undefined }[],
    nowMs: number,
    maxAgeMs = EXPORT_OBJECT_MAX_AGE_MS,
): string[] {
    return entries.filter((entry) => {
        if (!entry.name || entry.name.includes('/') || entry.name.includes('..')) return false
        const created = Date.parse(entry.createdAt || '')
        return Number.isFinite(created) && nowMs - created >= maxAgeMs
    }).map((entry) => entry.name)
}

/** Plaintext passwords are included only when this request just re-authenticated. */
export function passwordExportAllowed(includePasswords: boolean, reauthenticated: boolean): boolean {
    return includePasswords === true && reauthenticated === true
}
