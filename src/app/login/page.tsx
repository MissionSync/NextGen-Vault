'use client'

import Link from 'next/link'
import { useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { login } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { FolderLock, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

function LoginForm() {
    const searchParams = useSearchParams()
    const emailParam = searchParams.get('email')
    const inviteToken = searchParams.get('invite') || ''
    const firmInvite = searchParams.get('firm_invite') || ''
    const [isLoading, setIsLoading] = useState(false)

    const handleSubmit = async (formData: FormData) => {
        setIsLoading(true)
        try {
            const result = await login(formData)
            if (result?.error) {
                toast.error(result.error)
            }
        } catch (error) {
            console.error('Login error:', error)
            toast.error('Something went wrong. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Card className="w-full max-w-md">
            <CardHeader className="space-y-1 text-center">
                <div className="flex justify-center mb-4">
                    <div className="p-3 bg-primary/10 rounded-full">
                        <FolderLock className="h-8 w-8 text-primary" />
                    </div>
                </div>
                <CardTitle className="text-2xl font-bold">Welcome back</CardTitle>
                <CardDescription>
                    Enter your credentials to access your vault
                </CardDescription>
            </CardHeader>
            <CardContent>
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
                            required
                            disabled={isLoading}
                            defaultValue={emailParam || ''}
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
                        <Link href={firmInvite ? `/signup?firm_invite=${encodeURIComponent(firmInvite)}` : inviteToken ? `/signup?invite=${encodeURIComponent(inviteToken)}` : '/signup'} className="text-primary hover:underline font-medium">
                        Create one
                    </Link>
                </div>
            </CardFooter>
        </Card>
    )
}

export default function LoginPage() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
            <Suspense fallback={<Loader2 className="h-8 w-8 animate-spin text-primary" />}>
                <LoginForm />
            </Suspense>
        </div>
    )
}
