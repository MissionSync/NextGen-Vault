import type { Metadata } from 'next'
import { ResetPasswordForm } from './reset-password-form'

export const metadata: Metadata = {
    title: 'Reset password',
    description: 'Request a link to choose a new password for your vault.',
}

export default function ResetPasswordPage() {
    return <ResetPasswordForm />
}
