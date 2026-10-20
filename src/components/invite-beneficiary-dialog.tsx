'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { accessSentence, type BeneficiaryAccessMode } from '@/lib/vault/beneficiary-access'
import { Label } from '@/components/ui/label'
import { Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'

interface InviteBeneficiaryDialogProps {
    beneficiaryId: string
    name: string
    initialMode: BeneficiaryAccessMode
    resend: boolean
    onSent?: () => void
}

export function InviteBeneficiaryDialog({
    beneficiaryId,
    name,
    initialMode,
    resend,
    onSent,
}: InviteBeneficiaryDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [accessMode, setAccessMode] = useState<BeneficiaryAccessMode>(initialMode)
    const [acknowledged, setAcknowledged] = useState(false)
    const sentence = accessSentence(accessMode, name)

    const handleOpenChange = (next: boolean) => {
        setOpen(next)
        if (next) {
            setAccessMode(initialMode)
            setAcknowledged(false)
        }
    }

    const handleSend = async () => {
        if (!acknowledged) {
            toast.error('Confirm how this person gets access before sending the invitation')
            return
        }
        setLoading(true)
        try {
            const res = await fetch('/api/beneficiaries/invite', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    beneficiaryId,
                    accessMode,
                    acknowledgedAccess: true,
                }),
            })
            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Failed to send invite')
            }
            if (data.emailSent) {
                toast.success('Invitation email sent successfully!')
            } else {
                toast.success('Invitation created! (Email skipped in dev mode)')
                if (data.inviteLink) {
                    window.prompt('Development Mode: Copy this invite link to simulate the email:', data.inviteLink)
                }
            }
            setOpen(false)
            onSent?.()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Failed to send invitation')
        } finally {
            setLoading(false)
        }
    }

    return (
        <>
            <Button variant="outline" size="sm" onClick={() => handleOpenChange(true)} className="h-7 text-xs">
                <Send className="h-3 w-3 mr-1.5" />
                {resend ? 'Resend' : 'Invite'}
            </Button>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle>{resend ? 'Resend invitation' : 'Send invitation'}</DialogTitle>
                        <DialogDescription>
                            {name} will get a single-use link that expires after 7 days and works only for their email address.
                        </DialogDescription>
                    </DialogHeader>
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">When can they open files?</legend>
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="radio"
                                name={`access-${beneficiaryId}`}
                                checked={accessMode === 'on_release'}
                                onChange={() => {
                                    setAccessMode('on_release')
                                    setAcknowledged(false)
                                }}
                                disabled={loading}
                            />
                            <span>After I release access</span>
                        </label>
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="radio"
                                name={`access-${beneficiaryId}`}
                                checked={accessMode === 'immediate'}
                                onChange={() => {
                                    setAccessMode('immediate')
                                    setAcknowledged(false)
                                }}
                                disabled={loading}
                            />
                            <span>As soon as they accept</span>
                        </label>
                    </fieldset>
                    <div className="flex items-start gap-3 rounded-md border p-3">
                        <Checkbox
                            id={`ack-${beneficiaryId}`}
                            checked={acknowledged}
                            onCheckedChange={(value) => setAcknowledged(value === true)}
                            disabled={loading}
                        />
                        <Label htmlFor={`ack-${beneficiaryId}`} className="text-sm font-normal leading-5">
                            {sentence}
                        </Label>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="button" onClick={handleSend} disabled={loading || !acknowledged}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                            Send invitation
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    )
}
