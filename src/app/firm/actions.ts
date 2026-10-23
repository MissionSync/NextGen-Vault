'use server'

import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'
import { requireFirmMember } from '@/lib/firms/membership'
import { firmInviteHtml } from '@/lib/firms/invite-email'
import { requireUser } from '@/lib/vault/session'
import { isInviteToken } from '@/lib/vault/tokens'

function messageFrom(error: { message?: string } | null): string {
    const text = error?.message || ''
    if (text.includes('vault seats')) return 'This firm has used all of its vault seats.'
    if (text.includes('already has a seat')) return 'That client already has a seat.'
    if (text.includes('client name')) return 'Enter the client name.'
    if (text.includes('client email')) return 'Enter a valid client email.'
    return 'The invitation could not be sent.'
}

export async function inviteFirmClient(formData: FormData): Promise<{ error?: string; ok?: boolean }> {
    const name = String(formData.get('name') || '')
    const email = String(formData.get('email') || '')
    const { supabase, firm } = await requireFirmMember()
    const { data: token, error } = await supabase.rpc('issue_firm_client_invite', {
        p_firm_id: firm.id,
        p_name: name,
        p_email: email,
    })
    if (error || !isInviteToken(token)) {
        return { error: messageFrom(error) }
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const inviteLink = `${appUrl.replace(/\/$/, '')}/signup?firm_invite=${token}`
    const resendKey = process.env.RESEND_API_KEY
    const isDevelopment = process.env.NODE_ENV === 'development'
    if (resendKey && (!isDevelopment || email.toLowerCase() === (process.env.RESEND_VERIFIED_EMAIL || '').toLowerCase())) {
        const resend = new Resend(resendKey)
        const { error: emailError } = await resend.emails.send({
            from: 'Legacy Vault <onboarding@resend.dev>',
            to: email,
            subject: `${firm.name} invited you to a vault`,
            html: firmInviteHtml({ firmName: firm.name, clientName: name, inviteLink }),
        })
        if (emailError && !isDevelopment) {
            return { error: 'The seat is reserved, but the email could not be sent.' }
        }
    } else if (!isDevelopment) {
        return { error: 'The seat is reserved, but email is not configured.' }
    }

    revalidatePath('/firm')
    return { ok: true }
}

export async function revokeFirmInvite(clientId: string): Promise<{ error?: string; ok?: boolean }> {
    const { supabase } = await requireFirmMember()
    const { error } = await supabase.rpc('revoke_firm_client_invite', { p_client_id: clientId })
    if (error) {
        return { error: 'That invitation could not be revoked.' }
    }
    revalidatePath('/firm')
    return { ok: true }
}

export async function getConnectedFirm(): Promise<string | null> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('firm_clients')
        .select('firm_id')
        .eq('client_user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle()
    if (error || !data?.firm_id) return null
    const { data: firm } = await supabase.from('firms').select('name').eq('id', data.firm_id).maybeSingle()
    return firm?.name ? String(firm.name) : null
}

export async function leaveFirm(): Promise<{ error?: string; ok?: boolean }> {
    const { supabase } = await requireUser()
    const { error } = await supabase.rpc('leave_firm')
    if (error) {
        return { error: 'The firm could not be disconnected.' }
    }
    revalidatePath('/dashboard/settings')
    return { ok: true }
}
