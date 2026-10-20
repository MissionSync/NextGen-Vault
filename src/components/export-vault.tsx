'use client'

import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export function ExportVaultButton() {
    const [includePasswords, setIncludePasswords] = useState(false)
    const [pending, setPending] = useState(false)

    const download = async () => {
        setPending(true)
        try {
            const response = await fetch('/api/export', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ includePasswords }),
            })
            if (!response.ok) {
                const payload = await response.json().catch(() => null)
                toast.error(payload?.error || 'The vault could not be exported')
                return
            }
            const blob = await response.blob()
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = 'vault-export.zip'
            link.click()
            URL.revokeObjectURL(url)
        } catch {
            toast.error('The vault could not be exported')
        } finally {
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
            <p className="text-sm text-amber-800 dark:text-amber-300">
                Leave this off unless you want passwords.csv in the archive. That file stores passwords as plain text. The download covers at most 200 MB of file contents.
            </p>
            <Button type="button" onClick={download} disabled={pending}>
                {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                Download everything
            </Button>
        </div>
    )
}
