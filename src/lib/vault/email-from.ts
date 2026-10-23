/** Resend sender. Set VAULT_EMAIL_FROM in the environment. This module has no default address and does not read secret values into source. */
export function vaultEmailFrom(value: string | undefined = process.env.VAULT_EMAIL_FROM): string | null {
    const from = value?.trim()
    return from ? from : null
}
