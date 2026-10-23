export const BENEFICIARY_ACCESS_MODES = ['immediate', 'on_release'] as const

export type BeneficiaryAccessMode = (typeof BENEFICIARY_ACCESS_MODES)[number]

export function isBeneficiaryAccessMode(value: unknown): value is BeneficiaryAccessMode {
    return value === 'immediate' || value === 'on_release'
}

/** Shown before an immediate-access invite is sent, and in that invite email. */
export function immediateAccessSentence(name: string): string {
    return `Once ${name} accepts, they can view and download all files in this vault.`
}

/** Shown when access waits for the owner to release it. */
export function onReleaseAccessSentence(name: string): string {
    return `${name} can view and download files in this vault only after you release access. Accepting the invitation does not open the vault.`
}

export function accessSentence(mode: BeneficiaryAccessMode, name: string): string {
    return mode === 'immediate' ? immediateAccessSentence(name) : onReleaseAccessSentence(name)
}

export function assertInviteAcknowledged(acknowledged: unknown): void {
    if (acknowledged !== true) {
        throw new Error('Confirm how this person gets access before sending the invitation')
    }
}
