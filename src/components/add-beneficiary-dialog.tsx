'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UserPlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { addBeneficiary } from '@/app/vault/sharing'
import { accessSentence, type BeneficiaryAccessMode } from '@/lib/vault/beneficiary-access'
import { CreateBeneficiaryInput } from '@/types'

interface AddBeneficiaryDialogProps {
    onSuccess?: () => void
    children?: React.ReactNode
}

export function AddBeneficiaryDialog({ onSuccess, children }: AddBeneficiaryDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState<CreateBeneficiaryInput>({
        name: '',
        email: '',
        relation: '',
        accessMode: 'on_release',
    })
    const accessMode: BeneficiaryAccessMode = formData.accessMode === 'immediate' ? 'immediate' : 'on_release'
    const displayName = formData.name.trim() || 'this person'

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            await addBeneficiary(formData)
            setFormData({ name: '', email: '', relation: '', accessMode: 'on_release' })
            setOpen(false)
            toast.success('Beneficiary added successfully')
            onSuccess?.()
        } catch (error) {
            console.error('Failed to add beneficiary:', error)
            toast.error('Failed to add beneficiary. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className={buttonVariants()}>
                {children || 'Add Beneficiary'}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Add Beneficiary</DialogTitle>
                    <DialogDescription>
                        Add a trusted person. New beneficiaries wait until you release access, unless you choose immediate access.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                            id="name"
                            required
                            placeholder="John Doe"
                            value={formData.name}
                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                            disabled={loading}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="email">Email Address</Label>
                        <Input
                            id="email"
                            type="email"
                            required
                            placeholder="john@example.com"
                            value={formData.email}
                            onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                            disabled={loading}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="relation">Relationship (Optional)</Label>
                        <Input
                            id="relation"
                            placeholder="Spouse, Child, Lawyer, etc."
                            value={formData.relation || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, relation: e.target.value }))}
                            disabled={loading}
                        />
                    </div>

                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">When can they open files?</legend>
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="radio"
                                name="accessMode"
                                value="on_release"
                                checked={accessMode === 'on_release'}
                                onChange={() => setFormData((prev) => ({ ...prev, accessMode: 'on_release' }))}
                                disabled={loading}
                            />
                            <span>After I release access (default)</span>
                        </label>
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="radio"
                                name="accessMode"
                                value="immediate"
                                checked={accessMode === 'immediate'}
                                onChange={() => setFormData((prev) => ({ ...prev, accessMode: 'immediate' }))}
                                disabled={loading}
                            />
                            <span>As soon as they accept</span>
                        </label>
                        <p className="text-sm text-muted-foreground">{accessSentence(accessMode, displayName)}</p>
                    </fieldset>

                    <div className="flex justify-end gap-2 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Adding...
                                </>
                            ) : (
                                <>
                                    <UserPlus className="mr-2 h-4 w-4" />
                                    Add Beneficiary
                                </>
                            )}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    )
}
