import { createClient } from '@/lib/supabase/client'
import { PLANS, PlanType } from './server'

export interface UserSubscription {
    plan_type: PlanType
    status: string
    storage_limit_bytes: number
    stripe_customer_id: string | null
    stripe_subscription_id: string | null
    current_period_end: string | null
}

/**
 * Get the current user's subscription info
 */
export async function getUserSubscription(): Promise<UserSubscription> {
    const supabase = createClient()

    const { data, error } = await supabase
        .from('subscriptions')
        .select('plan_type, status, storage_limit_bytes, stripe_customer_id, stripe_subscription_id, current_period_end')
        .single()

    if (error || !data) {
        // Return free plan defaults if no subscription record exists
        return {
            plan_type: 'free',
            status: 'active',
            storage_limit_bytes: PLANS.free.storageLimit,
            stripe_customer_id: null,
            stripe_subscription_id: null,
            current_period_end: null,
        }
    }

    return data as UserSubscription
}

/**
 * Get the plan details for a given plan type
 */
export function getPlanDetails(planType: PlanType) {
    return PLANS[planType] || PLANS.free
}
