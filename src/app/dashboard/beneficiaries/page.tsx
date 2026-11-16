'use client'

import { useState, useEffect } from 'react'
import { listBeneficiaries, deleteBeneficiary, releaseBeneficiaryAccess } from '@/app/vault/sharing'
import { accessSentence } from '@/lib/vault/beneficiary-access'
import { Beneficiary } from '@/types'
import { AddBeneficiaryDialog } from '@/components/add-beneficiary-dialog'
import { InviteBeneficiaryDialog } from '@/components/invite-beneficiary-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
    Users,
    UserPlus,
    MoreVertical,
    Loader2,
    Trash2,
    Mail,
} from 'lucide-react'
import { toast } from 'sonner'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export default function BeneficiariesPage() {
    const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
    const [loading, setLoading] = useState(true)
    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        const loadBeneficiaries = async () => {
            try {
                setLoading(true)
                const data = await listBeneficiaries()
                setBeneficiaries(data)
            } catch (error) {
                console.error('Failed to load beneficiaries:', error)
            } finally {
                setLoading(false)
            }
        }
        void loadBeneficiaries()
    }, [refreshKey])

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to remove this beneficiary? They will lose access to all shared files.')) return

        try {
            await deleteBeneficiary(id)
            setRefreshKey(prev => prev + 1)
            toast.success('Beneficiary removed')
        } catch (error) {
            console.error('Delete failed:', error)
            toast.error('Failed to delete beneficiary')
        }
    }

    const handleRelease = async (id: string) => {
        try {
            await releaseBeneficiaryAccess(id)
            setRefreshKey((prev) => prev + 1)
            toast.success('Access released. They can view and download files on their next visit.')
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Access could not be released')
        }
    }

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
            case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
            case 'inactive': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
            default: return 'bg-gray-100 text-gray-800'
        }
    }

    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Beneficiaries</h1>
                    <p className="text-muted-foreground">Manage trusted contacts who can access your vault.</p>
                </div>
                <AddBeneficiaryDialog onSuccess={() => setRefreshKey(prev => prev + 1)}>
                    <UserPlus className="mr-2 h-4 w-4" /> Add Beneficiary
                </AddBeneficiaryDialog>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                <p className="font-medium">How beneficiary access works</p>
                <p className="mt-1">
                    Once a beneficiary accepts an immediate-access invitation, they can view and download all files in this vault. Access does not wait for a death or incapacity. The default is to wait until you release access. Removing a beneficiary deletes their access, and it stops on their next request.
                </p>
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex-1 flex items-center justify-center min-h-[300px]">
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        <p className="text-muted-foreground">Loading beneficiaries...</p>
                    </div>
                </div>
            ) : beneficiaries.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] border-2 border-dashed rounded-lg p-8 text-center">
                    <div className="bg-muted/50 p-4 rounded-full mb-4">
                        <Users className="h-10 w-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold">No beneficiaries yet</h3>
                    <p className="text-muted-foreground max-w-sm mt-2 mb-6">
                        Add a person, then send an invitation. They cannot view files until you release access, unless you choose immediate access and confirm it before the invite is sent.
                    </p>
                    <AddBeneficiaryDialog onSuccess={() => setRefreshKey(prev => prev + 1)}>
                        Add Beneficiary
                    </AddBeneficiaryDialog>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {beneficiaries.map((beneficiary) => (
                        <Card key={beneficiary.id} className="hover:shadow-md transition-shadow">
                            <CardContent className="p-6">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-lg">
                                            {beneficiary.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <h3 className="font-medium">{beneficiary.name}</h3>
                                            <p className="text-sm text-muted-foreground capitalize">
                                                {beneficiary.relation || 'Beneficiary'}
                                            </p>
                                        </div>
                                    </div>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'h-8 w-8 -mt-1 -mr-2' })}>
                                            <MoreVertical className="h-4 w-4" />
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => handleDelete(beneficiary.id)}>
                                                <Trash2 className="mr-2 h-4 w-4" />
                                                Remove
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center text-sm text-muted-foreground">
                                        <Mail className="h-4 w-4 mr-2" />
                                        {beneficiary.email}
                                    </div>
                                    <div className="flex items-center justify-between pt-2">
                                        <div className="flex flex-col gap-1">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(beneficiary.status)} capitalize w-fit`}>
                                                {beneficiary.status}
                                            </span>
                                            {beneficiary.invited_at && (
                                                <span className="text-xs text-muted-foreground">
                                                    Invited {new Date(beneficiary.invited_at).toLocaleDateString()}
                                                </span>
                                            )}
                                            <span className="text-xs text-muted-foreground">
                                                {accessSentence(beneficiary.access_mode, beneficiary.name)}
                                            </span>
                                        </div>

                                        {beneficiary.status === 'pending' ? (
                                            <InviteBeneficiaryDialog
                                                beneficiaryId={beneficiary.id}
                                                name={beneficiary.name}
                                                initialMode={beneficiary.access_mode}
                                                resend={Boolean(beneficiary.invited_at)}
                                                onSent={() => setRefreshKey((prev) => prev + 1)}
                                            />
                                        ) : beneficiary.status === 'active' && !beneficiary.has_access ? (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleRelease(beneficiary.id)}
                                                className="h-7 text-xs"
                                            >
                                                Release access now
                                            </Button>
                                        ) : (
                                            <span className="text-xs text-muted-foreground">
                                                {beneficiary.has_access ? 'Can view and download files' : `Added ${new Date(beneficiary.created_at).toLocaleDateString()}`}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    )
}
