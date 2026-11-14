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
    status?: number
}

export const EMAIL_CONFIRMATION_MESSAGE =
    'Confirm your email before signing in. Open the verification link, then try again.'

const WEAK_PASSWORD =
    'Password must be at least 10 characters and include an uppercase letter, a lowercase letter, a number, and a symbol.'

export const RATE_LIMIT_MESSAGE = 'Too many attempts. Wait a minute and try again.'

export const PASSWORD_RESET_SENT = 'If an account exists for that email, we sent a reset link.'

const PASSWORD_RESET_UNAVAILABLE = 'We could not send a reset link right now. Try again later.'

export const PASSWORD_RESET_SESSION_EXPIRED = 'This reset link is no longer valid. Request a new one.'

/**
 * Maps Supabase Auth failures to a message that is safe to show in the form.
 * Unknown login failures stay generic so the form does not reveal which field was wrong.
 */
export function messageForAuthError(error: AuthErrorLike, action: 'login' | 'signup' | 'update'): string {
    const code = error.code ?? ''
    const message = (error.message ?? '').toLowerCase()

    if (code === 'weak_password' || error.name === 'AuthWeakPasswordError' || message.includes('weak password') || message.includes('password should be at least')) {
        return WEAK_PASSWORD
    }

    if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
        return EMAIL_CONFIRMATION_MESSAGE
    }

    if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
        return RATE_LIMIT_MESSAGE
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

    if (action === 'update') {
        return 'Could not update your password. Please try again.'
    }

    return 'Failed to create account. Please try again.'
}

const RESEND_SENT =
    'If that address still needs confirmation, we sent a new link. Check your inbox and spam, then open the newest link. If you already confirmed this email, sign in.'

const RESEND_UNAVAILABLE =
    'We could not send a confirmation email right now. Try again later or contact support@nextgen-vault.com.'

/**
 * Signup confirmation resend. Unknown addresses stay on the same "check your inbox" message.
 * A failed request to the auth service is shown as a failure so the form does not claim an email was sent.
 */
export function messageForResendConfirmation(error: AuthErrorLike | null): { error: string } | { message: string } {
    if (!error) return { message: RESEND_SENT }

    const code = error.code ?? ''
    if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
        return { error: RATE_LIMIT_MESSAGE }
    }

    const message = error.message ?? ''
    const status = error.status
    if (status == null || status === 0 || status >= 500 || /fetch failed|network|enotfound/i.test(message)) {
        return { error: RESEND_UNAVAILABLE }
    }

    return { message: RESEND_SENT }
}

/** Supabase returns a user with no identities when the email is already registered and confirmation is on. */
export function isObfuscatedExistingUser(identities: unknown): boolean {
    return Array.isArray(identities) && identities.length === 0
}

const resetEmailSchema = z.string().email('Enter a valid email address.')

export function passwordResetEmailError(email: unknown): string | null {
    const value = typeof email === 'string' ? email.trim() : email
    const parsed = resetEmailSchema.safeParse(value)
    if (!parsed.success) {
        return parsed.error.issues[0]?.message ?? 'Enter a valid email address.'
    }
    return null
}

/**
 * Password reset must not reveal whether an address is registered.
 * Rate limits and auth-service failures are the exceptions.
 */
export function messageForPasswordReset(error: AuthErrorLike | null): { error: string } | { message: string } {
    if (!error) return { message: PASSWORD_RESET_SENT }

    const code = error.code ?? ''
    if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
        return { error: RATE_LIMIT_MESSAGE }
    }

    const message = error.message ?? ''
    const status = error.status
    if (status == null || status === 0 || status >= 500 || /fetch failed|network|enotfound/i.test(message)) {
        return { error: PASSWORD_RESET_UNAVAILABLE }
    }

    return { message: PASSWORD_RESET_SENT }
}

export function updatePasswordInputError(password: unknown, confirmPassword: unknown): string | null {
    const parsed = z.object({
        password: signupPasswordSchema,
        confirmPassword: z.string().min(1, 'Confirm your password'),
    }).safeParse({ password, confirmPassword })

    const messages = parsed.success ? [] : parsed.error.issues.map((issue) => issue.message)
    if (
        typeof password === 'string' &&
        password.length > 0 &&
        typeof confirmPassword === 'string' &&
        confirmPassword.length > 0 &&
        password !== confirmPassword
    ) {
        messages.push('Passwords do not match')
    }
    if (messages.length === 0) return null
    return messages.join('. ')
}
