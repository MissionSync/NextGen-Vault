import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { acceptFirmClientInvite } from '@/lib/firms/invites'
import { isInviteToken } from '@/lib/vault/tokens'

export const dynamic = 'force-dynamic'

export default async function AcceptFirmInvitePage({
    searchParams,
}: {
    searchParams: Promise<{ firm_invite?: string }>
}) {
    const { firm_invite: token } = await searchParams
    if (!isInviteToken(token)) {
        redirect('/invite/firm-invalid')
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        redirect(`/signup?firm_invite=${encodeURIComponent(token)}`)
    }

    try {
        await acceptFirmClientInvite(supabase, token, user.id)
    } catch {
        redirect('/invite/firm-invalid')
    }

    redirect('/dashboard')
}
