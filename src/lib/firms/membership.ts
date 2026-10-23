import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/vault/session'

export interface FirmRecord {
    id: string
    name: string
    slug: string
    seat_limit: number
    status: string
    logo_path: string | null
    brand_color: string | null
    support_email: string | null
}

export async function requireFirmMember() {
    const { supabase, user } = await requireUser()
    const { data: membership, error } = await supabase
        .from('firm_members')
        .select('firm_id, role')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()

    if (error || !membership) {
        redirect('/dashboard')
    }

    const { data: firm, error: firmError } = await supabase
        .from('firms')
        .select('id, name, slug, seat_limit, status, logo_path, brand_color, support_email')
        .eq('id', membership.firm_id)
        .maybeSingle()

    if (firmError || !firm) {
        redirect('/dashboard')
    }

    return {
        supabase,
        user,
        role: String(membership.role),
        firm: firm as FirmRecord,
    }
}
