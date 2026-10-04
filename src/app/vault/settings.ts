'use server'

import { z } from 'zod'
import { logActivity } from '@/lib/vault/activity-log'
import { requireUser } from '@/lib/vault/session'
import type { LegacySettings, UpdateLegacySettingsInput } from '@/types/legacy'

const settingsSchema = z.object({
    activation_delay_days: z.number().int().min(1).max(365).optional(),
    email_frequency_days: z.number().int().min(1).max(30).optional(),
    transfer_to_beneficiary_id: z.string().uuid().nullable().optional(),
})

export async function getLegacySettings(): Promise<LegacySettings | null> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('legacy_settings')
        .select('user_id, activation_delay_days, email_frequency_days, status, transfer_to_beneficiary_id, last_active_at, created_at, updated_at')
        .eq('user_id', user.id)
        .maybeSingle()

    if (error) {
        throw new Error('Failed to fetch legacy settings')
    }
    return data as LegacySettings | null
}

export async function updateLegacySettings(input: UpdateLegacySettingsInput): Promise<LegacySettings> {
    const parsed = settingsSchema.safeParse(input)
    if (!parsed.success) {
        throw new Error('Invalid legacy settings')
    }

    const { supabase, user } = await requireUser()
    if (parsed.data.transfer_to_beneficiary_id) {
        const { data: beneficiary, error: beneficiaryError } = await supabase
            .from('beneficiaries')
            .select('id')
            .eq('id', parsed.data.transfer_to_beneficiary_id)
            .eq('user_id', user.id)
            .maybeSingle()
        if (beneficiaryError || !beneficiary) {
            throw new Error('Selected beneficiary was not found')
        }
    }

    const { data, error } = await supabase
        .from('legacy_settings')
        .upsert({
            user_id: user.id,
            ...parsed.data,
            updated_at: new Date().toISOString(),
        })
        .select('user_id, activation_delay_days, email_frequency_days, status, transfer_to_beneficiary_id, last_active_at, created_at, updated_at')
        .single()

    if (error || !data) {
        throw new Error('Failed to update legacy settings')
    }

    await logActivity(supabase, user.id, 'update', 'legacy_settings', user.id, {
        activation_delay_days: parsed.data.activation_delay_days,
        email_frequency_days: parsed.data.email_frequency_days,
    })

    return data as LegacySettings
}
