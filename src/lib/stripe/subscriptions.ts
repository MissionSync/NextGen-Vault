import { PLANS, PlanType } from './server'

/**
 * Get the plan details for a given plan type.
 * Subscription rows are read on the server in src/app/billing/actions.ts.
 */
export function getPlanDetails(planType: PlanType) {
    return PLANS[planType] || PLANS.free
}
