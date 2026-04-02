import { loadStripe } from '@stripe/stripe-js'

const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

let stripePromise: ReturnType<typeof loadStripe> | null = null

export function getStripe() {
    if (!stripePublishableKey) {
        console.warn('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set')
        return null
    }

    if (!stripePromise) {
        stripePromise = loadStripe(stripePublishableKey)
    }

    return stripePromise
}
