'use client'

import { useState } from 'react'
import Link from 'next/link'
import { inviteFirmClient, revokeFirmInvite } from '@/app/firm/actions'
import { logout } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export interface FirmClientRow {
    id: string
    name: string
    email: string
    status: string
    invitedAt: string | null
    acceptedAt: string | null
    hasUploaded: boolean
}

export interface FirmAuditRow {
    id: string
    action: string
    targetEmail: string | null
    createdAt: string
}

function formatDate(value: string | null): string {
    if (!value) return '—'
    return new Date(value).toLocaleDateString()
}

export function FirmDashboard({
    firmName,
    role,
    seatLimit,
    seatsUsed,
    clients,
    audit,
}: {
    firmName: string
    role: string
    seatLimit: number
    seatsUsed: number
    clients: FirmClientRow[]
    audit: FirmAuditRow[]
}) {
    const [error, setError] = useState<string | null>(null)
    const [pending, setPending] = useState(false)

    const onInvite = async (formData: FormData) => {
        setPending(true)
        setError(null)
        const result = await inviteFirmClient(formData)
        setPending(false)
        if (result.error) setError(result.error)
    }

    const onRevoke = async (id: string) => {
        setError(null)
        const result = await revokeFirmInvite(id)
        if (result.error) setError(result.error)
    }

    return (
        <main className="mx-auto max-w-5xl px-4 py-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">Firm {role}</p>
                    <h1 className="text-3xl font-bold tracking-tight">{firmName}</h1>
                    <p className="mt-2 text-sm text-muted-foreground">{seatsUsed} of {seatLimit} seats used</p>
                </div>
                <div className="flex items-center gap-2">
                    {role === 'owner' && (
                        <Button variant="outline" asChild>
                            <Link href="/firm/settings">Branding</Link>
                        </Button>
                    )}
                    <form action={logout}>
                        <Button type="submit" variant="outline">Log out</Button>
                    </form>
                </div>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
                You are signed in as a firm {role}. This dashboard shows invitation status and whether a client has uploaded at least one file. It does not show client documents, file names, passwords, or beneficiaries. Removing your firm membership closes this screen on the next request.
            </p>

            <form action={onInvite} className="mt-8 grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div className="space-y-2">
                    <Label htmlFor="client-name">Client name</Label>
                    <Input id="client-name" name="name" required maxLength={200} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="client-email">Email</Label>
                    <Input id="client-email" name="email" type="email" required maxLength={320} />
                </div>
                <Button type="submit" disabled={pending}>Invite client</Button>
            </form>
            {error && <p className="mt-3 text-sm text-red-700">{error}</p>}

            <div className="mt-8 overflow-x-auto rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Client name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Invited</TableHead>
                            <TableHead>Accepted</TableHead>
                            <TableHead>Uploaded a file</TableHead>
                            <TableHead> </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {clients.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7}>No clients yet.</TableCell>
                            </TableRow>
                        ) : clients.map((client) => (
                            <TableRow key={client.id}>
                                <TableCell>{client.name}</TableCell>
                                <TableCell>{client.email}</TableCell>
                                <TableCell className="capitalize">{client.status}</TableCell>
                                <TableCell>{formatDate(client.invitedAt)}</TableCell>
                                <TableCell>{formatDate(client.acceptedAt)}</TableCell>
                                <TableCell>{client.hasUploaded ? 'Yes' : 'No'}</TableCell>
                                <TableCell>
                                    {client.status === 'invited' ? (
                                        <Button type="button" variant="outline" size="sm" onClick={() => onRevoke(client.id)}>
                                            Revoke
                                        </Button>
                                    ) : null}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            {role === 'owner' && (
                <section className="mt-10">
                    <h2 className="text-xl font-semibold">Audit log</h2>
                    <ul className="mt-3 space-y-2 text-sm">
                        {audit.length === 0 ? <li>No firm actions yet.</li> : audit.map((row) => (
                            <li key={row.id}>
                                {formatDate(row.createdAt)} · {row.action} · {row.targetEmail || '—'}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <p className="mt-8 text-sm">
                <Link href="/dashboard" className="underline">Your own vault</Link>
            </p>
        </main>
    )
}
