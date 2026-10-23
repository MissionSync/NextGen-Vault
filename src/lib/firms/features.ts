export type FirmFeatureStatus = 'live' | 'coming_soon'

export interface FirmFeature {
    id: string
    title: string
    body: string
    status: FirmFeatureStatus
}

/** White-label steps, in page order. Flip `status` when a step ships. */
export const FIRM_STEPS: FirmFeature[] = [
    {
        id: 'firm-setup',
        title: 'Set up your firm',
        body: 'Add your firm name, logo, and brand color once.',
        status: 'live',
    },
    {
        id: 'client-invites',
        title: 'Invite clients',
        body: 'Send each client an invitation from your firm dashboard. The email shows your firm name. Each invited client who sets up an account uses one of your vault seats.',
        status: 'live',
    },
    {
        id: 'clients-fill',
        title: 'Clients fill their vault',
        body: 'Clients upload their signed documents, save account logins in the password vault, and add family members as beneficiaries.',
        status: 'live',
    },
    {
        id: 'progress',
        title: 'You see progress, not contents',
        body: 'Your dashboard shows which clients have accepted and whether they have uploaded a file. It does not give firm staff access to what is inside a client vault.',
        status: 'live',
    },
]

/** Product features. The page badges read this list, so going live is a one-line status change. */
export const FIRM_FEATURES: FirmFeature[] = [
    {
        id: 'storage',
        title: 'Encrypted document storage',
        body: 'Upload PDFs, Word and Excel files, images, audio, and video, up to 50 MB per file. Sort them into categories (documents, financial, medical, photos, videos, passwords, other), add notes, search, filter, and manage files in bulk.',
        status: 'live',
    },
    {
        id: 'passwords',
        title: 'Password vault',
        body: 'Clients save logins for bank, email, and social-media accounts. Each password is encrypted before it is stored.',
        status: 'live',
    },
    {
        id: 'memories',
        title: 'Photos and videos',
        body: 'A Memories view collects the photos and videos a client wants to pass on.',
        status: 'live',
    },
    {
        id: 'beneficiaries',
        title: 'Beneficiaries with single-use invitations',
        body: 'Clients add family members and send them an invitation. Each link works once, only for that email address, and expires after 7 days.',
        status: 'live',
    },
    {
        id: 'activity',
        title: 'Activity log',
        body: 'Uploads, deletions, beneficiary changes, and settings changes are recorded, and the client can review them.',
        status: 'live',
    },
    {
        id: 'inventory',
        title: 'File inventory export',
        body: 'Clients can download a CSV list of everything in their vault, and download any file individually.',
        status: 'live',
    },
    {
        id: 'release',
        title: 'Release controls',
        body: 'By default, a beneficiary does not get files when they accept. The client releases access, and only then can that person view and download files.',
        status: 'live',
    },
    {
        id: 'branding',
        title: 'Firm branding',
        body: 'Your name, logo, and color on the client vault, login, and emails.',
        status: 'live',
    },
    {
        id: 'seats',
        title: 'Client invitations and a seat dashboard',
        body: 'Invite clients from the firm dashboard and see which seats are in use.',
        status: 'live',
    },
    {
        id: 'full-export',
        title: 'Download everything export',
        body: 'One archive with every file and a manifest, so a client can take the whole vault anywhere. Saved passwords are included only when the client asks for them.',
        status: 'live',
    },
    {
        id: 'automated-release',
        title: 'Check-ins and a waiting period',
        body: 'The settings screen saves these preferences today, but nothing runs on them yet.',
        status: 'coming_soon',
    },
]

export function featureBadge(status: FirmFeatureStatus): 'Live' | 'Coming soon' {
    return status === 'live' ? 'Live' : 'Coming soon'
}

export const BENEFICIARY_ACCESS_NOTICE =
    'Please read: how beneficiary access works today. New beneficiaries do not receive files when they accept. The client releases access, and only then can that person view and download the files. A client can choose immediate access instead. Once that person accepts, they can view and download all files in the vault, and access does not wait for a death or incapacity. Clients should choose immediate access only for someone they are comfortable giving the files now. Check-ins and a waiting period are still coming soon.'
