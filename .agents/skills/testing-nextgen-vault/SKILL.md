# Testing NextGen-Vault

## Overview
NextGen-Vault is a Next.js 16 app with Supabase backend, Stripe payments, and client-side AES-256-GCM encryption. Testing requires understanding auth middleware behavior and environment variable dependencies.

## Devin Secrets Needed
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (for server-side operations)
- `STRIPE_SECRET_KEY` — Stripe secret key (test mode)
- `STRIPE_WEBHOOK_SECRET` — Stripe webhook signing secret
- `STRIPE_PRO_MONTHLY_PRICE_ID` — Stripe Price ID for $9.99/mo plan
- `STRIPE_PRO_LIFETIME_PRICE_ID` — Stripe Price ID for $59 lifetime plan
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — Stripe publishable key

## Running Locally

```bash
# Install dependencies
npm install

# Create .env.local with required env vars (see above)
# Start dev server
npm run dev
```

The dev server runs on port 3000 (or 3001 if 3000 is occupied). If you get a lock error, kill existing processes and remove the lock file:
```bash
pkill -f "next dev"; rm -f .next/dev/lock; npm run dev
```

## Key Pages to Test

| Page | Path | Auth Required |
|------|------|---------------|
| Landing | `/` | No |
| Login | `/login` | No |
| Signup | `/signup` | No |
| Dashboard | `/dashboard` | Yes |
| Billing | `/dashboard/billing` | Yes |
| Files | `/dashboard/files` | Yes |
| Settings | `/dashboard/settings` | Yes |

## Auth Middleware

The middleware at `src/lib/supabase/middleware.ts` redirects:
- Unauthenticated users on `/dashboard/*` → `/login`
- Authenticated users on `/login` or `/signup` → `/dashboard`

### Known Issue: Auth Redirect May Not Work Locally
Even with real Supabase credentials, the auth middleware may NOT redirect unauthenticated users when testing locally. The `getUser()` call appears to silently error (rather than returning `{data: {user: null}}`) when no auth cookies are present in the browser. This means dashboard pages are accessible without login locally.

This behavior may differ on Vercel where the Supabase SSR client behaves differently. Verify auth redirect behavior on the production/preview deployment if auth protection is critical.

If you need to test dashboard pages, you can access them directly without needing to disable the middleware.

## Vercel Preview

The Vercel preview URL might have deployment protection enabled (returns 401). If you can't access the preview:
1. Test locally instead
2. Ask the user to disable deployment protection for preview URLs
3. Security headers (CSP, HSTS) configured in `vercel.json` only apply on Vercel, not locally

## Billing Page Testing

The billing page at `/dashboard/billing` shows:
- Current Plan card (Free: 5GB, Pro Monthly: 50GB, Pro Lifetime: 1TB)
- Upgrade cards for free users with pricing and CTA buttons
- Subscribe Now (monthly) and Get Lifetime Access (lifetime) buttons
- Stripe checkout requires `STRIPE_SECRET_KEY` and price IDs to function
- Clicking Subscribe Now/Get Lifetime Access sends POST to `/api/stripe/checkout` — returns 401 without an authenticated session (expected behavior)

## Signup Form Validation

The signup form uses Zod server-side validation (`src/app/auth/actions.ts`). Password requirements:
- Minimum 8 characters
- At least one uppercase letter
- At least one number

**Known Issue:** Validation errors may display as raw Zod JSON objects instead of formatted user-friendly messages. The validation itself works correctly — the error display formatting may need improvement.

Browser HTML5 validation (required fields, email format, minlength) fires before Zod server-side validation. To test Zod specifically, provide values that pass HTML5 validation but fail Zod (e.g., a 6-char all-lowercase password).

## Stripe Integration

- API routes: `/api/stripe/checkout`, `/api/stripe/webhook`, `/api/stripe/portal`
- Without `STRIPE_SECRET_KEY`, the server logs "STRIPE_SECRET_KEY is not set. Payment features will not work."
- Full checkout flow testing requires Stripe test mode keys and the subscriptions database table
- Stripe API version: `2026-03-25.dahlia`

## Build & Lint

```bash
npm run lint    # ESLint
npm run build   # Next.js production build
```

Note: The Supabase client in `src/lib/supabase/client.ts` uses placeholder values during SSR/build when env vars are missing. This prevents build failures but means runtime behavior differs from build behavior.
