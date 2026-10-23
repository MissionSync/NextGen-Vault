import { createClient } from '@/lib/supabase/server'
import { resolveInviteBrand } from '@/lib/firms/branding'
import { isInviteToken } from '@/lib/vault/tokens'
import { SignupForm } from './signup-form'

export const dynamic = 'force-dynamic'

export default async function SignupPage({
    searchParams,
}: {
    searchParams: Promise<{ invite?: string; firm_invite?: string }>
}) {
    const params = await searchParams
    const inviteToken = params.invite || ''
    const firmInvite = params.firm_invite || ''
    let brand = null
    if (isInviteToken(firmInvite)) {
        try {
            const supabase = await createClient()
            brand = await resolveInviteBrand(supabase, firmInvite)
        } catch {
            brand = null
        }
    }

    return <SignupForm inviteToken={inviteToken} firmInvite={firmInvite} brand={brand} />
}
