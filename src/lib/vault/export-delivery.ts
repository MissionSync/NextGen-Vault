/** Signed export links expire quickly so a copied URL is not a standing download. */
export const EXPORT_SIGNED_URL_SECONDS = 120

const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function exportObjectPath(userId: string): string {
    const folder = userId.toLowerCase()
    if (!USER_ID.test(folder)) {
        throw new Error('The vault could not be exported')
    }
    return `${folder}/${crypto.randomUUID()}.zip`
}

/** Plaintext passwords are included only when this request just re-authenticated. */
export function passwordExportAllowed(includePasswords: boolean, reauthenticated: boolean): boolean {
    return includePasswords === true && reauthenticated === true
}
