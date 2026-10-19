import type { Metadata } from 'next'
import { AuthCodeErrorForm } from './auth-code-error-form'

export const metadata: Metadata = {
    title: 'Link expired | Legacy Vault',
    description: 'This confirmation link has expired. Request a new confirmation email.',
}

export default function AuthCodeErrorPage() {
    return <AuthCodeErrorForm />
}
