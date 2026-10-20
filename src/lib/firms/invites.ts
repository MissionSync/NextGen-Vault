import type { SupabaseClient } from '@supabase/supabase-js'
import { isInviteToken } from '@/lib/vault/tokens'
import { isUuid } from '@/lib/vault/policy'

export async function acceptFirmClientInvite(supabase: SupabaseClient, token: string, userId: string) {
    if (!isInviteToken(token) || !isUuid(userId)) {
        throw new Error('Invitation could not be accepted')
    }
    const { error } = await supabase.rpc('accept_firm_client_invite', {
        p_token: token,
        p_user_id: userId,
    })
    if (error) {
        throw new Error('Invitation could not be accepted')
    }
}
