import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { acceptBeneficiaryInvite } from '@/lib/vault/invites'
import { isInviteToken } from '@/lib/vault/tokens'

export const dynamic = 'force-dynamic'

export default async function InviteAcceptPage({
    searchParams,
}: {
    searchParams: Promise<{ invite?: string }>
}) {
    const { invite } = await searchParams
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        const target = isInviteToken(invite)
            ? `/signup?invite=${encodeURIComponent(invite)}`
            : '/login'
        redirect(target)
    }

    if (isInviteToken(invite)) {
        try {
            await acceptBeneficiaryInvite(supabase, invite, user.id)
        } catch {
            redirect('/dashboard?invite=invalid')
        }
    }

    redirect('/dashboard?invite=accepted')
}
