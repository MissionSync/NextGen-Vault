'use client'

import Link from 'next/link'
import { useState } from 'react'
import { updatePassword } from '@/app/auth/actions'
import { PASSWORD_RULES } from '@/lib/auth/credentials'
import { isNextRedirect } from '@/lib/auth/redirect'
import { AuthBrand } from '@/components/auth-brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'

export function UpdatePasswordSignedOut() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
            <Card className="w-full max-w-md text-center">
                <CardHeader className="space-y-1">
                    <AuthBrand brand={null} />
                    <CardTitle className="text-2xl font-bold">This reset link is no longer valid</CardTitle>
                    <CardDescription>
                        Open the reset link from your email, or request a new one.
                    </CardDescription>
                </CardHeader>
                <CardFooter className="flex flex-col space-y-3">
                    <Button asChild className="w-full">
                        <Link href="/reset-password">Request a new reset link</Link>
                    </Button>
                    <div className="text-sm text-muted-foreground">
                        <Link href="/login" className="font-medium text-primary hover:underline">
                            Return to login
                        </Link>
                    </div>
                </CardFooter>
            </Card>
        </div>
    )
}

export function UpdatePasswordForm() {
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')

    const handleSubmit = async (formData: FormData) => {
        setIsLoading(true)
        setError(null)
        setPassword(String(formData.get('password') ?? ''))
        setConfirmPassword(String(formData.get('confirmPassword') ?? ''))
        try {
            const result = await updatePassword(formData)
            if (result?.error) {
                setError(result.error)
            }
        } catch (submitError) {
            if (isNextRedirect(submitError)) throw submitError
            console.error('Password update error:', submitError)
            setError('Could not update your password. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
            <Card className="w-full max-w-md">
                <CardHeader className="space-y-1 text-center">
                    <AuthBrand brand={null} />
                    <CardTitle className="text-2xl font-bold">Choose a new password</CardTitle>
                    <CardDescription>
                        {PASSWORD_RULES.hint}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-500 dark:border-red-800 dark:bg-red-900/10">
                            {error}
                        </div>
                    )}
                    <form action={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="password">New password</Label>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete="new-password"
                                required
                                minLength={PASSWORD_RULES.minLength}
                                disabled={isLoading}
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="confirmPassword">Confirm password</Label>
                            <Input
                                id="confirmPassword"
                                name="confirmPassword"
                                type="password"
                                autoComplete="new-password"
                                required
                                minLength={PASSWORD_RULES.minLength}
                                disabled={isLoading}
                                value={confirmPassword}
                                onChange={(event) => setConfirmPassword(event.target.value)}
                            />
                        </div>
                        <Button type="submit" className="w-full" disabled={isLoading}>
                            {isLoading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                'Update password'
                            )}
                        </Button>
                    </form>
                </CardContent>
                <CardFooter className="justify-center">
                    <div className="text-sm text-muted-foreground">
                        <Link href="/reset-password" className="font-medium text-primary hover:underline">
                            Request a new reset link
                        </Link>
                    </div>
                </CardFooter>
            </Card>
        </div>
    )
}
