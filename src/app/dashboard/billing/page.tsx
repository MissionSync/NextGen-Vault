'use client'

import Link from 'next/link'
import { useState, useEffect, Suspense } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
    CreditCard,
    Loader2,
    Check,
    Zap,
    Crown,
    Sparkles,
} from 'lucide-react'
import { getUserSubscription } from '@/app/billing/actions'
import { PLANS } from '@/lib/stripe/server'
import { useSearchParams } from 'next/navigation'

interface SubscriptionData {
    plan_type: string
    status: string
    storage_limit_bytes: number
    stripe_customer_id: string | null
    stripe_subscription_id: string | null
    current_period_end: string | null
}

export default function BillingPage() {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        }>
            <BillingContent />
        </Suspense>
    )
}

function BillingContent() {
    const [subscription, setSubscription] = useState<SubscriptionData | null>(null)
    const [loading, setLoading] = useState(true)
    const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null)
    const searchParams = useSearchParams()
    const success = searchParams.get('success')
    const canceled = searchParams.get('canceled')

    useEffect(() => {
        const loadSubscription = async () => {
            try {
                setLoading(true)
                const sub = await getUserSubscription()
                setSubscription(sub)
            } catch (error) {
                console.error('Failed to load subscription:', error)
            } finally {
                setLoading(false)
            }
        }
        void loadSubscription()
    }, [])

    const handleCheckout = async (planType: string) => {
        try {
            setCheckoutLoading(planType)
            const response = await fetch('/api/stripe/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ planType }),
            })

            const data = await response.json()

            if (data.url) {
                window.location.href = data.url
            } else {
                alert(data.error || 'Failed to start checkout')
            }
        } catch (error) {
            console.error('Checkout error:', error)
            alert('Failed to start checkout. Please try again.')
        } finally {
            setCheckoutLoading(null)
        }
    }

    const handleManageBilling = async () => {
        try {
            setCheckoutLoading('portal')
            const response = await fetch('/api/stripe/portal', {
                method: 'POST',
            })

            const data = await response.json()

            if (data.url) {
                window.location.href = data.url
            } else {
                alert(data.error || 'Failed to open billing portal')
            }
        } catch (error) {
            console.error('Portal error:', error)
            alert('Failed to open billing portal. Please try again.')
        } finally {
            setCheckoutLoading(null)
        }
    }

    const isPro = subscription?.plan_type === 'pro_monthly' || subscription?.plan_type === 'pro_lifetime'
    const isLifetime = subscription?.plan_type === 'pro_lifetime'

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Billing & Plans</h1>
                <p className="text-muted-foreground">Manage your subscription and payment details.</p>
            </div>

            {/* Success/Cancel Alerts */}
            {success && (
                <div className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
                    <Check className="h-5 w-5 text-green-600 dark:text-green-400" />
                    <p className="text-sm font-medium text-green-900 dark:text-green-100">
                        Payment successful! Your plan has been upgraded.
                    </p>
                </div>
            )}

            {canceled && (
                <div className="flex items-center gap-2 p-4 bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-lg">
                    <CreditCard className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    <p className="text-sm font-medium text-orange-900 dark:text-orange-100">
                        Checkout canceled. No charges were made.
                    </p>
                </div>
            )}

            {/* Current Plan */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        {isPro ? <Crown className="h-5 w-5 text-yellow-500" /> : <CreditCard className="h-5 w-5" />}
                        Current Plan
                    </CardTitle>
                    <CardDescription>
                        {isPro
                            ? isLifetime
                                ? 'You have lifetime access to NextGen Vault Pro'
                                : 'Your Pro subscription is active'
                            : 'You are on the free plan'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
                        <div>
                            <p className="font-medium text-lg">
                                {subscription?.plan_type === 'pro_lifetime'
                                    ? 'Lifetime Launch Special'
                                    : subscription?.plan_type === 'pro_monthly'
                                    ? 'Pro Monthly'
                                    : 'Free Plan'}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {subscription?.plan_type === 'pro_lifetime'
                                    ? '1 TB storage - One-time payment'
                                    : subscription?.plan_type === 'pro_monthly'
                                    ? '50 GB storage - $9.99/month'
                                    : '5 GB storage'}
                            </p>
                            {subscription?.current_period_end && subscription.plan_type === 'pro_monthly' && (
                                <p className="text-xs text-muted-foreground mt-1">
                                    Next billing: {new Date(subscription.current_period_end).toLocaleDateString()}
                                </p>
                            )}
                        </div>
                        {isPro && subscription?.stripe_customer_id && (
                            <Button
                                variant="outline"
                                onClick={handleManageBilling}
                                disabled={checkoutLoading === 'portal'}
                            >
                                {checkoutLoading === 'portal' ? (
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                ) : null}
                                Manage Billing
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Pricing Cards */}
            {!isPro && (
                <div>
                    <h2 className="text-xl font-semibold mb-4">Upgrade Your Plan</h2>
                    <div className="grid gap-6 md:grid-cols-2">
                        {/* Pro Monthly */}
                        <Card className="relative border-2 hover:border-primary/50 transition-colors">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Zap className="h-5 w-5 text-blue-500" />
                                    Pro Monthly
                                </CardTitle>
                                <CardDescription>
                                    Perfect for ongoing secure storage needs
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <span className="text-3xl font-bold">$9.99</span>
                                    <span className="text-muted-foreground">/month</span>
                                </div>
                                <ul className="space-y-2">
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        {PLANS.pro_monthly.storageLimitLabel} encrypted storage
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Unlimited beneficiaries
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Priority support
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Advanced legacy settings
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Cancel anytime
                                    </li>
                                </ul>
                                <Button
                                    className="w-full"
                                    onClick={() => handleCheckout('pro_monthly')}
                                    disabled={checkoutLoading !== null}
                                >
                                    {checkoutLoading === 'pro_monthly' ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                            Processing...
                                        </>
                                    ) : (
                                        'Subscribe Now'
                                    )}
                                </Button>
                            </CardContent>
                        </Card>

                        {/* Lifetime Launch Special */}
                        <Card className="relative border-2 border-yellow-500/50 hover:border-yellow-500 transition-colors">
                            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                                <span className="bg-yellow-500 text-yellow-950 text-xs font-bold px-3 py-1 rounded-full">
                                    BEST VALUE
                                </span>
                            </div>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Sparkles className="h-5 w-5 text-yellow-500" />
                                    Lifetime Launch Special
                                </CardTitle>
                                <CardDescription>
                                    One-time payment, forever access
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <span className="text-3xl font-bold">$59</span>
                                    <span className="text-muted-foreground"> one-time</span>
                                </div>
                                <ul className="space-y-2">
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        <strong>{PLANS.pro_lifetime.storageLimitLabel}</strong> encrypted storage
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Unlimited beneficiaries
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Priority support
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        Advanced legacy settings
                                    </li>
                                    <li className="flex items-center gap-2 text-sm">
                                        <Check className="h-4 w-4 text-green-500" />
                                        No recurring fees - pay once, keep forever
                                    </li>
                                </ul>
                                <Button
                                    className="w-full bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
                                    onClick={() => handleCheckout('pro_lifetime')}
                                    disabled={checkoutLoading !== null}
                                >
                                    {checkoutLoading === 'pro_lifetime' ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                            Processing...
                                        </>
                                    ) : (
                                        'Get Lifetime Access'
                                    )}
                                </Button>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}

            {/* Free Plan Features */}
            {!isPro && (
                <Card>
                    <CardHeader>
                        <CardTitle>Free Plan Includes</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2">
                            <li className="flex items-center gap-2 text-sm">
                                <Check className="h-4 w-4 text-green-500" />
                                {PLANS.free.storageLimitLabel} encrypted storage
                            </li>
                            <li className="flex items-center gap-2 text-sm">
                                <Check className="h-4 w-4 text-green-500" />
                                Up to 3 beneficiaries
                            </li>
                            <li className="flex items-center gap-2 text-sm">
                                <Check className="h-4 w-4 text-green-500" />
                                Encrypted file and password storage
                            </li>
                            <li className="flex items-center gap-2 text-sm">
                                <Check className="h-4 w-4 text-green-500" />
                                Activity logging
                            </li>
                        </ul>
                    </CardContent>
                </Card>
            )}

            <p className="text-center text-xs text-muted-foreground">
                <Link href="/terms" className="underline">Terms</Link>
                {' · '}
                <Link href="/privacy" className="underline">Privacy</Link>
                {' · '}
                <Link href="/security" className="underline">Security</Link>
                {' · '}
                Templates for legal review. Contact support@nextgen-vault.com.
            </p>
        </div>
    )
}
