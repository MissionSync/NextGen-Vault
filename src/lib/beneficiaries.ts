import { createClient } from './supabase/client'
import { Beneficiary, CreateBeneficiaryInput } from '@/types'
import { logActivity } from './activity'

export async function listBeneficiaries(): Promise<Beneficiary[]> {
    const supabase = createClient()
    const { data, error } = await supabase
        .from('beneficiaries')
        .select('*')
        .order('created_at', { ascending: false })

    if (error) {
        throw new Error(`Failed to fetch beneficiaries: ${error.message}`)
    }

    return data as Beneficiary[]
}

export async function listInviters(): Promise<{ id: string, name: string, email: string }[]> {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    // We need to join with auth.users to get names, but auth.users is not directly accessible usually.
    // However, the beneficiaries table has the inviter's user_id.
    // We might need a public profile table or similar.
    // For now, we'll just return the user_id and maybe email if we can get it.
    // Wait, beneficiaries table has `user_id` (the inviter).
    // We can't easily get the inviter's email unless we have a profiles table.
    // Let's assume we can at least get the ID.

    // Actually, we can't query auth.users.
    // We'll just return the ID for now, or maybe we need to store inviter name in beneficiaries? No that's redundant.
    // Let's just return the ID. The UI might be ugly ("Upload to User ID...").
    // Better: The `beneficiaries` table tracks ME as a beneficiary.
    // It has `user_id` (inviter), `name` (MY name as they call me), `email` (MY email).
    // It DOES NOT have the inviter's name.

    // Workaround: We will just show "Vault Owner (ID: ...)" or we need a profile system.
    // Let's stick to just returning the list for now.

    const { data, error } = await supabase
        .from('beneficiaries')
        .select('user_id')
        .eq('linked_user_id', user.id)
        .eq('status', 'active')

    if (error) {
        console.error('Failed to fetch inviters:', error)
        return []
    }

    // For a better UX, we really need the inviter's email/name.
    // Since we don't have a profiles table, we are stuck with IDs.
    // UNLESS we add a function to get user email by ID (admin only usually).

    // Let's just return the IDs and label them "Shared Vault 1", etc. or "Vault Owner <ID>"
    return data.map((b: { user_id: string }) => ({
        id: b.user_id,
        name: `Vault Owner (${b.user_id.substring(0, 8)}...)`,
        email: 'Unknown'
    }))
}

export async function addBeneficiary(input: CreateBeneficiaryInput): Promise<Beneficiary> {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('User not authenticated')

    const { data, error } = await supabase
        .from('beneficiaries')
        .insert([{
            ...input,
            user_id: user.id,
            status: 'pending'
        }])
        .select()
        .single()

    if (error) {
        throw new Error(`Failed to add beneficiary: ${error.message}`)
    }

    await logActivity('add', 'beneficiary', data.id, { name: data.name, email: data.email })

    return data as Beneficiary
}

export async function deleteBeneficiary(id: string): Promise<void> {
    const supabase = createClient()

    // Get beneficiary details for logging
    const { data: beneficiary } = await supabase
        .from('beneficiaries')
        .select('name')
        .eq('id', id)
        .single()

    const { error } = await supabase
        .from('beneficiaries')
        .delete()
        .eq('id', id)

    if (error) {
        throw new Error(`Failed to delete beneficiary: ${error.message}`)
    }

    if (beneficiary) {
        await logActivity('remove', 'beneficiary', id, { name: beneficiary.name })
    }
}
