import Stripe from 'stripe'

const stripeSecretKey = process.env.STRIPE_SECRET_KEY

if (!stripeSecretKey) {
    console.warn('STRIPE_SECRET_KEY is not set. Payment features will not work.')
}

export const stripe = stripeSecretKey
    ? new Stripe(stripeSecretKey, {
        apiVersion: '2026-10-28.endive',
        typescript: true,
    })
    : null

export const PLANS = {
    free: {
        name: 'Free',
        storageLimit: 5 * 1024 * 1024 * 1024, // 5GB
        storageLimitLabel: '5 GB',
        price: 0,
    },
    pro_monthly: {
        name: 'Pro Monthly',
        storageLimit: 50 * 1024 * 1024 * 1024, // 50GB
        storageLimitLabel: '50 GB',
        price: 999, // $9.99 in cents
        priceLabel: '$9.99/mo',
        stripePriceId: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || '',
    },
    pro_lifetime: {
        name: 'Lifetime Launch Special',
        storageLimit: 1024 * 1024 * 1024 * 1024, // 1TB
        storageLimitLabel: '1 TB',
        price: 5900, // $59 in cents
        priceLabel: '$59 one-time',
        stripePriceId: process.env.STRIPE_PRO_LIFETIME_PRICE_ID || '',
    },
} as const

export type PlanType = keyof typeof PLANS
