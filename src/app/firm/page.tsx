import { requireFirmMember } from '@/lib/firms/membership'
import { FirmDashboard, type FirmAuditRow, type FirmClientRow } from './dashboard'

export const dynamic = 'force-dynamic'

export default async function FirmHomePage() {
    const { supabase, firm, role } = await requireFirmMember()
    const { data: clients } = await supabase
        .from('firm_clients')
        .select('id, name, email, status, invited_at, accepted_at')
        .eq('firm_id', firm.id)
        .order('invited_at', { ascending: false })

    const rows: FirmClientRow[] = []
    for (const client of clients || []) {
        const { data: uploaded } = await supabase.rpc('firm_client_has_uploaded', { p_client_id: client.id })
        rows.push({
            id: String(client.id),
            name: client.name ? String(client.name) : '—',
            email: String(client.email),
            status: String(client.status),
            invitedAt: client.invited_at ? String(client.invited_at) : null,
            acceptedAt: client.accepted_at ? String(client.accepted_at) : null,
            hasUploaded: uploaded === true,
        })
    }

    const seatsUsed = rows.filter((row) => row.status === 'invited' || row.status === 'active').length
    let audit: FirmAuditRow[] = []
    if (role === 'owner') {
        const { data } = await supabase
            .from('firm_audit_log')
            .select('id, action, target_email, created_at')
            .eq('firm_id', firm.id)
            .order('created_at', { ascending: false })
            .limit(50)
        audit = (data || []).map((row) => ({
            id: String(row.id),
            action: String(row.action),
            targetEmail: row.target_email ? String(row.target_email) : null,
            createdAt: String(row.created_at),
        }))
    }

    return (
        <FirmDashboard
            firmName={firm.name}
            role={role}
            seatLimit={firm.seat_limit}
            seatsUsed={seatsUsed}
            clients={rows}
            audit={audit}
        />
    )
}
