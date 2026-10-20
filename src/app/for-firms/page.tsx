import type { Metadata } from 'next'
import Link from 'next/link'
import { FolderLock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { PublicFooter } from '@/components/public-footer'
import { firmDemoLink } from '@/lib/firms/demo'
import { BENEFICIARY_ACCESS_NOTICE, FIRM_FEATURES, FIRM_STEPS, featureBadge } from '@/lib/firms/features'
import { FIRM_PAGE_DESCRIPTION, FIRM_PAGE_TITLE, FIRM_PILOT_PRICE } from '@/lib/firms/pricing'

export const metadata: Metadata = {
    title: { absolute: FIRM_PAGE_TITLE },
    description: FIRM_PAGE_DESCRIPTION,
}

const faqs = [
    {
        question: 'Can our firm see what is in a client vault?',
        answer: 'No. Firm staff see seat and invitation status, and whether a client has uploaded at least one file. They do not see documents, file names, or passwords. Clients control their own vault.',
    },
    {
        question: 'Is this zero-knowledge / end-to-end encrypted?',
        answer: 'No, and we will not claim it is. Files and passwords are encrypted with AES-256-GCM on our servers, with keys managed server-side and never sent to the browser. That lets a vault be passed on even if the client password is lost. NextGen Vault is not a zero-knowledge service. The Security section above explains the tradeoff.',
    },
    {
        question: 'When does a beneficiary get access?',
        answer: 'By default, only after the client releases access. Accepting the invitation does not open the vault. A client can choose immediate access instead, and then that person can view and download files as soon as they accept. Check-ins and a waiting period are coming soon. Until those exist, the settings screen only saves the preference.',
    },
    {
        question: 'Can a client take everything with them?',
        answer: 'Today a client can download each file and export a CSV inventory of the vault. A one-click download-everything archive is coming soon, and pilot firms get it first.',
    },
    {
        question: 'Do you have SOC 2?',
        answer: 'Not yet. We do not have SOC 2 or a HIPAA attestation yet. Send us your vendor questionnaire and we will answer it directly.',
    },
    {
        question: 'Who is behind NextGen Vault?',
        answer: 'NextGen Vault is built by Poietes LLC. Questions: support@nextgen-vault.com. Contact and address: https://poietes.org/.',
    },
    {
        question: 'Does this replace our document management system?',
        answer: 'No. It is a client-facing vault for the documents and information a family will need, not a practice-management tool.',
    },
]

function StatusBadge({ status }: { status: 'live' | 'coming_soon' }) {
    const label = featureBadge(status)
    return <Badge variant={status === 'live' ? 'default' : 'outline'}>{label}</Badge>
}

export default function ForFirmsPage() {
    const demo = firmDemoLink()
    const liveFeatures = FIRM_FEATURES.filter((feature) => feature.status === 'live')
    const upcomingFeatures = FIRM_FEATURES.filter((feature) => feature.status === 'coming_soon')

    return (
        <div className="min-h-screen bg-white text-gray-950 dark:bg-gray-950 dark:text-gray-50">
            <nav className="sticky top-0 z-50 border-b bg-white/90 backdrop-blur-md dark:bg-gray-950/90">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
                    <Link href="/" className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <FolderLock className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-lg font-semibold tracking-tight">NextGen Vault</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" asChild>
                            <a href="#security">Security</a>
                        </Button>
                        <Button size="sm" asChild>
                            <a href={demo.href}>{demo.label}</a>
                        </Button>
                    </div>
                </div>
            </nav>

            <main>
                <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">NextGen Vault for firms</p>
                    <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
                        Your clients&apos; estate plan, organized and protected, under your firm&apos;s name.
                    </h1>
                    <p className="mt-5 max-w-2xl text-base leading-7 text-gray-700 sm:text-lg dark:text-gray-300">
                        NextGen Vault gives each client a private, encrypted place for their will, powers of attorney, directives, and the account details their family will need later. For firms, it is white-labeled, so clients see your brand and not ours.
                    </p>
                    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button asChild>
                            <a href={demo.href}>{demo.label}</a>
                        </Button>
                        <Button variant="outline" asChild>
                            <a href="#security">See how it&apos;s secured</a>
                        </Button>
                    </div>
                    <p className="mt-4 max-w-2xl text-sm leading-6 text-gray-700 dark:text-gray-300">
                        Founding-firm pilot: {FIRM_PILOT_PRICE.label}. The firm branding features are in development with our pilot firms; see how white-labeling works for what is live today and what is coming soon.
                    </p>
                </section>

                <section className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">You sign the plan. Then it disappears into a drawer.</h2>
                        <div className="mt-8 grid gap-4 md:grid-cols-3">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Families can&apos;t find the documents.</CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm leading-6 text-gray-700 dark:text-gray-300">
                                    The original will is in a safe deposit box, the healthcare directive is in an email from 2019, and nobody knows which bank holds the IRA. When a crisis or a death comes, the family calls you, or worse, they don&apos;t.
                                </CardContent>
                            </Card>
                            <Card>
                                <CardHeader>
                                    <CardTitle>The relationship ends at signing.</CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm leading-6 text-gray-700 dark:text-gray-300">
                                    Most clients don&apos;t hear from the firm again until something goes wrong. A vault with your name on it brings clients back to you to review and update, and it introduces you to the next generation.
                                </CardContent>
                            </Card>
                            <Card>
                                <CardHeader>
                                    <CardTitle>Your ethics duties still apply.</CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm leading-6 text-gray-700 dark:text-gray-300">
                                    If client documents are kept in the cloud, your bar&apos;s guidance on technology (for example, ABA Model Rule 1.6(c) and Formal Opinions 477R and 498) expects reasonable security and confidentiality from your vendor. Clients are also entitled to their file (Rule 1.16(d), Formal Op. 471). Pick a vendor who can say plainly how data is encrypted and how a client gets everything back.
                                </CardContent>
                            </Card>
                        </div>
                        <p className="mt-6 text-sm text-gray-700 dark:text-gray-300">Not legal advice; your state&apos;s rules govern.</p>
                    </div>
                </section>

                <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
                    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Your firm&apos;s brand. Your clients&apos; vaults. We stay in the background.</h2>
                    <ol className="mt-8 grid gap-4 sm:grid-cols-2">
                        {FIRM_STEPS.map((step, index) => (
                            <li key={step.id}>
                                <Card className="h-full">
                                    <CardHeader className="gap-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Step {index + 1}</span>
                                            <StatusBadge status={step.status} />
                                        </div>
                                        <CardTitle>{step.title}</CardTitle>
                                    </CardHeader>
                                    <CardContent className="text-sm leading-6 text-gray-700 dark:text-gray-300">
                                        {step.id === 'client-invites'
                                            ? step.body.replace('your vault seats', `your ${FIRM_PILOT_PRICE.seatLimit} vault seats`)
                                            : step.body}
                                    </CardContent>
                                </Card>
                            </li>
                        ))}
                    </ol>
                    <p className="mt-6 max-w-3xl text-sm leading-6 text-gray-700 dark:text-gray-300">
                        You&apos;ll get the branding and invite features as they ship, and you&apos;ll help shape them. We&apos;ll walk you through exactly what is live during your demo.
                    </p>
                </section>

                <section className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Features</h2>
                        <h3 className="mt-8 text-xl font-semibold">Live today</h3>
                        <ul className="mt-4 grid gap-4">
                            {liveFeatures.map((feature) => (
                                <li key={feature.id} className="rounded-lg border bg-white p-4 dark:bg-gray-950">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h4 className="font-medium">{feature.title}</h4>
                                        <StatusBadge status={feature.status} />
                                    </div>
                                    <p className="mt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">{feature.body}</p>
                                </li>
                            ))}
                        </ul>
                        <aside className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                            <p className="font-medium">Please read</p>
                            <p className="mt-1">{BENEFICIARY_ACCESS_NOTICE}</p>
                        </aside>
                        <h3 className="mt-10 text-xl font-semibold">Coming soon</h3>
                        <ul className="mt-4 grid gap-4">
                            {upcomingFeatures.map((feature) => (
                                <li key={feature.id} className="rounded-lg border bg-white p-4 dark:bg-gray-950">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h4 className="font-medium">{feature.title}</h4>
                                        <StatusBadge status={feature.status} />
                                    </div>
                                    <p className="mt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">{feature.body}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="security" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6">
                    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How client data is protected, in plain language</h2>
                    <ul className="mt-6 max-w-3xl space-y-4 text-sm leading-6 text-gray-800 dark:text-gray-200">
                        <li><strong>Encryption at rest.</strong> Every file is encrypted with server-side AES-256-GCM before storage, and each file gets its own random 256-bit key. That file key is itself encrypted with a server master key. Saved passwords are encrypted with AES-256-GCM using the server key.</li>
                        <li><strong>Keys stay on the server.</strong> Encryption keys are never sent to the browser, and the database does not return key material in normal reads.</li>
                        <li><strong>What this means.</strong> Because we manage the keys, NextGen Vault is not a zero-knowledge service. Anyone holding both the server key and the stored data could decrypt it. We chose this design so a vault can be passed on to beneficiaries without depending on a password the client may have forgotten.</li>
                        <li><strong>Access controls.</strong> Row-level security in the database limits each account to its own data and whatever has been shared with it. Files sit in a private storage bucket under per-account paths.</li>
                        <li><strong>In transit.</strong> All traffic uses HTTPS with HSTS, plus strict security headers (Content-Security-Policy, frame blocking, no MIME sniffing).</li>
                        <li><strong>Infrastructure.</strong> Built on Supabase (database, authentication, file storage) and Vercel (hosting). Stripe handles payments and Resend sends email.</li>
                        <li><strong>Certifications.</strong> There is no SOC 2 yet, and we don&apos;t have a HIPAA attestation yet. We&apos;ll answer your security questionnaire honestly and walk through the architecture on a call.</li>
                        <li><strong>Report a concern:</strong> <a className="underline" href="mailto:support@nextgen-vault.com?subject=Security">support@nextgen-vault.com</a>, with &quot;Security&quot; in the subject.</li>
                    </ul>
                </section>

                <section id="pricing" className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6">
                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Founding-firm pilot</h2>
                        <p className="mt-3 text-lg font-medium">{FIRM_PILOT_PRICE.label}</p>
                        <div className="mt-6 max-w-3xl overflow-x-auto rounded-lg border bg-white dark:bg-gray-950">
                            <Table>
                                <TableBody>
                                    <TableRow>
                                        <TableCell className="font-medium">Price</TableCell>
                                        <TableCell>{FIRM_PILOT_PRICE.monthly}</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-medium">Includes</TableCell>
                                        <TableCell>Up to {FIRM_PILOT_PRICE.vaults} under your firm</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-medium">Live now</TableCell>
                                        <TableCell>Encrypted storage, password vault, beneficiaries, release controls, activity log, file inventory export</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-medium">Added during the pilot</TableCell>
                                        <TableCell>Firm branding and full export are marked Coming soon until they ship. Client invitations and the seat dashboard are live.</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-medium">Who it&apos;s for</TableCell>
                                        <TableCell>Estate-planning and elder-law firms with 1–10 attorneys</TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                        </div>
                        <div className="mt-6">
                            <Button asChild>
                                <a href={demo.href}>{demo.label}</a>
                            </Button>
                        </div>
                        <p className="mt-4 text-sm text-gray-700 dark:text-gray-300">Pilot terms are set out in writing before you start. Billing for this pilot is a manual invoice.</p>
                    </div>
                </section>

                <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
                    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">FAQ</h2>
                    <div className="mt-6 max-w-3xl divide-y rounded-lg border">
                        {faqs.map((item) => (
                            <details key={item.question} className="group px-4 py-3">
                                <summary className="cursor-pointer text-base font-medium">{item.question}</summary>
                                <p className="pb-2 pt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">{item.answer}</p>
                            </details>
                        ))}
                    </div>
                </section>

                <section className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6">
                        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">See it with your firm&apos;s clients in mind.</h2>
                        <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-gray-700 sm:text-base dark:text-gray-300">
                            In 20 minutes we&apos;ll show you the client vault, explain exactly how encryption and beneficiary access work today, and set out what founding firms get during the pilot.
                        </p>
                        <div className="mt-8">
                            <Button asChild>
                                <a href={demo.href}>{demo.label}</a>
                            </Button>
                        </div>
                        <p className="mt-4 text-sm text-gray-700 dark:text-gray-300">
                            Or email <a className="underline" href="mailto:support@nextgen-vault.com">support@nextgen-vault.com</a>
                        </p>
                    </div>
                </section>
            </main>

            <PublicFooter productName="NextGen Vault" line="NextGen Vault." />
            <p className="bg-gray-50 px-4 pb-8 text-center text-sm text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                Poietes LLC · 30 N Gould St, Sheridan, WY 82801 · <a className="underline" href="tel:+14803820210">480-382-0210</a> · <a className="underline" href="https://poietes.org/">poietes.org</a>
            </p>
        </div>
    )
}
