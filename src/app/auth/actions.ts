'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isObfuscatedExistingUser, messageForAuthError, messageForResendConfirmation, signupPasswordSchema } from '@/lib/auth/credentials'
import { acceptFirmClientInvite } from '@/lib/firms/invites'
import { acceptBeneficiaryInvite } from '@/lib/vault/invites'
import { isInviteToken } from '@/lib/vault/tokens'
import { z } from 'zod'

const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
})

const signupSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: signupPasswordSchema,
    fullName: z.string().min(1, 'Full name is required').max(100, 'Full name is too long'),
})

export async function login(formData: FormData) {
    const supabase = await createClient()

    const parsed = loginSchema.safeParse({
        email: formData.get('email'),
        password: formData.get('password'),
    })

    if (!parsed.success) {
        const messages = parsed.error.issues.map((issue) => issue.message)
        return { error: messages.join('. ') }
    }

    const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
    })

    if (error) {
        console.error('Supabase SignIn Error:', error.code, error.message)
        return { error: messageForAuthError(error, 'login') }
    }

    const inviteToken = formData.get('inviteToken')
    if (isInviteToken(inviteToken)) {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            try {
                await acceptBeneficiaryInvite(supabase, inviteToken, user.id)
            } catch {
                revalidatePath('/', 'layout')
                redirect('/dashboard?invite=invalid')
            }
        }
    }

    const firmInvite = formData.get('firmInvite')
    if (isInviteToken(firmInvite)) {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            try {
                await acceptFirmClientInvite(supabase, firmInvite, user.id)
            } catch {
                revalidatePath('/', 'layout')
                redirect('/invite/firm-invalid')
            }
        }
    }

    revalidatePath('/', 'layout')
    redirect('/dashboard')
}

export async function signup(formData: FormData) {
    const supabase = await createClient()

    const parsed = signupSchema.safeParse({
        email: formData.get('email'),
        password: formData.get('password'),
        fullName: formData.get('fullName'),
    })

    if (!parsed.success) {
        const messages = parsed.error.issues.map((issue) => issue.message)
        return { error: messages.join('. ') }
    }

    const origin = await requestOrigin()
    const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
            emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
            data: {
                full_name: parsed.data.fullName,
            },
        },
    })

    if (error) {
        console.error('Supabase SignUp Error:', error.code, error.message)
        return { error: messageForAuthError(error, 'signup') }
    }

    if (isObfuscatedExistingUser(data.user?.identities)) {
        return {
            error: 'An account with this email already exists. Sign in with that password. Confirm the email first if you have not opened the verification link.',
        }
    }

    const inviteToken = formData.get('inviteToken')
    const firmInvite = formData.get('firmInvite')
    if (isInviteToken(inviteToken) && data.user) {
        try {
            await acceptBeneficiaryInvite(supabase, inviteToken, data.user.id)
        } catch {
            if (data.session) {
                revalidatePath('/', 'layout')
                redirect('/dashboard?invite=invalid')
            }
            revalidatePath('/', 'layout')
            return {
                success: true,
                inviteError: 'Account created, but the invitation could not be accepted. Use the email address that received the invite.',
            }
        }
    }
    if (isInviteToken(firmInvite) && data.user) {
        try {
            await acceptFirmClientInvite(supabase, firmInvite, data.user.id)
        } catch {
            if (data.session) {
                revalidatePath('/', 'layout')
                redirect('/invite/firm-invalid')
            }
            revalidatePath('/', 'layout')
            return {
                success: true,
                inviteError: 'Account created, but the firm invitation could not be accepted. Use the email address that received the invite.',
            }
        }
    }

    if (data.session) {
        revalidatePath('/', 'layout')
        redirect('/dashboard')
    }

    revalidatePath('/', 'layout')
    return { success: true, inviteError: undefined }
}

async function requestOrigin(): Promise<string | null> {
    const headerStore = await headers()
    const host = headerStore.get('x-forwarded-host') ?? headerStore.get('host')
    if (!host) return null
    const forwardedProto = headerStore.get('x-forwarded-proto')
    const proto = forwardedProto ?? (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
}

const resendEmailSchema = z.string().email('Enter the email address you used to sign up.')

/** Sends another signup confirmation email. Supabase Auth supports this via auth.resend. */
export async function resendSignupConfirmation(formData: FormData) {
    const parsed = resendEmailSchema.safeParse(formData.get('email'))
    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Enter a valid email address.' }
    }

    try {
        const supabase = await createClient()
        const origin = await requestOrigin()
        const { error } = await supabase.auth.resend({
            type: 'signup',
            email: parsed.data,
            options: {
                emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
            },
        })

        return messageForResendConfirmation(error)
    } catch (error) {
        console.error('Resend confirmation failed:', error)
        return messageForResendConfirmation({ message: error instanceof Error ? error.message : 'fetch failed', status: 0 })
    }
}

export async function logout() {
    const supabase = await createClient()
    await supabase.auth.signOut()

    revalidatePath('/', 'layout')
    redirect('/login')
}
