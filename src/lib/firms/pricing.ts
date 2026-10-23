/**
 * Founding-firm pilot price. This object is the only place the price is defined.
 * Change `label` (and the matching table fields below it) to change /for-firms.
 */
export const FIRM_PILOT_PRICE = {
    label: '$99/mo for 25 vaults (founding-firm pilot)',
    monthly: '$99 / month',
    vaults: '25 client vaults',
    metaOffer: '$99/month for 25 client vaults',
    seatLimit: 25,
} as const

export const FIRM_PAGE_TITLE = 'NextGen Vault for Firms'

export const FIRM_PAGE_DESCRIPTION =
    `Give each client a secure, encrypted vault for their estate documents, carrying your firm's name. Founding-firm pilot: ${FIRM_PILOT_PRICE.metaOffer}.`
