import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, FolderLock, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { PublicFooter } from '@/components/public-footer'
import { firmDemoLink } from '@/lib/firms/demo'
import { BENEFICIARY_ACCESS_NOTICE, FIRM_FEATURES, FIRM_STEPS, featureBadge } from '@/lib/firms/features'
import { FIRM_PAGE_DESCRIPTION, FIRM_PAGE_TITLE, FIRM_PILOT_PRICE } from '@/lib/firms/pricing'
import { PRODUCT_NAME } from '@/lib/product'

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
        answer: 'Yes. A client can download each file, export a CSV inventory, and download one archive of the decrypted vault with a manifest. Saved passwords are included only if the client chooses that option.',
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
        <div className="min-h-screen bg-white dark:bg-gray-950">
            <nav className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur-md dark:bg-gray-950/80">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-6">
                    <Link href="/" className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <FolderLock className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span className="text-lg font-semibold tracking-tight">{PRODUCT_NAME}</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" asChild>
                            <a href="#security">Security</a>
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                            <Link href="/login">Log in</Link>
                        </Button>
                        <Button size="sm" asChild>
                            <a href={demo.href}>{demo.label}</a>
                        </Button>
                    </div>
                </div>
            </nav>

            <main>
                <section className="relative overflow-hidden">
                    <div className="absolute inset-0 -z-10">
                        <div className="absolute inset-0 bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950" />
                        <div className="absolute left-1/2 top-0 -z-10 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-gray-200/40 blur-3xl dark:bg-gray-800/20" />
                    </div>
                    <div className="mx-auto max-w-6xl px-6 pb-24 pt-20 md:pb-32 md:pt-28">
                        <div className="mx-auto max-w-3xl text-center">
                            <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-white px-4 py-1.5 text-sm text-muted-foreground shadow-sm dark:bg-gray-900">
                                <Lock className="h-3.5 w-3.5" />
                                For estate-planning firms
                            </div>
                            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
                                Your clients&apos; estate plan, organized and protected,
                                <br />
                                <span className="text-muted-foreground">under your firm&apos;s name.</span>
                            </h1>
                            <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
                                NextGen Vault gives each client a private, encrypted place for their will, powers of attorney, directives, and the account details their family will need later. For firms, it is white-labeled, so clients see your brand and not ours.
                            </p>
                            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
                                <Button size="lg" className="w-full sm:w-auto" asChild>
                                    <a href={demo.href}>
                                        {demo.label}
                                        <ArrowRight className="ml-2 h-4 w-4" />
                                    </a>
                                </Button>
                                <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
                                    <a href="#security">See how it&apos;s secured</a>
                                </Button>
                            </div>
                            <p className="mx-auto mt-6 max-w-xl text-sm leading-6 text-muted-foreground">
                                Founding-firm pilot: {FIRM_PILOT_PRICE.label}. Clients see your firm name, logo, and color. Automated check-ins are still marked Coming soon.
                            </p>
                        </div>
                    </div>
                </section>

                <section className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl font-bold tracking-tight">You sign the plan. Then it disappears into a drawer.</h2>
                        </div>
                        <div className="mt-16 grid gap-6 md:grid-cols-3">
                            <Card className="border bg-white dark:bg-gray-950">
                                <CardHeader>
                                    <CardTitle>Families can&apos;t find the documents.</CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                                    The original will is in a safe deposit box, the healthcare directive is in an email from 2019, and nobody knows which bank holds the IRA. When a crisis or a death comes, the family calls you, or worse, they don&apos;t.
                                </CardContent>
                            </Card>
                            <Card className="border bg-white dark:bg-gray-950">
                                <CardHeader>
                                    <CardTitle>The relationship ends at signing.</CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                                    Most clients don&apos;t hear from the firm again until something goes wrong. A vault with your name on it brings clients back to you to review and update, and it introduces you to the next generation.
                                </CardContent>
                            </Card>
                            <Card className="border bg-white dark:bg-gray-950">
                                <CardHeader>
                                    <CardTitle>Your ethics duties still apply.</CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                                    If client documents are kept in the cloud, your bar&apos;s guidance on technology (for example, ABA Model Rule 1.6(c) and Formal Opinions 477R and 498) expects reasonable security and confidentiality from your vendor. Clients are also entitled to their file (Rule 1.16(d), Formal Op. 471). Pick a vendor who can say plainly how data is encrypted and how a client gets everything back.
                                </CardContent>
                            </Card>
                        </div>
                        <p className="mt-8 text-center text-sm text-muted-foreground">Not legal advice; your state&apos;s rules govern.</p>
                    </div>
                </section>

                <section className="border-t">
                    <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl font-bold tracking-tight">Your firm&apos;s brand. Your clients&apos; vaults. We stay in the background.</h2>
                        </div>
                        <ol className="mx-auto mt-16 grid max-w-4xl gap-6 sm:grid-cols-2">
                            {FIRM_STEPS.map((step, index) => (
                                <li key={step.id}>
                                    <Card className="h-full border bg-white dark:bg-gray-950">
                                        <CardHeader className="gap-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Step {index + 1}</span>
                                                <StatusBadge status={step.status} />
                                            </div>
                                            <CardTitle>{step.title}</CardTitle>
                                        </CardHeader>
                                        <CardContent className="text-sm leading-relaxed text-muted-foreground">
                                            {step.id === 'client-invites'
                                                ? step.body.replace('your vault seats', `your ${FIRM_PILOT_PRICE.seatLimit} vault seats`)
                                                : step.body}
                                        </CardContent>
                                    </Card>
                                </li>
                            ))}
                        </ol>
                        <p className="mx-auto mt-8 max-w-2xl text-center text-sm leading-6 text-muted-foreground">
                            Automated check-ins are still coming soon. We&apos;ll walk you through exactly what is live during your demo.
                        </p>
                    </div>
                </section>

                <section className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl font-bold tracking-tight">Features</h2>
                        </div>
                        <h3 className="mt-16 text-xl font-semibold">Live today</h3>
                        <ul className="mt-6 grid gap-6 md:grid-cols-2">
                            {liveFeatures.map((feature) => (
                                <li key={feature.id}>
                                    <Card className="h-full border bg-white dark:bg-gray-950">
                                        <CardContent className="pt-6">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="text-base font-semibold">{feature.title}</h4>
                                                <StatusBadge status={feature.status} />
                                            </div>
                                            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                                        </CardContent>
                                    </Card>
                                </li>
                            ))}
                        </ul>
                        <aside className="mt-8 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                            <p className="font-medium">Please read</p>
                            <p className="mt-1">{BENEFICIARY_ACCESS_NOTICE}</p>
                        </aside>
                        <h3 className="mt-16 text-xl font-semibold">Coming soon</h3>
                        <ul className="mt-6 grid gap-6 md:grid-cols-2">
                            {upcomingFeatures.map((feature) => (
                                <li key={feature.id}>
                                    <Card className="h-full border bg-white dark:bg-gray-950">
                                        <CardContent className="pt-6">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="text-base font-semibold">{feature.title}</h4>
                                                <StatusBadge status={feature.status} />
                                            </div>
                                            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                                        </CardContent>
                                    </Card>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="security" className="scroll-mt-20 border-t">
                    <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl font-bold tracking-tight">How client data is protected, in plain language</h2>
                        </div>
                        <ul className="mx-auto mt-10 max-w-3xl space-y-4 text-sm leading-6 text-muted-foreground">
                            <li><strong className="text-foreground">Encryption at rest.</strong> Every file is encrypted with server-side AES-256-GCM before storage, and each file gets its own random 256-bit key. That file key is itself encrypted with a server master key. Saved passwords are encrypted with AES-256-GCM using the server key.</li>
                            <li><strong className="text-foreground">Keys stay on the server.</strong> Encryption keys are never sent to the browser, and the database does not return key material in normal reads.</li>
                            <li><strong className="text-foreground">What this means.</strong> Because we manage the keys, NextGen Vault is not a zero-knowledge service. Anyone holding both the server key and the stored data could decrypt it. We chose this design so a vault can be passed on to beneficiaries without depending on a password the client may have forgotten.</li>
                            <li><strong className="text-foreground">Access controls.</strong> Row-level security in the database limits each account to its own data and whatever has been shared with it. Files sit in a private storage bucket under per-account paths.</li>
                            <li><strong className="text-foreground">In transit.</strong> All traffic uses HTTPS with HSTS, plus strict security headers (Content-Security-Policy, frame blocking, no MIME sniffing).</li>
                            <li><strong className="text-foreground">Infrastructure.</strong> Built on Supabase (database, authentication, file storage) and Vercel (hosting). Stripe handles payments and Proton Mail sends email.</li>
                            <li><strong className="text-foreground">Certifications.</strong> There is no SOC 2 yet, and we don&apos;t have a HIPAA attestation yet. We&apos;ll answer your security questionnaire honestly and walk through the architecture on a call.</li>
                            <li><strong className="text-foreground">Report a concern:</strong> <a className="underline" href="mailto:support@nextgen-vault.com?subject=Security">support@nextgen-vault.com</a>, with &quot;Security&quot; in the subject.</li>
                        </ul>
                    </div>
                </section>

                <section id="pricing" className="scroll-mt-20 border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl font-bold tracking-tight">Founding-firm pilot</h2>
                            <p className="mt-4 text-lg font-medium">{FIRM_PILOT_PRICE.label}</p>
                        </div>
                        <div className="mx-auto mt-10 max-w-3xl overflow-x-auto rounded-lg border bg-white dark:bg-gray-950">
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
                                        <TableCell>Encrypted storage, password vault, beneficiaries, release controls, activity log, file inventory export, full export, firm branding, client invitations, and the seat dashboard</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-medium">Added during the pilot</TableCell>
                                        <TableCell>Automated check-ins are marked Coming soon until they ship.</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="font-medium">Who it&apos;s for</TableCell>
                                        <TableCell>Estate-planning and elder-law firms with 1–10 attorneys</TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                        </div>
                        <div className="mt-10 text-center">
                            <Button size="lg" asChild>
                                <a href={demo.href}>
                                    {demo.label}
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                </a>
                            </Button>
                        </div>
                        <p className="mt-4 text-center text-sm text-muted-foreground">Pilot terms are set out in writing before you start. Billing for this pilot is a manual invoice.</p>
                    </div>
                </section>

                <section className="border-t">
                    <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                        <div className="mx-auto max-w-2xl text-center">
                            <h2 className="text-3xl font-bold tracking-tight">FAQ</h2>
                        </div>
                        <div className="mx-auto mt-10 max-w-3xl divide-y rounded-lg border bg-white dark:bg-gray-950">
                            {faqs.map((item) => (
                                <details key={item.question} className="group px-4 py-3">
                                    <summary className="cursor-pointer text-base font-medium">{item.question}</summary>
                                    <p className="pb-2 pt-2 text-sm leading-6 text-muted-foreground">{item.answer}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="border-t bg-gray-50 dark:bg-gray-900">
                    <div className="mx-auto max-w-6xl px-6 py-24 text-center md:py-32">
                        <h2 className="text-3xl font-bold tracking-tight">See it with your firm&apos;s clients in mind.</h2>
                        <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
                            In 20 minutes we&apos;ll show you the client vault, explain exactly how encryption and beneficiary access work today, and set out what founding firms get during the pilot.
                        </p>
                        <div className="mt-10">
                            <Button size="lg" asChild>
                                <a href={demo.href}>
                                    {demo.label}
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                </a>
                            </Button>
                        </div>
                        <p className="mt-4 text-sm text-muted-foreground">
                            Or email <a className="underline" href="mailto:support@nextgen-vault.com">support@nextgen-vault.com</a>
                        </p>
                    </div>
                </section>
            </main>

            <PublicFooter productName={PRODUCT_NAME} line="NextGen Vault." />
            <p className="bg-gray-50 px-6 pb-12 text-center text-sm text-muted-foreground dark:bg-gray-900">
                Poietes LLC · 30 N Gould St, Sheridan, WY 82801 · <a className="underline" href="tel:+14803820210">480-382-0210</a> · <a className="underline" href="https://poietes.org/">poietes.org</a>
            </p>
        </div>
    )
}
