import Link from 'next/link'

export const metadata = {
    title: 'Invitation not valid',
}

export default function FirmInviteInvalidPage() {
    return (
        <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-4 text-center">
            <h1 className="text-2xl font-bold">Invitation not valid</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">This invitation is not valid.</p>
            <Link href="/login" className="mt-6 text-sm underline">Return to login</Link>
        </main>
    )
}
