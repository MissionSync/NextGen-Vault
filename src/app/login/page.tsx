import { createClient } from '@/lib/supabase/server'
import { resolveInviteBrand } from '@/lib/firms/branding'
import { isInviteToken } from '@/lib/vault/tokens'
import { LoginForm } from './login-form'

export const dynamic = 'force-dynamic'

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ email?: string; invite?: string; firm_invite?: string }>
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

    return (
        <LoginForm
            emailParam={params.email || ''}
            inviteToken={inviteToken}
            firmInvite={firmInvite}
            brand={brand}
        />
    )
}
