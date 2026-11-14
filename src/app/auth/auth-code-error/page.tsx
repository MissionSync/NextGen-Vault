import type { Metadata } from 'next'
import { passwordResetEmailError } from '@/lib/auth/credentials'
import { AuthCodeErrorForm } from './auth-code-error-form'

export const metadata: Metadata = {
    title: 'Link expired',
    description: 'This confirmation link has expired. Request a new confirmation email.',
}

export default async function AuthCodeErrorPage({
    searchParams,
}: {
    searchParams: Promise<{ email?: string }>
}) {
    const params = await searchParams
    const email = typeof params.email === 'string' && passwordResetEmailError(params.email) === null
        ? params.email.trim()
        : ''
    return <AuthCodeErrorForm initialEmail={email} />
}
