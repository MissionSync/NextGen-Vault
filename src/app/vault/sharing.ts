'use server'

import { z } from 'zod'
import { logActivity } from '@/lib/vault/activity-log'
import { isBeneficiaryAccessMode } from '@/lib/vault/beneficiary-access'
import { isUuid } from '@/lib/vault/policy'
import { requireUser } from '@/lib/vault/session'
import type { Beneficiary, CreateBeneficiaryInput } from '@/types'

const beneficiarySchema = z.object({
    name: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(320),
    relation: z.string().trim().max(100).optional().or(z.literal('')),
    accessMode: z.enum(['immediate', 'on_release']).optional(),
})

const BENEFICIARY_COLUMNS = 'id, user_id, name, email, relation, status, access_mode, released_at, invited_at, accepted_at, created_at, updated_at'

function toBeneficiary(row: Record<string, unknown>, grantedIds: Set<string>): Beneficiary {
    const id = String(row.id)
    const mode = isBeneficiaryAccessMode(row.access_mode) ? row.access_mode : 'on_release'
    return {
        id,
        user_id: String(row.user_id),
        name: String(row.name),
        email: String(row.email),
        relation: row.relation == null ? null : String(row.relation),
        status: row.status === 'active' || row.status === 'inactive' ? row.status : 'pending',
        access_mode: mode,
        released_at: row.released_at == null ? null : String(row.released_at),
        has_access: grantedIds.has(id),
        invited_at: row.invited_at == null ? null : String(row.invited_at),
        accepted_at: row.accepted_at == null ? null : String(row.accepted_at),
        created_at: String(row.created_at),
        updated_at: String(row.updated_at),
    }
}

export async function listBeneficiaries(): Promise<Beneficiary[]> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('beneficiaries')
        .select(BENEFICIARY_COLUMNS)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

    if (error) {
        throw new Error('Failed to fetch beneficiaries')
    }

    const { data: grants, error: grantError } = await supabase
        .from('vault_access_grants')
        .select('beneficiary_id')
        .eq('owner_id', user.id)

    if (grantError) {
        throw new Error('Failed to fetch beneficiaries')
    }

    const grantedIds = new Set((grants || []).map((grant) => String(grant.beneficiary_id)))
    return (data || []).map((row) => toBeneficiary(row, grantedIds))
}

export async function addBeneficiary(input: CreateBeneficiaryInput): Promise<Beneficiary> {
    const parsed = beneficiarySchema.safeParse(input)
    if (!parsed.success) {
        throw new Error(parsed.error.issues.map((issue) => issue.message).join('. '))
    }

    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('beneficiaries')
        .insert({
            user_id: user.id,
            name: parsed.data.name,
            email: parsed.data.email.toLowerCase(),
            relation: parsed.data.relation?.trim() || null,
            status: 'pending',
            access_mode: parsed.data.accessMode ?? 'on_release',
        })
        .select(BENEFICIARY_COLUMNS)
        .single()

    if (error || !data) {
        throw new Error('Failed to add beneficiary')
    }

    await logActivity(supabase, user.id, 'add', 'beneficiary', data.id, {
        name: data.name,
        email: data.email,
    })

    return toBeneficiary(data, new Set())
}

export async function releaseBeneficiaryAccess(id: string): Promise<void> {
    if (!isUuid(id)) {
        throw new Error('Beneficiary not found')
    }
    const { supabase, user } = await requireUser()
    const { data: beneficiary, error: fetchError } = await supabase
        .from('beneficiaries')
        .select('name, email')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle()

    if (fetchError || !beneficiary) {
        throw new Error('Beneficiary not found')
    }

    const { error } = await supabase.rpc('release_beneficiary_access', { p_beneficiary_id: id })
    if (error) {
        throw new Error('Access could not be released')
    }

    await logActivity(supabase, user.id, 'release', 'beneficiary', id, {
        name: beneficiary.name,
        email: beneficiary.email,
    })
}

export async function deleteBeneficiary(id: string): Promise<void> {
    const { supabase, user } = await requireUser()
    const { data: beneficiary } = await supabase
        .from('beneficiaries')
        .select('name')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle()

    const { error } = await supabase
        .from('beneficiaries')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)

    if (error) {
        throw new Error('Failed to delete beneficiary')
    }

    if (beneficiary) {
        await logActivity(supabase, user.id, 'revoke', 'beneficiary', id, { name: beneficiary.name })
    }
}
