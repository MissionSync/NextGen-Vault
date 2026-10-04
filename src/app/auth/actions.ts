'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { acceptBeneficiaryInvite } from '@/lib/vault/invites'
import { isInviteToken } from '@/lib/vault/tokens'
import { z } from 'zod'

const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
})

const signupSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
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
        return { error: 'Invalid email or password' }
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

    const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
            data: {
                full_name: parsed.data.fullName,
            },
        },
    })

    if (error) {
        console.error('Supabase SignUp Error:', error)
        return { error: 'Failed to create account. Please try again.' }
    }

    const inviteToken = formData.get('inviteToken')
    if (isInviteToken(inviteToken) && data.user) {
        try {
            await acceptBeneficiaryInvite(supabase, inviteToken, data.user.id)
        } catch {
            revalidatePath('/', 'layout')
            return {
                success: true,
                inviteError: 'Account created, but the invitation could not be accepted. Use the email address that received the invite.',
            }
        }
    }

    revalidatePath('/', 'layout')
    return { success: true, inviteError: undefined }
}

export async function logout() {
    const supabase = await createClient()
    await supabase.auth.signOut()

    revalidatePath('/', 'layout')
    redirect('/login')
}
