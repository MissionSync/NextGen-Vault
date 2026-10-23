/** Firm app routes. /for-firms is the public marketing page and must stay outside this check. */
export function isFirmAppPath(pathname: string): boolean {
    return pathname === '/firm' || pathname.startsWith('/firm/')
}
