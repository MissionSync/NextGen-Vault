import { createBrowserClient } from '@supabase/ssr'

/**
 * Browser Supabase client.
 * Vault files, passwords, beneficiaries, and activity are not queried from here.
 * Those operations go through server actions that keep key material on the server.
 */
export function createClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    if (!url || !key) {
        // During build/prerendering, env vars may not be available.
        // Use placeholder values so static generation can proceed;
        // actual API calls will fail gracefully at runtime.
        if (typeof window === 'undefined') {
            return createBrowserClient(
                'https://placeholder.supabase.co',
                'placeholder-key'
            )
        }
        throw new Error('Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set')
    }

    return createBrowserClient(url, key)
}
