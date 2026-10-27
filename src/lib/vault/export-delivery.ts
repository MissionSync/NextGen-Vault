/** Signed export links expire quickly so a copied URL is not a standing download. */
export const EXPORT_SIGNED_URL_SECONDS = 120

/**
 * One cap for the finished zip and the bucket limit. Supabase Free rejects
 * uploads above 50 MiB. Raise this single value when the plan is known.
 */
export const MAX_EXPORT_BYTES = 48 * 1024 * 1024

/** Longer than the signed link, so a download can finish before cleanup. */
export const EXPORT_OBJECT_MAX_AGE_MS = 5 * 60 * 1000

/**
 * Re-auth tries per user inside EXPORT_REAUTH_WINDOW_MINUTES.
 * export_reauth_attempt_allowed consumes one try in the same upsert as the check.
 * Server-side auth calls share one IP, so this counter is the per-user limit.
 */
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

type ListedExportObject = { name: string; created_at?: string | null }

type ExportObjectBucket = {
    list: (
        path: string,
        options?: { limit?: number; offset?: number },
    ) => Promise<{ data: ListedExportObject[] | null; error: unknown }>
    remove: (paths: string[]) => Promise<{ error: unknown }>
}

const EXPORT_LIST_PAGE = 100

/** Removes expired zips through the Storage API. A list or remove error leaves the export running. */
export async function removeExpiredExportObjects(
    bucket: ExportObjectBucket,
    userId: string,
    nowMs: number,
): Promise<string[]> {
    const folder = userId.toLowerCase()
    if (!USER_ID.test(folder)) return []

    const entries: { name: string; createdAt: string | null | undefined }[] = []
    let offset = 0
    for (;;) {
        const { data, error } = await bucket.list(folder, { limit: EXPORT_LIST_PAGE, offset })
        if (error || !data || data.length === 0) break
        for (const entry of data) {
            entries.push({ name: entry.name, createdAt: entry.created_at })
        }
        if (data.length < EXPORT_LIST_PAGE) break
        offset += data.length
    }

    const stale = expiredExportObjectNames(entries, nowMs)
    if (stale.length === 0) return []
    const paths = stale.map((name) => `${folder}/${name}`)
    const { error } = await bucket.remove(paths)
    if (error) return []
    return paths
}

/** Lists every user folder and removes expired zips. Used with the service role, which can see the whole bucket. */
export async function removeExpiredExportBucket(
    bucket: ExportObjectBucket,
    nowMs: number,
): Promise<string[]> {
    const folders: string[] = []
    let offset = 0
    for (;;) {
        const { data, error } = await bucket.list('', { limit: EXPORT_LIST_PAGE, offset })
        if (error || !data || data.length === 0) break
        for (const entry of data) {
            if (!entry.name) continue
            const folder = entry.name.toLowerCase()
            if (USER_ID.test(folder)) folders.push(folder)
        }
        if (data.length < EXPORT_LIST_PAGE) break
        offset += data.length
    }

    const removed: string[] = []
    for (const folder of folders) {
        removed.push(...await removeExpiredExportObjects(bucket, folder, nowMs))
    }
    return removed
}
