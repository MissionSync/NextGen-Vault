import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { UpdatePasswordForm, UpdatePasswordSignedOut } from './update-password-form'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
    title: 'Choose a new password',
    description: 'Set a new password for your vault.',
}

export default async function UpdatePasswordPage() {
    let signedIn = false
    try {
        const supabase = await createClient()
        const { data } = await supabase.auth.getUser()
        signedIn = Boolean(data.user)
    } catch {
        signedIn = false
    }

    if (!signedIn) return <UpdatePasswordSignedOut />
    return <UpdatePasswordForm />
}
