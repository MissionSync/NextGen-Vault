import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { stripe, PLANS } from '@/lib/stripe/server'

export async function POST(request: Request) {
    try {
        if (!stripe) {
            return NextResponse.json(
                { error: 'Payment service not configured' },
                { status: 503 }
            )
        }

        const supabase = await createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const body = await request.json()
        const planType = body.planType as string

        if (planType !== 'pro_monthly' && planType !== 'pro_lifetime') {
            return NextResponse.json({ error: 'Invalid plan type' }, { status: 400 })
        }

        const plan = PLANS[planType as 'pro_monthly' | 'pro_lifetime']
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

        // Check if user already has a Stripe customer ID
        const { data: subscription } = await supabase
            .from('subscriptions')
            .select('stripe_customer_id')
            .eq('user_id', user.id)
            .single()

        let customerId = subscription?.stripe_customer_id

        // Create Stripe customer if needed
        if (!customerId) {
            const customer = await stripe.customers.create({
                email: user.email,
                metadata: {
                    supabase_user_id: user.id,
                },
            })
            customerId = customer.id

            // Upsert subscription record with customer ID
            await supabase
                .from('subscriptions')
                .upsert({
                    user_id: user.id,
                    stripe_customer_id: customerId,
                    plan_type: 'free',
                    status: 'active',
                    storage_limit_bytes: PLANS.free.storageLimit,
                })
        }

        // Create checkout session
        const isSubscription = planType === 'pro_monthly'

        const sessionParams: Stripe.Checkout.SessionCreateParams = {
            customer: customerId,
            mode: isSubscription ? 'subscription' : 'payment',
            success_url: `${appUrl}/dashboard/billing?success=true&plan=${planType}`,
            cancel_url: `${appUrl}/dashboard/billing?canceled=true`,
            metadata: {
                supabase_user_id: user.id,
                plan_type: planType,
            },
            line_items: [
                {
                    price: plan.stripePriceId,
                    quantity: 1,
                },
            ],
        }

        const session = await stripe.checkout.sessions.create(sessionParams)

        return NextResponse.json({ url: session.url })
    } catch (error) {
        console.error('Checkout error:', error)
        return NextResponse.json(
            { error: 'Failed to create checkout session' },
            { status: 500 }
        )
    }
}
