import Link from 'next/link'
import { requireFirmMember } from '@/lib/firms/membership'

export const dynamic = 'force-dynamic'

export default async function FirmHomePage() {
    const { firm, role } = await requireFirmMember()

    return (
        <main className="mx-auto max-w-3xl px-4 py-10">
            <p className="text-sm text-muted-foreground">Firm</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">{firm.name}</h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
                You are signed in as a firm {role}. This screen does not show client documents, file names, passwords, or beneficiaries. Removing your firm membership closes this screen on the next request.
            </p>
            <p className="mt-4 text-sm leading-6">
                Client invitations are not on this screen yet.
            </p>
            <p className="mt-6 text-sm">
                <Link href="/dashboard" className="underline">Your own vault</Link>
            </p>
        </main>
    )
}
