'use client'

import Link from 'next/link'
import { useState } from 'react'
import { resendSignupConfirmation } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FolderLock, Loader2 } from 'lucide-react'

export function AuthCodeErrorForm({ initialEmail = '' }: { initialEmail?: string }) {
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [message, setMessage] = useState<string | null>(null)
    const [email, setEmail] = useState(initialEmail)

    const handleSubmit = async (formData: FormData) => {
        setIsLoading(true)
        setError(null)
        setMessage(null)
        setEmail(String(formData.get('email') ?? ''))
        try {
            const result = await resendSignupConfirmation(formData)
            if (result && 'error' in result) {
                setError(result.error)
            } else if (result && 'message' in result) {
                setMessage(result.message)
            }
        } catch (submitError) {
            console.error('Resend confirmation error:', submitError)
            setError('We could not send a confirmation email right now. Try again later or contact support@nextgen-vault.com.')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="space-y-1 text-center">
                    <div className="flex justify-center mb-4">
                        <div className="p-3 bg-primary/10 rounded-full">
                            <FolderLock className="h-8 w-8 text-primary" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl font-bold">This link has expired</CardTitle>
                    <CardDescription>
                        The confirmation link is invalid, expired, or has already been used. Request a new one and open the newest email.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && (
                        <div className="mb-4 p-3 text-sm text-red-500 bg-red-50 dark:bg-red-900/10 rounded-md border border-red-200 dark:border-red-800">
                            {error}
                        </div>
                    )}
                    {message && (
                        <div className="mb-4 p-3 text-sm text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-300 rounded-md border border-green-200 dark:border-green-800">
                            {message}
                        </div>
                    )}
                    <form action={handleSubmit} className="space-y-4">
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
                        <Button type="submit" className="w-full" disabled={isLoading}>
                            {isLoading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Sending...
                                </>
                            ) : (
                                'Resend confirmation email'
                            )}
                        </Button>
                    </form>
                </CardContent>
                <CardFooter className="flex flex-col space-y-3 text-center">
                    <div className="text-sm text-muted-foreground">
                        Already confirmed?{' '}
                        <Link href="/login" className="text-primary hover:underline font-medium">
                            Sign in
                        </Link>
                    </div>
                    <div className="text-sm text-muted-foreground">
                        Need a new account?{' '}
                        <Link href="/signup" className="text-primary hover:underline font-medium">
                            Sign up
                        </Link>
                    </div>
                </CardFooter>
            </Card>
        </div>
    )
}
