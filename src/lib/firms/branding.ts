import type { SupabaseClient } from '@supabase/supabase-js'
import { firmLogoUrl, readableBrandColor } from '@/lib/firms/brand-style'
import { PRODUCT_NAME } from '@/lib/product'
import { requireUser } from '@/lib/vault/session'

export interface ClientBrand {
    name: string
    logoUrl: string | null
    color: string | null
}

export interface InviteBrand {
    name: string
    logoUrl: string | null
    color: string | null
}

export async function getClientBrand(): Promise<ClientBrand | null> {
    try {
        const { supabase, user } = await requireUser()
        return await brandForUser(supabase, user.id)
    } catch {
        return null
    }
}

export async function brandForUser(supabase: SupabaseClient, userId: string): Promise<ClientBrand | null> {
    const { data: link, error } = await supabase
        .from('firm_clients')
        .select('firm_id')
        .eq('client_user_id', userId)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle()
    if (error || !link?.firm_id) return null
    const { data: firm } = await supabase
        .from('firms')
        .select('name, logo_path, brand_color')
        .eq('id', link.firm_id)
        .maybeSingle()
    if (!firm?.name) return null
    return {
        name: String(firm.name),
        logoUrl: firmLogoUrl(firm.logo_path ? String(firm.logo_path) : null),
        color: readableBrandColor(firm.brand_color ? String(firm.brand_color) : null),
    }
}

export async function emailBrandForOwner(supabase: SupabaseClient, ownerId: string): Promise<{ name: string; replyTo: string | null }> {
    const { data: link, error } = await supabase
        .from('firm_clients')
        .select('firm_id')
        .eq('client_user_id', ownerId)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle()
    if (error || !link?.firm_id) return { name: PRODUCT_NAME, replyTo: null }
    const { data: firm } = await supabase
        .from('firms')
        .select('name, support_email')
        .eq('id', link.firm_id)
        .maybeSingle()
    if (!firm?.name) return { name: PRODUCT_NAME, replyTo: null }
    const replyTo = typeof firm.support_email === 'string' && firm.support_email.includes('@')
        ? firm.support_email
        : null
    return { name: String(firm.name), replyTo }
}

export async function resolveInviteBrand(supabase: SupabaseClient, token: string): Promise<InviteBrand | null> {
    const { data, error } = await supabase.rpc('firm_invite_branding', { p_token: token })
    const row = Array.isArray(data) ? data[0] : data
    if (error || !row?.firm_name) return null
    return {
        name: String(row.firm_name),
        logoUrl: firmLogoUrl(row.logo_path ? String(row.logo_path) : null),
        color: readableBrandColor(row.brand_color ? String(row.brand_color) : null),
    }
}
