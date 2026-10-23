'use client'

import Link from 'next/link'
import { useState } from 'react'
import { signup } from '@/app/auth/actions'
import { AuthBrand, authBrandStyle, type AuthBrandInfo } from '@/components/auth-brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Loader2, CheckCircle2 } from 'lucide-react'

export function SignupForm({
    inviteToken,
    firmInvite,
    brand,
}: {
    inviteToken: string
    firmInvite: string
    brand: AuthBrandInfo | null
}) {
    const [isLoading, setIsLoading] = useState(false)
    const [isSuccess, setIsSuccess] = useState(false)
    const [inviteError, setInviteError] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    const handleSubmit = async (formData: FormData) => {
        setIsLoading(true)
        setError(null)
        try {
            const result = await signup(formData)
            if (result?.error) {
                setError(result.error)
            } else if (result?.success) {
                setInviteError(result.inviteError || null)
                setIsSuccess(true)
            }
        } catch (submitError) {
            console.error('Signup error:', submitError)
            setError('Something went wrong. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }

    if (isSuccess) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900" style={authBrandStyle(brand)}>
                <Card className="w-full max-w-md text-center">
                    <CardHeader>
                        <div className="mb-4 flex justify-center">
                            <div className="rounded-full bg-green-100 p-3 dark:bg-green-900/30">
                                <CheckCircle2 className="h-12 w-12 text-green-600 dark:text-green-400" />
                            </div>
                        </div>
                        <CardTitle className="text-2xl font-bold">Check your email</CardTitle>
                        <CardDescription>
                            We&apos;ve sent you a verification link. Sign-in stays on the login page until you open that link.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground">
                            Open the message, then sign in with the same email and password. Check spam if it does not arrive. If mail is not configured, confirm the user in the Supabase dashboard under Authentication, then Users.
                        </p>
                        {inviteError && (
                            <p className="mt-4 text-sm text-amber-700 dark:text-amber-400">
                                {inviteError}
                            </p>
                        )}
                    </CardContent>
                    <CardFooter className="justify-center">
                        <Button asChild variant="outline">
                            <Link href="/login">Return to Login</Link>
                        </Button>
                    </CardFooter>
                </Card>
            </div>
        )
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900" style={authBrandStyle(brand)}>
            <Card className="w-full max-w-md">
                <CardHeader className="space-y-1 text-center">
                    <AuthBrand brand={brand} />
                    <CardTitle className="text-2xl font-bold">Create an account</CardTitle>
                    <CardDescription>
                        Enter your details to create your secure vault
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-500 dark:border-red-800 dark:bg-red-900/10">
                            {error}
                        </div>
                    )}
                    <form action={handleSubmit} className="space-y-4">
                        {inviteToken && <input type="hidden" name="inviteToken" value={inviteToken} />}
                        {firmInvite && <input type="hidden" name="firmInvite" value={firmInvite} />}
                        {inviteToken && (
                            <p className="text-sm text-muted-foreground">
                                This signup accepts one vault invitation. Use the email address that received it.
                            </p>
                        )}
                        {firmInvite && (
                            <p className="text-sm text-muted-foreground">
                                Use the email address that received the firm invitation.
                            </p>
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="fullName">Full Name</Label>
                            <Input
                                id="fullName"
                                name="fullName"
                                placeholder="John Doe"
                                required
                                disabled={isLoading}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                placeholder="name@example.com"
                                required
                                disabled={isLoading}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                required
                                disabled={isLoading}
                                minLength={10}
                            />
                            <p className="text-xs text-muted-foreground">
                                At least 10 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.
                            </p>
                        </div>
                        <Button type="submit" className="w-full" disabled={isLoading}>
                            {isLoading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Creating account...
                                </>
                            ) : (
                                'Create Account'
                            )}
                        </Button>
                    </form>
                </CardContent>
                <CardFooter className="flex flex-col space-y-4 text-center">
                    <p className="text-xs text-muted-foreground">
                        By creating an account you agree to the{' '}
                        <Link href="/terms" className="underline">Terms</Link>,{' '}
                        <Link href="/privacy" className="underline">Privacy Policy</Link>, and{' '}
                        <Link href="/security" className="underline">Security</Link> notes.
                        Those pages are templates for legal review.
                    </p>
                    <div className="text-sm text-muted-foreground">
                        Already have an account?{' '}
                        <Link href={firmInvite ? `/login?firm_invite=${encodeURIComponent(firmInvite)}` : inviteToken ? `/login?invite=${encodeURIComponent(inviteToken)}` : '/login'} className="font-medium text-primary hover:underline">
                            Sign in
                        </Link>
                    </div>
                </CardFooter>
            </Card>
        </div>
    )
}
