import { z } from 'zod'

/** Symbols Supabase accepts in its default strong-password policy. */
const SPECIAL_CHARACTER = /[!@#$%^&*()_+\-=[\]{};':"|<>?,./`~]/

export const PASSWORD_RULES = {
    minLength: 10,
    hint: 'At least 10 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.',
} as const

export const signupPasswordSchema = z
    .string()
    .min(PASSWORD_RULES.minLength, 'Password must be at least 10 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(SPECIAL_CHARACTER, 'Password must contain at least one symbol, such as ! or #')

export type AuthErrorLike = {
    message?: string
    code?: string
    name?: string
}

const CONFIRM_EMAIL =
    'Confirm your email before signing in. Open the verification link, then try again.'

const WEAK_PASSWORD =
    'Password must be at least 10 characters and include an uppercase letter, a lowercase letter, a number, and a symbol.'

/**
 * Maps Supabase Auth failures to a message that is safe to show in the form.
 * Unknown login failures stay generic so the form does not reveal which field was wrong.
 */
export function messageForAuthError(error: AuthErrorLike, action: 'login' | 'signup'): string {
    const code = error.code ?? ''
    const message = (error.message ?? '').toLowerCase()

    if (code === 'weak_password' || error.name === 'AuthWeakPasswordError' || message.includes('weak password') || message.includes('password should be at least')) {
        return WEAK_PASSWORD
    }

    if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
        return CONFIRM_EMAIL
    }

    if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
        return 'Too many attempts. Wait a minute and try again.'
    }

    if (code === 'user_already_exists' || code === 'email_exists') {
        return 'An account with this email already exists. Sign in instead.'
    }

    if (action === 'signup' && code === 'signup_disabled') {
        return 'Account creation is turned off for this project.'
    }

    if (action === 'login') {
        return 'Invalid email or password'
    }

    return 'Failed to create account. Please try again.'
}

/** Supabase returns a user with no identities when the email is already registered and confirmation is on. */
export function isObfuscatedExistingUser(identities: unknown): boolean {
    return Array.isArray(identities) && identities.length === 0
}
