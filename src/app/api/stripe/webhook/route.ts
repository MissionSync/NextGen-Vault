import { NextResponse } from 'next/server'
import { stripe, PLANS } from '@/lib/stripe/server'
import { createClient } from '@supabase/supabase-js'

// Use service role client for webhook (no user session)
function getServiceClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!url || !serviceKey) {
        throw new Error('Missing Supabase service role environment variables')
    }

    return createClient(url, serviceKey)
}

export async function POST(request: Request) {
    if (!stripe) {
        return NextResponse.json(
            { error: 'Payment service not configured' },
            { status: 503 }
        )
    }

    const body = await request.text()
    const signature = request.headers.get('stripe-signature')

    if (!signature) {
        return NextResponse.json({ error: 'Missing signature' }, { status: 400 })
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
    if (!webhookSecret) {
        console.error('STRIPE_WEBHOOK_SECRET is not set')
        return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 })
    }

    let event

    try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
    } catch (err) {
        console.error('Webhook signature verification failed:', err)
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    const supabase = getServiceClient()

    try {
        switch (event.type) {
            case 'checkout.session.completed': {
                const session = event.data.object
                const userId = session.metadata?.supabase_user_id
                const planType = session.metadata?.plan_type as string

                if (!userId || !planType) {
                    console.error('Missing metadata in checkout session')
                    break
                }

                const plan = PLANS[planType as keyof typeof PLANS]
                if (!plan || planType === 'free') break

                if (planType === 'pro_lifetime') {
                    // One-time payment: update subscription to lifetime
                    await supabase
                        .from('subscriptions')
                        .upsert({
                            user_id: userId,
                            stripe_customer_id: session.customer as string,
                            plan_type: 'pro_lifetime',
                            status: 'active',
                            storage_limit_bytes: plan.storageLimit,
                        })

                    // Record payment
                    await supabase
                        .from('payments')
                        .insert({
                            user_id: userId,
                            stripe_payment_intent_id: session.payment_intent as string,
                            amount: plan.price,
                            currency: 'usd',
                            status: 'succeeded',
                            plan_type: planType,
                            description: 'Lifetime Launch Special - 1TB Storage',
                        })
                } else if (planType === 'pro_monthly') {
                    // Subscription: update with subscription ID
                    await supabase
                        .from('subscriptions')
                        .upsert({
                            user_id: userId,
                            stripe_customer_id: session.customer as string,
                            stripe_subscription_id: session.subscription as string,
                            plan_type: 'pro_monthly',
                            status: 'active',
                            storage_limit_bytes: plan.storageLimit,
                        })
                }
                break
            }

            case 'invoice.payment_succeeded': {
                const invoice = event.data.object
                // In newer Stripe SDK, subscription is accessed via parent.subscription_details
                const subscriptionId = invoice.parent?.subscription_details?.subscription
                    ? String(invoice.parent.subscription_details.subscription)
                    : null

                if (subscriptionId) {
                    // Find user by subscription ID and record payment
                    const { data: sub } = await supabase
                        .from('subscriptions')
                        .select('user_id')
                        .eq('stripe_subscription_id', subscriptionId)
                        .single()

                    if (sub) {
                        await supabase
                            .from('payments')
                            .insert({
                                user_id: sub.user_id,
                                stripe_invoice_id: invoice.id,
                                amount: invoice.amount_paid || 0,
                                currency: invoice.currency || 'usd',
                                status: 'succeeded',
                                plan_type: 'pro_monthly',
                                description: 'Pro Monthly Subscription',
                            })
                    }
                }
                break
            }

            case 'customer.subscription.updated': {
                const subscription = event.data.object
                const { data: sub } = await supabase
                    .from('subscriptions')
                    .select('user_id')
                    .eq('stripe_subscription_id', subscription.id)
                    .single()

                if (sub) {
                    const status = subscription.status === 'active' ? 'active'
                        : subscription.status === 'past_due' ? 'past_due'
                        : subscription.status === 'canceled' ? 'canceled'
                        : 'incomplete'

                    await supabase
                        .from('subscriptions')
                        .update({
                            status,
                            current_period_start: subscription.billing_cycle_anchor
                                ? new Date(subscription.billing_cycle_anchor * 1000).toISOString()
                                : null,
                            current_period_end: subscription.cancel_at
                                ? new Date(subscription.cancel_at * 1000).toISOString()
                                : null,
                        })
                        .eq('stripe_subscription_id', subscription.id)
                }
                break
            }

            case 'customer.subscription.deleted': {
                const subscription = event.data.object

                // Downgrade to free plan
                await supabase
                    .from('subscriptions')
                    .update({
                        plan_type: 'free',
                        status: 'canceled',
                        stripe_subscription_id: null,
                        storage_limit_bytes: PLANS.free.storageLimit,
                    })
                    .eq('stripe_subscription_id', subscription.id)
                break
            }

            default:
                // Unhandled event type
                break
        }
    } catch (error) {
        console.error('Webhook processing error:', error)
        return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
    }

    return NextResponse.json({ received: true })
}
