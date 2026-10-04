/** Single-use invite tokens are 32 random bytes, base64url, with no padding. */
export const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export function isInviteToken(value: unknown): value is string {
    return typeof value === 'string' && INVITE_TOKEN_PATTERN.test(value)
}
