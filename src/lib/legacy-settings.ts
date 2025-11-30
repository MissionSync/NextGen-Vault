import { createClient } from './supabase/client'
import { LegacySettings, UpdateLegacySettingsInput } from '@/types/legacy'
import { logActivity } from './activity'

export async function getLegacySettings(): Promise<LegacySettings | null> {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('User not authenticated')

    const { data, error } = await supabase
        .from('legacy_settings')
        .select('*')
        .eq('user_id', user.id)
        .single()

    if (error && error.code !== 'PGRST116') { // PGRST116 is "no rows returned"
        throw new Error(`Failed to fetch legacy settings: ${error.message}`)
    }

    return data as LegacySettings | null
}

export async function updateLegacySettings(input: UpdateLegacySettingsInput): Promise<LegacySettings> {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('User not authenticated')

    const { data, error } = await supabase
        .from('legacy_settings')
        .upsert({
            user_id: user.id,
            ...input,
            updated_at: new Date().toISOString()
        })
        .select()
        .single()

    if (error) {
        throw new Error(`Failed to update legacy settings: ${error.message}`)
    }

    await logActivity('update', 'legacy_settings', user.id, {
        activation_delay_days: input.activation_delay_days,
        email_frequency_days: input.email_frequency_days
    })

    return data as LegacySettings
}
