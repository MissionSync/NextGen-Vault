'use server'

import { z } from 'zod'
import { logActivity } from '@/lib/vault/activity-log'
import { requireUser } from '@/lib/vault/session'
import type { Beneficiary, CreateBeneficiaryInput } from '@/types'

const beneficiarySchema = z.object({
    name: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(320),
    relation: z.string().trim().max(100).optional().or(z.literal('')),
})

const BENEFICIARY_COLUMNS = 'id, user_id, name, email, relation, status, invited_at, accepted_at, created_at, updated_at'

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
    return (data || []) as Beneficiary[]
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

    return data as Beneficiary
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
        await logActivity(supabase, user.id, 'remove', 'beneficiary', id, { name: beneficiary.name })
    }
}
