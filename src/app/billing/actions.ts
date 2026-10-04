'use server'

import { PLANS, type PlanType } from '@/lib/stripe/server'
import { requireUser } from '@/lib/vault/session'

export interface UserSubscription {
    plan_type: PlanType
    status: string
    storage_limit_bytes: number
    stripe_customer_id: string | null
    stripe_subscription_id: string | null
    current_period_end: string | null
}

export async function getUserSubscription(): Promise<UserSubscription> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('subscriptions')
        .select('plan_type, status, storage_limit_bytes, stripe_customer_id, stripe_subscription_id, current_period_end')
        .eq('user_id', user.id)
        .maybeSingle()

    if (error || !data) {
        return {
            plan_type: 'free',
            status: 'active',
            storage_limit_bytes: PLANS.free.storageLimit,
            stripe_customer_id: null,
            stripe_subscription_id: null,
            current_period_end: null,
        }
    }

    const planType = data.plan_type === 'pro_monthly' || data.plan_type === 'pro_lifetime'
        ? data.plan_type
        : 'free'

    return {
        plan_type: planType,
        status: String(data.status),
        storage_limit_bytes: Number(data.storage_limit_bytes) || PLANS.free.storageLimit,
        stripe_customer_id: data.stripe_customer_id,
        stripe_subscription_id: data.stripe_subscription_id,
        current_period_end: data.current_period_end,
    }
}
