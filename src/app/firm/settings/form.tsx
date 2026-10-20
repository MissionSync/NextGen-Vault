'use client'

import { useState } from 'react'
import Link from 'next/link'
import { updateFirmBranding } from '@/app/firm/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function FirmSettingsForm({
    name,
    brandColor,
    supportEmail,
    logoUrl,
}: {
    name: string
    brandColor: string | null
    supportEmail: string | null
    logoUrl: string | null
}) {
    const [error, setError] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)
    const [pending, setPending] = useState(false)

    const onSubmit = async (formData: FormData) => {
        setPending(true)
        setError(null)
        setSaved(false)
        const result = await updateFirmBranding(formData)
        setPending(false)
        if (result.error) {
            setError(result.error)
            return
        }
        setSaved(true)
    }

    return (
        <main className="mx-auto max-w-xl px-4 py-8">
            <p className="text-sm text-muted-foreground">Firm owner</p>
            <h1 className="text-3xl font-bold tracking-tight">Firm branding</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Clients see this name, logo, and color on their vault, on the invitation login, and in invitation emails. A color is saved only as a hex value. Colors without 4.5:1 contrast on white stay off the client screens.
            </p>
            <form action={onSubmit} className="mt-8 space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="firm-name">Firm name</Label>
                    <Input id="firm-name" name="name" required maxLength={200} defaultValue={name} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="brand-color">Brand color</Label>
                    <Input id="brand-color" name="brand_color" placeholder="#112233" maxLength={7} defaultValue={brandColor || ''} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="support-email">Support email</Label>
                    <Input id="support-email" name="support_email" type="email" maxLength={320} defaultValue={supportEmail || ''} />
                    <p className="text-xs text-muted-foreground">Invitation emails reply to this address. It is not shown on the public invite page.</p>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="logo">Logo</Label>
                    {logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logoUrl} alt="" className="h-12 w-auto object-contain" />
                    ) : null}
                    <Input id="logo" name="logo" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" />
                    <p className="text-xs text-muted-foreground">PNG, JPEG, or SVG. 512 KB or smaller.</p>
                </div>
                {error && <p className="text-sm text-red-700">{error}</p>}
                {saved && <p className="text-sm text-green-700">Branding saved.</p>}
                <div className="flex items-center gap-3">
                    <Button type="submit" disabled={pending}>Save branding</Button>
                    <Link href="/firm" className="text-sm underline">Back to clients</Link>
                </div>
            </form>
        </main>
    )
}
