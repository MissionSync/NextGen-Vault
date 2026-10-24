/** From header for vault email. Set VAULT_EMAIL_FROM to the Proton address, or an alias on that domain. This module has no default address and does not read secret values into source. */
export function vaultEmailFrom(value: string | undefined = process.env.VAULT_EMAIL_FROM): string | null {
    const from = value?.trim()
    return from ? from : null
}
