# Testing NextGen-Vault

## Overview
NextGen-Vault is a Next.js 16 app with Supabase backend, Stripe payments, and server-side AES-256-GCM encryption. The browser does not query vault tables or storage. Testing requires understanding auth middleware behavior and environment variable dependencies.

## Devin Secrets Needed
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (for server-side operations)
- `STRIPE_SECRET_KEY` — Stripe secret key (test mode)
- `STRIPE_WEBHOOK_SECRET` — Stripe webhook signing secret
- `STRIPE_PRO_MONTHLY_PRICE_ID` — Stripe Price ID for $9.99/mo plan
- `STRIPE_PRO_LIFETIME_PRICE_ID` — Stripe Price ID for $59 lifetime plan
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — Stripe publishable key
- `VAULT_ENCRYPTION_KEY` — 32-byte base64 key used only on the server to wrap file keys and encrypt Memories passwords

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
| Reset password | `/reset-password` | No |
| Update password | `/update-password` | The page loads without a session and asks for a new link. The new-password form needs the recovery session. |
| Dashboard | `/dashboard` | Yes |
| Billing | `/dashboard/billing` | Yes |
| Files | `/dashboard/files` | Yes |
| Settings | `/dashboard/settings` | Yes |

## Auth Middleware

**Important:** The middleware file MUST be at `src/middleware.ts` (not the project root). Next.js silently ignores `middleware.ts` at the root when the project uses a `src/` directory structure. If auth redirects stop working, check the file location first.

The middleware (`src/middleware.ts` → `src/lib/supabase/middleware.ts`) redirects:
- Unauthenticated users on `/dashboard/*` → `/login`
- Authenticated users on `/login` or `/signup` → `/dashboard`
- `/reset-password` and `/update-password` are not redirected. A signed-in recovery session must be able to open `/update-password`.

The `getUser()` call is wrapped in try-catch — any error is treated as unauthenticated. This is intentional fail-closed behavior.

To verify the auth redirect is working, use curl:
```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/dashboard
# Should return 307 (redirect) without auth cookies
```

**Note:** Next.js 16 shows a deprecation warning: `The "middleware" file convention is deprecated. Please use "proxy" instead.` The middleware still works but may need migration to the `proxy` convention in a future Next.js version.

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

The signup form uses Zod server-side validation (`src/lib/auth/credentials.ts`, applied in `src/app/auth/actions.ts`). Password requirements match Supabase’s strong-password policy:
- Minimum 10 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one symbol (for example `!` or `#`)

Validation errors display as human-readable messages separated by ". " (e.g., "Password must be at least 10 characters. Password must contain at least one uppercase letter."). If errors appear as raw JSON, check that `parsed.error.issues.map((issue) => issue.message).join('. ')` is being used instead of `parsed.error.message`.

Browser HTML5 validation (required fields, email format, minlength) fires before Zod server-side validation. To test Zod specifically, provide a value that passes HTML5 validation but fails Zod (for example, 10 lowercase letters such as "abcdefghij").

Login and signup map Supabase `email_not_confirmed` to a confirmation message and `weak_password` to the password rule. Other login failures stay "Invalid email or password". A successful signup with no session shows the check-email screen; a session redirects to `/dashboard`.

A failed sign-in keeps the email in the field and shows `result.error` in the red box above the form. The root layout mounts Sonner's `<Toaster richColors position="top-center" />` so dashboard toasts still appear. `style-src 'self' 'unsafe-inline'` in `vercel.json` covers the toaster's inline styles. When the message is the unconfirmed-email message, the box links to `/auth/auth-code-error` (with the email when it is present) so the visitor can resend the confirmation.

## Password reset

- `/reset-password` posts an email to `requestPasswordReset`. That action calls `supabase.auth.resetPasswordForEmail` with `redirectTo` set to `{origin}/auth/callback?next=/update-password`. The origin comes from the same `requestOrigin` helper as signup.
- Success, and any auth response that would reveal whether the address exists, shows: "If an account exists for that email, we sent a reset link." Rate limits say to wait a minute. A failed request to the auth service says the link could not be sent.
- `/auth/callback` still exchanges the code. `next` is accepted only when `safeNextPath` says it is a relative path with a single leading slash. `//`, backslashes, and protocols fall back to `/dashboard`. Signup confirmation and invites omit `next` and still land on `/dashboard`.
- `/update-password` calls `getUser()`. With no session it shows a message and a link to `/reset-password`. With a session, the form uses `signupPasswordSchema` (minimum 10, upper, lower, number, symbol) plus a confirm field, then `supabase.auth.updateUser({ password })`. Errors stay in the red box. Success redirects to `/dashboard`.
- Supabase Auth URL Configuration must allow the site callback, including the `next` query (for example `https://www.nextgen-vault.com/**` or the exact `/auth/callback` URL). The Reset Password email template should keep the default `{{ .ConfirmationURL }}`.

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
