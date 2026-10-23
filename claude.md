# Legacy Vault (NextGen-Vault)

Secure Digital Legacy Management Platform for storing encrypted files,
managing beneficiaries, and preserving digital memories.

## Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, Storage, RLS)
- **Deployment**: Vercel (frontend), Supabase (backend)
- **DNS/CDN**: Cloudflare
- **Email**: Proton Mail SMTP submission (Nodemailer)

## Project Structure

```text
src/
├── app/                    # Next.js App Router pages
│   ├── dashboard/          # Protected dashboard routes
│   ├── auth/               # Auth callback handlers
│   └── api/                # API routes (beneficiary invites)
├── components/             # React components (shadcn/ui based)
├── lib/                    # Utilities (supabase clients, storage, encryption)
└── types/                  # TypeScript interfaces

database/                   # SQL migration files (run in order)
docs/                       # Documentation and guides
```

## Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SMTP_HOST=smtp.protonmail.ch
SMTP_PORT=587
SMTP_USER=notifications@example.com
SMTP_PASSWORD=the-smtp-token
VAULT_EMAIL_FROM=NextGen Vault <notifications@example.com>
```

---

## Deployment Guide

## Prerequisites

- Supabase account with production project created
- Vercel account
- Cloudflare account with domain registered
- Node.js 18+ installed locally

---

## Step 1: Supabase Backend Setup

### 1.1 Create Production Project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard)
2. Click **New Project**
3. Configure:
   - **Name**: `Legacy Vault Production`
   - **Database Password**: Generate and save securely
   - **Region**: Choose closest to your users
4. Wait for project initialization (~2 minutes)

### 1.2 Run Database Migrations

Go to **SQL Editor** and run these files in order from `database/`:

1. `supabase-schema.sql` - Core tables
   (files, beneficiaries, file_permissions, activity_log)
2. `beneficiary-updates.sql` - Legacy settings, invite tokens, and grants
3. `passwords-schema.sql` - Memories/passwords feature
4. `subscriptions-schema.sql` - Plan storage limits
5. `fix-signup-trigger.sql` - Single-use invite acceptance
6. `storage-policies.sql` - Private bucket policies for `{userId}/{fileId}`
7. `restore-security.sql` - Re-enable RLS and hide key columns

Do not disable row-level security. `VAULT_ENCRYPTION_KEY` must be a 32-byte base64 key and stays on the server.

### 1.3 Create Storage Bucket

1. Go to **Storage** → **New Bucket**
2. Configure:
   - **Name**: `vault-files`
   - **Public**: OFF (private)
   - **File size limit**: 50 MB

### 1.4 Configure Authentication

1. Go to **Authentication** → **Providers** → **Email**
2. Enable:
   - Email Provider: ON
   - Confirm email: ON (for production)
   - Secure email change: ON

### 1.5 Get API Credentials

Go to **Settings** → **API** and copy:

- Project URL
- anon public key

---

## Step 2: Deploy to Vercel

### 2.1 Install Vercel CLI

```bash
npm install -g vercel
vercel login
```

### 2.2 Deploy

```bash
cd /Users/myone/NextGen-Vault
vercel
```

Follow prompts:

- Set up and deploy: **Y**
- Link to existing project: **N**
- Project name: **legacy-vault** or **nextgen-vault**

### 2.3 Add Environment Variables

#### Option A: Vercel Dashboard

1. Go to [vercel.com/dashboard](https://vercel.com/dashboard) → Your Project
2. Go to **Settings** → **Environment Variables**
3. Add:
   - `NEXT_PUBLIC_SUPABASE_URL` = Your Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Your Supabase anon key
   - `SMTP_HOST` = `smtp.protonmail.ch`
   - `SMTP_PORT` = `587` (STARTTLS) or `465` (implicit TLS)
   - `SMTP_USER` = Proton address paired with the SMTP token
   - `SMTP_PASSWORD` = Proton SMTP token (not the mailbox password)
   - `VAULT_EMAIL_FROM` = From header; the same address or an alias on that domain

#### Option B: CLI

```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SMTP_HOST
vercel env add SMTP_PORT
vercel env add SMTP_USER
vercel env add SMTP_PASSWORD
vercel env add VAULT_EMAIL_FROM
```

### 2.4 Production Deploy

```bash
vercel --prod
```

---

## Step 3: Cloudflare DNS Configuration

### 3.1 Add Domain to Vercel

1. Vercel Dashboard → Your Project → **Settings** → **Domains**
2. Add your domain (e.g., `nextgen-vault.com`)
3. Vercel will show required DNS records

### 3.2 Configure DNS in Cloudflare

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → Your Domain → **DNS**
2. Delete existing A/CNAME records for `@` and `www`
3. Add records from Vercel:

| Type  | Name | Value                  | Proxy   |
|-------|------|------------------------|---------|
| A     | @    | 76.76.21.21            | Proxied |
| CNAME | www  | cname.vercel-dns.com   | Proxied |

### 3.3 Configure SSL/TLS

1. Go to **SSL/TLS** → Set mode to **Full (strict)**
2. Go to **SSL/TLS** → **Edge Certificates**
3. Enable:
   - Always Use HTTPS: ON
   - Automatic HTTPS Rewrites: ON
   - Minimum TLS Version: TLS 1.2
   - TLS 1.3: ON

---

## Step 4: Configure Supabase URLs

1. Go to Supabase → **Authentication** → **URL Configuration**
2. Set:
   - **Site URL**: `https://your-domain.com`
   - **Redirect URLs**: `https://your-domain.com/**`

---

## Step 5: Verify Deployment

Visit your domain and test:

- [ ] Signup with email verification
- [ ] Login
- [ ] Upload file (encryption working)
- [ ] Download file (decryption working)
- [ ] Add beneficiary
- [ ] Send invitation email
- [ ] Add password in Memories
- [ ] View activity log
- [ ] Check storage stats

---

## Quick Commands

```bash
# Local development
npm run dev

# Build for production
npm run build

# Deploy to Vercel
vercel --prod

# View Vercel logs
vercel logs

# Add environment variable
vercel env add VAR_NAME
```

---

## Security Notes

- Files and passwords are encrypted on the server with AES-256-GCM before they are stored. The browser does not receive key material. This is not client-side encryption.
- Row Level Security (RLS) enforces user data isolation
- Storage bucket is private with RLS policies
- Security headers configured in `vercel.json`

---

## Troubleshooting

**Domain not resolving**: Wait 10-30 minutes for DNS propagation

**Signup failing**: Check Supabase Site URL matches your domain

**File upload failing**: Verify `vault-files` bucket exists with correct policies

**Email not sending**: Check `SMTP_USER`, `SMTP_PASSWORD` (the Proton SMTP token), and `VAULT_EMAIL_FROM`, then redeploy. Proton requires a paid plan with a custom domain. Create the token under Settings > All settings > IMAP/SMTP > SMTP tokens.
