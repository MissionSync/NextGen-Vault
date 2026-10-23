import { existsSync } from 'node:fs'
import { join } from 'node:path'
import Link from 'next/link'
import { FolderLock } from 'lucide-react'
import { PRODUCT_NAME } from '@/lib/product'

const securityPageExists = existsSync(join(process.cwd(), 'src/app/security/page.tsx'))

export function PublicFooter({
    productName = PRODUCT_NAME,
    line = 'Your legacy, secured.',
}: {
    productName?: string
    line?: string
}) {
    return (
        <footer className="border-t bg-gray-50 dark:bg-gray-900">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                        <FolderLock className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="text-sm font-semibold">{productName}</span>
                </div>
                <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                    <Link href="/privacy" className="hover:underline">Privacy</Link>
                    <Link href="/terms" className="hover:underline">Terms</Link>
                    {securityPageExists ? <Link href="/security" className="hover:underline">Security</Link> : null}
                    <Link href="/for-firms" className="hover:underline">For firms</Link>
                </nav>
                <p className="text-center text-sm text-muted-foreground">
                    &copy; {new Date().getFullYear()} Poietes LLC. {line}
                </p>
            </div>
        </footer>
    )
}
