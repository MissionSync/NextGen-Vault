import type { SupabaseClient } from '@supabase/supabase-js'
import { isInviteToken } from './tokens'
import { isUuid } from './policy'

export async function issueBeneficiaryInvite(
    supabase: SupabaseClient,
    ownerId: string,
    beneficiaryId: string,
    appUrl: string,
) {
    if (!isUuid(beneficiaryId)) {
        throw new Error('Beneficiary not found')
    }

    const { data: beneficiary, error: fetchError } = await supabase
        .from('beneficiaries')
        .select('id, name, email, status')
        .eq('id', beneficiaryId)
        .eq('user_id', ownerId)
        .single()

    if (fetchError || !beneficiary) {
        throw new Error('Beneficiary not found')
    }
    if (beneficiary.status !== 'pending') {
        throw new Error('This beneficiary has already accepted their invitation')
    }

    const { data: token, error: tokenError } = await supabase.rpc('issue_beneficiary_invite', {
        p_beneficiary_id: beneficiaryId,
    })

    if (tokenError || !isInviteToken(token)) {
        throw new Error('Failed to create invitation')
    }

    const inviteLink = `${appUrl.replace(/\/$/, '')}/signup?invite=${token}`
    return {
        name: beneficiary.name as string,
        email: beneficiary.email as string,
        inviteLink,
    }
}

export async function acceptBeneficiaryInvite(
    supabase: SupabaseClient,
    token: string,
    userId: string,
) {
    if (!isInviteToken(token) || !isUuid(userId)) {
        throw new Error('Invitation could not be accepted')
    }

    const { error } = await supabase.rpc('accept_beneficiary_invite', {
        p_token: token,
        p_user_id: userId,
    })

    if (error) {
        throw new Error('Invitation could not be accepted')
    }
}
