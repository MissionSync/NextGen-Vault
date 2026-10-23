import type { SupabaseClient } from '@supabase/supabase-js'
import { isInviteToken } from '@/lib/vault/tokens'

export async function acceptFirmClientInvite(supabase: SupabaseClient, token: string) {
    if (!isInviteToken(token)) {
        throw new Error('Invitation could not be accepted')
    }
    const { error } = await supabase.rpc('accept_firm_client_invite', {
        p_token: token,
    })
    if (error) {
        throw new Error('Invitation could not be accepted')
    }
}
