'use client'

import Link from 'next/link'
import { useState } from 'react'
import { login } from '@/app/auth/actions'
import { EMAIL_CONFIRMATION_MESSAGE } from '@/lib/auth/credentials'
import { isNextRedirect } from '@/lib/auth/redirect'
import { AuthBrand, authBrandStyle, type AuthBrandInfo } from '@/components/auth-brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'

export function LoginForm({
    emailParam,
    inviteToken,
    firmInvite,
    brand,
}: {
    emailParam: string
    inviteToken: string
    firmInvite: string
    brand: AuthBrandInfo | null
}) {
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    // A React form action clears uncontrolled fields, so the address stays in state.
    const [email, setEmail] = useState(emailParam)

    const handleSubmit = async (formData: FormData) => {
        setIsLoading(true)
        setError(null)
        setEmail(String(formData.get('email') ?? ''))
        try {
            const result = await login(formData)
            if (result?.error) {
                setError(result.error)
            }
        } catch (submitError) {
            if (isNextRedirect(submitError)) throw submitError
            console.error('Login error:', submitError)
            setError('Something went wrong. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }

    const resendHref = email
        ? `/auth/auth-code-error?email=${encodeURIComponent(email)}`
        : '/auth/auth-code-error'

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900" style={authBrandStyle(brand)}>
            <Card className="w-full max-w-md">
                <CardHeader className="space-y-1 text-center">
                    <AuthBrand brand={brand} />
                    <CardTitle className="text-2xl font-bold">Welcome back</CardTitle>
                    <CardDescription>
                        Enter your credentials to access your vault
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-500 dark:border-red-800 dark:bg-red-900/10">
                            {error}
                            {error === EMAIL_CONFIRMATION_MESSAGE && (
                                <p className="mt-2">
                                    <Link href={resendHref} className="font-medium underline">
                                        Resend confirmation email
                                    </Link>
                                </p>
                            )}
                        </div>
                    )}
                    <form action={handleSubmit} className="space-y-4">
                        {inviteToken && <input type="hidden" name="inviteToken" value={inviteToken} />}
                        {firmInvite && <input type="hidden" name="firmInvite" value={firmInvite} />}
                        {inviteToken && (
                            <p className="text-sm text-muted-foreground">
                                Sign in with the email address that received the vault invitation.
                            </p>
                        )}
                        {firmInvite && (
                            <p className="text-sm text-muted-foreground">
                                Sign in with the email address that received the firm invitation.
                            </p>
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                placeholder="name@example.com"
                                autoComplete="email"
                                required
                                disabled={isLoading}
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password">Password</Label>
                                <Link
                                    href="/reset-password"
                                    className="text-sm text-primary hover:underline"
                                >
                                    Forgot password?
                                </Link>
                            </div>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete="current-password"
                                required
                                disabled={isLoading}
                            />
                        </div>
                        <Button type="submit" className="w-full" disabled={isLoading}>
                            {isLoading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Signing in...
                                </>
                            ) : (
                                'Sign In'
                            )}
                        </Button>
                    </form>
                </CardContent>
                <CardFooter className="flex flex-col space-y-4 text-center">
                    <div className="text-sm text-muted-foreground">
                        Don&apos;t have an account?{' '}
                        <Link href={firmInvite ? `/signup?firm_invite=${encodeURIComponent(firmInvite)}` : inviteToken ? `/signup?invite=${encodeURIComponent(inviteToken)}` : '/signup'} className="font-medium text-primary hover:underline">
                            Create one
                        </Link>
                    </div>
                </CardFooter>
            </Card>
        </div>
    )
}
