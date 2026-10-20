'use server'

import { revalidatePath } from 'next/cache'
import { Resend } from 'resend'
import { assertLogoFile, firmLogoUrl } from '@/lib/firms/brand-style'
import { requireFirmMember } from '@/lib/firms/membership'
import { firmInviteHtml } from '@/lib/firms/invite-email'
import { vaultEmailFrom } from '@/lib/vault/email-from'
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
    const from = vaultEmailFrom()
    const isDevelopment = process.env.NODE_ENV === 'development'
    if (resendKey && from && (!isDevelopment || email.toLowerCase() === (process.env.RESEND_VERIFIED_EMAIL || '').toLowerCase())) {
        const resend = new Resend(resendKey)
        const { error: emailError } = await resend.emails.send({
            from,
            to: email,
            replyTo: firm.support_email || undefined,
            subject: `${firm.name} invited you to a vault`,
            html: firmInviteHtml({
                firmName: firm.name,
                clientName: name,
                inviteLink,
                logoUrl: firmLogoUrl(firm.logo_path),
                color: firm.brand_color,
            }),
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

function optionalText(value: FormDataEntryValue | null): string | null {
    const text = String(value || '').trim()
    return text ? text : null
}

async function logoUpload(file: FormDataEntryValue | null, firmId: string): Promise<{ path: string; bytes: Uint8Array; contentType: string } | null> {
    if (!(file instanceof File) || file.size === 0) return null
    const bytes = new Uint8Array(await file.arrayBuffer())
    const head = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.byteLength, 256)))
    const svg = file.type.toLowerCase().includes('svg') || file.name.toLowerCase().endsWith('.svg') || /^\s*(<\?xml|<svg)/i.test(head)
    const text = svg ? new TextDecoder().decode(bytes) : undefined
    const ext = assertLogoFile({
        size: bytes.byteLength,
        type: svg ? 'image/svg+xml' : file.type,
        name: svg ? 'logo.svg' : file.name,
        text,
    })
    const contentType = ext === 'png' ? 'image/png' : ext === 'jpg' ? 'image/jpeg' : 'image/svg+xml'
    return { path: `${firmId.toLowerCase()}/logo.${ext}`, bytes, contentType }
}

export async function updateFirmBranding(formData: FormData): Promise<{ error?: string; ok?: boolean }> {
    const { supabase, firm, role } = await requireFirmMember()
    if (role !== 'owner') {
        return { error: 'Only a firm owner can change branding.' }
    }

    const name = String(formData.get('name') || '').trim()
    if (!name || name.length > 200) return { error: 'Enter the firm name.' }
    const brandColor = optionalText(formData.get('brand_color'))
    if (brandColor && !/^#[0-9a-fA-F]{6}$/.test(brandColor)) {
        return { error: 'Brand color must be a hex color like #112233.' }
    }
    const supportEmail = optionalText(formData.get('support_email'))
    if (supportEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(supportEmail)) {
        return { error: 'Enter a valid support email.' }
    }

    let logoPath: string | null = null
    try {
        const logo = await logoUpload(formData.get('logo'), firm.id)
        if (logo) {
            const { error: uploadError } = await supabase.storage.from('firm-assets').upload(logo.path, logo.bytes, {
                upsert: true,
                contentType: logo.contentType,
            })
            if (uploadError) return { error: 'The logo could not be saved.' }
            logoPath = logo.path
        }
    } catch (error) {
        return { error: error instanceof Error ? error.message : 'The logo could not be saved.' }
    }

    const { error } = await supabase.rpc('update_firm_branding', {
        p_firm_id: firm.id,
        p_name: name,
        p_brand_color: brandColor,
        p_support_email: supportEmail,
        p_logo_path: logoPath,
    })
    if (error) return { error: 'Branding could not be saved.' }

    revalidatePath('/firm')
    revalidatePath('/firm/settings')
    revalidatePath('/dashboard')
    return { ok: true }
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
