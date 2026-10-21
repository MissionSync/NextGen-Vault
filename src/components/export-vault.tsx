'use client'

import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { EXPORT_SIGNED_URL_SECONDS, exportLimitLabel } from '@/lib/vault/export-delivery'

export function ExportVaultButton() {
    const [includePasswords, setIncludePasswords] = useState(false)
    const [password, setPassword] = useState('')
    const [pending, setPending] = useState(false)

    const download = async () => {
        if (includePasswords && password.length === 0) {
            toast.error('Confirm your password to include saved passwords.')
            return
        }
        setPending(true)
        try {
            const response = await fetch('/api/export', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(includePasswords ? { includePasswords, password } : { includePasswords }),
            })
            const payload = await response.json().catch(() => null)
            if (!response.ok || typeof payload?.url !== 'string') {
                toast.error(payload?.error || 'The vault could not be exported')
                return
            }
            let downloadedBytes = false
            try {
                const downloaded = await fetch(payload.url)
                if (!downloaded.ok) throw new Error('download failed')
                const blob = await downloaded.blob()
                const objectUrl = URL.createObjectURL(blob)
                const link = document.createElement('a')
                link.href = objectUrl
                link.download = 'vault-export.zip'
                link.click()
                URL.revokeObjectURL(objectUrl)
                downloadedBytes = true
            } catch {
                const link = document.createElement('a')
                link.href = payload.url
                link.rel = 'noopener'
                link.click()
            }
            if (downloadedBytes && typeof payload.path === 'string') {
                await fetch('/api/export', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ path: payload.path }),
                })
            }
        } catch {
            toast.error('The vault could not be exported')
        } finally {
            setPassword('')
            setPending(false)
        }
    }

    return (
        <div className="space-y-3">
            <label className="flex items-start gap-2 text-sm">
                <input
                    type="checkbox"
                    className="mt-1"
                    checked={includePasswords}
                    onChange={(event) => setIncludePasswords(event.target.checked)}
                />
                <span>Include saved passwords (plain text)</span>
            </label>
            {includePasswords ? (
                <label className="block space-y-1 text-sm">
                    <span>Current password</span>
                    <input
                        type="password"
                        name="current-password"
                        autoComplete="current-password"
                        className="border-input flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </label>
            ) : null}
            <p className="text-sm text-amber-800 dark:text-amber-300">
                Leave this off unless you want passwords.csv in the archive. That file stores passwords as plain text, and it is included only after you enter your current password. The download link expires in {EXPORT_SIGNED_URL_SECONDS / 60} minutes and covers at most {exportLimitLabel()} of file contents.
            </p>
            <Button type="button" onClick={download} disabled={pending}>
                {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                Download everything
            </Button>
        </div>
    )
}
