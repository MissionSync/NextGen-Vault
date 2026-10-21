import Link from 'next/link'
import type { ReactNode } from 'react'

export function LegalDocument({
    title,
    children,
}: {
    title: string
    children: ReactNode
}) {
    return (
        <main className="mx-auto max-w-3xl px-6 py-16 text-sm leading-relaxed text-gray-800 dark:text-gray-200">
            <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
                Template for legal review. This draft has not been reviewed by a lawyer and is not legal advice.
            </p>
            <h1 className="mt-8 text-3xl font-bold tracking-tight text-gray-950 dark:text-white">{title}</h1>
            <p className="mt-2 text-muted-foreground">Draft dated October 19, 2026. Owner: Poietes LLC.</p>
            <div className="mt-8 space-y-8">{children}</div>
            <nav className="mt-12 flex flex-wrap gap-4 text-sm">
                <Link href="/" className="underline">Home</Link>
                <Link href="/privacy" className="underline">Privacy</Link>
                <Link href="/terms" className="underline">Terms</Link>
                <Link href="/security" className="underline">Security</Link>
            </nav>
        </main>
    )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-2">
            <h2 className="text-xl font-semibold text-gray-950 dark:text-white">{title}</h2>
            {children}
        </section>
    )
}
