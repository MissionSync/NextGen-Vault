# NextGen Vault — internal setup

Team-only guide for this private repository. Do not publish it. Values belong in the team's secret store, never in git.

The application lives at the repository root (`package.json`, `src/`, `database/`). There is no `web/` subdirectory, and the old `yourusername/legacy-vault` clone URL is not this repository.

Security reports go to support@nextgen-vault.com. Do not open public issues for them.

## Prerequisites

- Node.js 20.9 or newer. Next.js 16 requires it. CI uses Node.js 22.
- npm
- A Supabase project
- Git access to this private repository

## Install and run

From the repository root:

```bash
npm install
cp env.example .env.local
npm run dev
```

Open http://localhost:3000.

`env.example` is the template to copy. It lists Supabase, the encryption key, Stripe, the app URL, and SMTP. `.env.example` only repeats the SMTP notes. `.env.local` matches `.env*` and must stay uncommitted.

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

CI runs lint, typecheck, test, and build.

## Environment variables

Fill `.env.local` from the team's secret store. Put the same variables on the host (Vercel) and redeploy. Generate the encryption key with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

| Name | Role |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `NEXT_PUBLIC_APP_URL` | Public app origin. Local default is `http://localhost:3000` |
| `VAULT_ENCRYPTION_KEY` | 32-byte key, base64. Server only. Wraps file keys and encrypts Memories passwords. The browser never receives it |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role. Required for Stripe webhooks and `scripts/create-firm.ts`. Never send it to the browser |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `STRIPE_PRO_MONTHLY_PRICE_ID` | Pro monthly price |
| `STRIPE_PRO_LIFETIME_PRICE_ID` | Pro lifetime price |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key |
| `SMTP_HOST` | Defaults to `smtp.protonmail.ch` when omitted |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (implicit TLS) |
| `SMTP_USER` | Address paired with the SMTP token |
| `SMTP_PASSWORD` | Proton SMTP token, not the mailbox password |
| `VAULT_EMAIL_FROM` | From header. Same address as `SMTP_USER`, or an alias on that domain. Example shape: `NextGen Vault <notifications@example.com>` |
| `NEXT_PUBLIC_FIRM_DEMO_URL` | Optional. When set, the firm page links here as "Book a 20-minute demo". When unset, the link is a mailto to support@nextgen-vault.com |

## Email (SMTP)

Invitation email uses Proton Mail SMTP submission. A paid Proton plan with a custom domain is required.

In Proton, open Settings > All settings > IMAP/SMTP > SMTP tokens and generate a token for the sending address. Then set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `VAULT_EMAIL_FROM` as in the table above.

`SMTP_USER` is the address paired with the token. `SMTP_PASSWORD` is that SMTP token, not the mailbox password. `VAULT_EMAIL_FROM` must be the same address or an alias on the token's domain. Port 587 uses STARTTLS; set `SMTP_PORT=465` for implicit TLS. Leave the token out of git. If SMTP is not configured, the server logs the missing setting names and invitation email fails gracefully.

Production Supabase Auth should keep the email provider on and require email confirmation. Auth templates (confirm signup, invite, magic link, email change, password reset) are edited in the Supabase dashboard under Authentication.

## Database

In the Supabase SQL editor, run these files in order. They live in `database/` at the repository root (not under a `web/` directory). Later files are safe to re-run; do not skip them on a database that only has the original core schema.

1. `database/supabase-schema.sql` — `files`, `beneficiaries`, `file_permissions`, `activity_log`
2. `database/beneficiary-updates.sql` — `legacy_settings`, `vault_access_grants`, beneficiary linking
3. `database/passwords-schema.sql` — `passwords` (Memories)
4. `database/subscriptions-schema.sql` — `subscriptions`, `payments`
5. `database/fix-signup-trigger.sql` — signup trigger and single-use invite tokens. This does not activate every beneficiary with the same email
6. `database/storage-policies.sql` — private `vault-files` bucket and owner object policies
7. `database/restore-security.sql` — re-enables row-level security, keeps `vault-files` private, and limits object paths to `{userId}/{fileId}`
8. `database/firms-schema.sql` — `firms`, `firm_members`, `firm_clients`. No self-serve firm signup
9. `database/firm-invites.sql` — apply after `firms-schema.sql`. Adds `firm_audit_log` and client invitations
10. `database/firm-branding.sql` — apply after `firm-invites.sql`. Public `firm-assets` bucket for logos
11. `database/vault-export.sql` — apply after `restore-security.sql`. Owner export secret, private `vault-exports` bucket, and `export_reauth_attempts`

`restore-security.sql` keeps row-level security on. Do not run any script that disables row-level security.

After the core files, Table Editor should include `files`, `beneficiaries`, `file_permissions`, `activity_log`, `legacy_settings`, and `passwords`. Firm, billing, grant, and export tables come from the later files.

Provision a pilot firm with the service role, not with a public signup:

```bash
npx tsx scripts/create-firm.ts --name "Smith Law" --slug smith-law --owner-email owner@example.com
```

That command needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. It does not print those values.

## Storage

### `vault-files` (private)

User uploads. `database/storage-policies.sql` and `database/restore-security.sql` create or update this bucket and force it private. Object names are `{userId}/{fileId}`. The first folder must be the authenticated user's id.

If you create it in the dashboard instead, use the name `vault-files`, leave it private, allow the types you need, and set the file size limit to 50 MiB (`src/lib/vault/policy.ts` rejects larger uploads). Then run `database/storage-policies.sql` if `restore-security.sql` has not already created the policies. Do not add public policies. Both scripts drop the old "Dev: Allow all …" policies.

### `firm-assets` (public read)

Created by `database/firm-branding.sql`. Logos only (`image/png`, `image/jpeg`, `image/webp`), capped at 512 KiB. Public read is limited to this bucket.

### `vault-exports` (private)

Created by `database/vault-export.sql`. Holds a finished export zip. The API returns a short-lived signed URL, not the zip bytes. The bucket size limit matches `MAX_EXPORT_BYTES` in `src/lib/vault/export-delivery.ts` (48 MiB, under the 50 MiB free-plan upload cap). Object names are `{userId}/{exportId}.zip`.

## Encryption and upload flow

Files and Memories passwords are encrypted on the server with AES-256-GCM before they are stored. `VAULT_ENCRYPTION_KEY` never goes to the browser. Per-file keys are wrapped with that master key before they are stored. A wrapped value is not a key the browser can use. API responses omit key material. Download decrypts on the server and returns the file bytes only.

Upload path:

1. The browser sends the file to a server action.
2. The server checks type, size (50 MiB max), and the plan storage limit.
3. The server encrypts the file and stores it at `{userId}/{fileId}` in `vault-files`.
4. The wrapped key stays in the database and is not returned to the browser.

Row Level Security stays on. The anon key cannot read vault tables. Actions are written to `activity_log`.

HTTPS is required in production. `vercel.json` sets nosniff, frame denial, a referrer policy, a permissions policy, HSTS, and a content security policy.

## Deployment

Host on Vercel. DNS for `nextgen-vault.com` is on Cloudflare.

1. Push the branch you intend to deploy.
2. Import this GitHub repository at [vercel.com/new](https://vercel.com/new). The project root is the repository root, not a `web/` directory.
3. Add every variable from the table above for Production (and Preview, if previews should talk to a real project). Redeploy after changing them.
4. Add `nextgen-vault.com` in the Vercel project, point Cloudflare DNS at Vercel, and turn on SSL.

`docs/PRODUCTION-DEPLOYMENT.md` is the longer checklist (production Supabase project, auth email confirmation, CLI deploy). It still mentions a `web/` directory and an old local path in places. Ignore those paths and run from this repository root. `docs/guides/DEPLOYMENT-QUICK-START.md` is a shorter companion and may use the same old paths.

## Troubleshooting

- **"Access to file is blocked by gitignore"** when opening `.env.local` is expected. The variables are local.
- **Upload fails with a database error.** Run the migrations above in order, including `database/supabase-schema.sql`.
- **"Bucket not found."** Apply `database/storage-policies.sql` or create a private `vault-files` bucket, then apply the policies.
- **Connection errors.** Check `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
- **Invitation email does not send.** SMTP is missing or invalid. The server log names the setting (`SMTP_USER`, `SMTP_PASSWORD`, `VAULT_EMAIL_FROM`, or `SMTP_PORT`) and does not print the token. Fix the value, put it on Vercel, and redeploy.
- **Firm demo button says "Email us for a demo".** `NEXT_PUBLIC_FIRM_DEMO_URL` is unset. That fallback is intentional.
