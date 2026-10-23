const DEMO_MAILTO = 'mailto:support@nextgen-vault.com?subject=Firm%20demo'

export function firmDemoLink(configured: string | undefined = process.env.NEXT_PUBLIC_FIRM_DEMO_URL): {
    href: string
    label: string
} {
    const url = configured?.trim()
    if (url) {
        return { href: url, label: 'Book a 20-minute demo' }
    }
    return { href: DEMO_MAILTO, label: 'Email us for a demo' }
}
