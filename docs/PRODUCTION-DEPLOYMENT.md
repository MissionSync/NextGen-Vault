# Production Deployment Guide - Legacy Vault

**Domain**: nextgen-vault.com  
**Platform**: Vercel (Recommended) or Netlify  
**DNS**: Cloudflare

---

## 📋 Pre-Deployment Checklist

### ✅ Completed

- [x] All features tested and working
- [x] No critical bugs
- [x] Database schema deployed
- [x] Domain purchased (nextgen-vault.com)

### 🔄 To Complete

- [ ] Production Supabase project setup
- [ ] Environment variables configured
- [ ] Vercel deployment
- [ ] Cloudflare DNS configuration
- [ ] SSL/HTTPS enabled
- [ ] Email verification enabled

---

## 🗄️ Step 1: Production Supabase Setup

### 1.1 Create Production Project

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Click **"New Project"**
3. Fill in details:
   - **Name**: `Legacy Vault Production`
   - **Database Password**: Generate a strong password (save it!)
   - **Region**: Choose closest to your users (e.g., `us-east-1`)
   - **Pricing Plan**: Free tier is fine to start
4. Click **"Create new project"**
5. Wait for project to initialize (~2 minutes)

### 1.2 Run Database Migrations

Once your project is ready:

1. Go to **SQL Editor** in Supabase Dashboard
2. Run these SQL files **in order**:

**File 1: `supabase-schema.sql`**

```sql
-- Copy and paste the entire contents of web/supabase-schema.sql
-- This creates: files, beneficiaries, file_permissions, activity_log tables
```

**File 2: `beneficiary-updates.sql`**

```sql
-- Copy and paste the entire contents of web/beneficiary-updates.sql
-- This adds: legacy_settings table and beneficiary linking
```

**File 3: `passwords-schema.sql`**

```sql
-- Copy and paste the entire contents of web/passwords-schema.sql
-- This creates: passwords table for Memories feature
```

**File 4: `subscriptions-schema.sql`**

```sql
-- Copy and paste the entire contents of database/subscriptions-schema.sql
```

**File 5: `fix-signup-trigger.sql`**

```sql
-- Copy and paste the entire contents of database/fix-signup-trigger.sql
-- Single-use invite tokens. This does not activate every beneficiary with the same email.
```

**File 6: `storage-policies.sql` and `restore-security.sql`**

```sql
-- Copy and paste database/storage-policies.sql, then database/restore-security.sql.
-- Keep the vault-files bucket private. Do not disable row-level security.
```

3.Verify all tables are created:

- Go to **Table Editor**
- You should see: `files`, `beneficiaries`, `file_permissions`, `activity_log`, `legacy_settings`, `passwords`

### 1.3 Create Storage Bucket

1. Go to **Storage** in Supabase Dashboard
2. Click **"Create a new bucket"**
3. Fill in:
   - **Name**: `vault-files`
   - **Public**: ❌ **OFF** (keep private)
   - **File size limit**: 50 MB (or higher if needed)
4. Click **"Create bucket"**

### 1.4 Configure Storage Policies

1. Click on the `vault-files` bucket
2. Go to **Policies** tab
3. Click **"New Policy"**
4. Add these policies:

#### Policy 1: Upload

```sql
CREATE POLICY "Users can upload their own files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);
```

#### Policy 2: Download

```sql
CREATE POLICY "Users can view their own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);
```

#### Policy 3: Delete

```sql
CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);
```

### 1.5 Configure Email Settings

1. Go to **Authentication** → **Providers** → **Email**
2. **Enable Email Provider**: ✅ ON
3. **Confirm email**: ✅ **ON** (Enable this for production!)
4. **Secure email change**: ✅ ON
5. Click **"Save"**

### 1.6 Customize Email Templates (Optional but Recommended)

1. Go to **Authentication** → **Email Templates**
2. Customize these templates:
   - **Confirm signup**: Welcome message
   - **Invite user**: Beneficiary invitation
   - **Magic Link**: Login link
   - **Change Email Address**: Email change confirmation
   - **Reset Password**: Password reset

**Example Confirm Signup Template:**

```html
<h2>Welcome to Legacy Vault!</h2>
<p>Thank you for signing up. Click the link below to confirm your email:</p>
<p><a href="{{ .ConfirmationURL }}">Confirm your email</a></p>
<p>This link expires in 24 hours.</p>
```

### 1.7 Get Production Credentials

1. Go to **Settings** → **API**
2. Copy these values (you'll need them for Vercel):
   - **Project URL**: `https://xxxxx.supabase.co`
   - **anon public key**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - **service_role key**: (Keep this secret!)

---

## 🚀 Step 2: Deploy to Vercel

### 2.1 Install Vercel CLI (if not already installed)

```bash
npm install -g vercel
```

### 2.2 Login to Vercel

```bash
vercel login
```

### 2.3 Deploy from Project Directory

```bash
cd /home/cdo/.gemini/antigravity/scratch/legacy-vault/web
vercel
```

**Follow the prompts:**

- Set up and deploy? **Y**
- Which scope? Select your account
- Link to existing project? **N**
- What's your project's name? **legacy-vault** (or `nextgen-vault`)
- In which directory is your code located? **./** (current directory)
- Want to override settings? **N**

Vercel will:

1. Build your Next.js app
2. Deploy to a preview URL
3. Give you a URL like: `https://legacy-vault-xxxxx.vercel.app`

### 2.4 Add Environment Variables to Vercel

#### Option A: Via Vercel Dashboard

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Select your project
3. Go to **Settings** → **Environment Variables**
4. Add these variables:

| Name | Value | Environment |
|------|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your production Supabase URL | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your production anon key | Production, Preview, Development |

#### Option B: Via CLI

```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
# Paste your production Supabase URL

vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
# Paste your production anon key
```

### 2.5 Redeploy with Environment Variables

```bash
vercel --prod
```

This will deploy to production with your environment variables.

---

## 🌐 Step 3: Configure Custom Domain (Cloudflare + Vercel)

### 3.1 Add Domain to Vercel

1. Go to your project in [Vercel Dashboard](https://vercel.com/dashboard)
2. Go to **Settings** → **Domains**
3. Click **"Add"**
4. Enter: `nextgen-vault.com`
5. Click **"Add"**
6. Vercel will show you DNS records to add

**You'll see something like:**

```bash
Type: A
Name: @
Value: 76.76.21.21

Type: CNAME
Name: www
Value: cname.vercel-dns.com
```

### 3.2 Configure DNS in Cloudflare

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Select your domain: **nextgen-vault.com**
3. Go to **DNS** → **Records**
4. **Delete any existing A or CNAME records** for `@` and `www`
5. Add the records Vercel provided:

#### Record 1: Root Domain

- **Type**: A
- **Name**: `@`
- **IPv4 address**: `76.76.21.21` (from Vercel)
- **Proxy status**: ☁️ **Proxied** (Orange cloud)
- **TTL**: Auto

#### Record 2: WWW Subdomain

- **Type**: CNAME
- **Name**: `www`
- **Target**: `cname.vercel-dns.com` (from Vercel)
- **Proxy status**: ☁️ **Proxied** (Orange cloud)
- **TTL**: Auto

6.Click **"Save"**

### 3.3 Configure SSL in Cloudflare

1. Go to **SSL/TLS** in Cloudflare
2. Set **SSL/TLS encryption mode** to: **Full (strict)**
3. Go to **SSL/TLS** → **Edge Certificates**
4. Enable these:
   - ✅ **Always Use HTTPS**: ON
   - ✅ **Automatic HTTPS Rewrites**: ON
   - ✅ **Minimum TLS Version**: TLS 1.2
   - ✅ **Opportunistic Encryption**: ON
   - ✅ **TLS 1.3**: ON

### 3.4 Wait for DNS Propagation

- DNS changes can take **5 minutes to 48 hours**
- Usually takes **10-30 minutes** with Cloudflare
- Check status in Vercel Dashboard → Domains

### 3.5 Verify Domain is Working

Once DNS propagates:

1. Visit: `https://nextgen-vault.com`
2. Verify SSL certificate is valid (🔒 in browser)
3. Test signup and login
4. Upload a test file

---

## 🔒 Step 4: Security Hardening

### 4.1 Configure Supabase Site URL

1. Go to Supabase Dashboard → **Authentication** → **URL Configuration**
2. Set **Site URL**: `https://nextgen-vault.com`
3. Add **Redirect URLs**:
   - `https://nextgen-vault.com/**`
   - `https://www.nextgen-vault.com/**`
4. Click **"Save"**

### 4.2 Enable Rate Limiting in Supabase

1. Go to **Settings** → **API**
2. Configure rate limits:
   - **Anonymous requests**: 100/hour
   - **Authenticated requests**: 1000/hour

### 4.3 Configure Cloudflare Security

1. Go to **Security** → **WAF**
2. Enable **Managed Rules**
3. Go to **Security** → **Settings**
4. Set **Security Level**: Medium or High
5. Enable **Bot Fight Mode**: ON

### 4.4 Add Security Headers (Vercel)

Create `vercel.json` in your project root:

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-XSS-Protection",
          "value": "1; mode=block"
        },
        {
          "key": "Referrer-Policy",
          "value": "strict-origin-when-cross-origin"
        },
        {
          "key": "Permissions-Policy",
          "value": "camera=(), microphone=(), geolocation=()"
        }
      ]
    }
  ]
}
```

Redeploy:

```bash
vercel --prod
```

---

## 📧 Step 5: Email Configuration (Proton Mail SMTP)

Beneficiary and firm invitations are sent with Nodemailer over Proton Mail SMTP submission. This needs a paid Proton plan with a custom domain.

### 5.1 Create an SMTP token

1. Sign in to Proton Mail and open Settings > All settings > IMAP/SMTP > SMTP tokens.
2. Generate a token. Name it for this app (for example `NextGen Vault`), and pair it with the custom-domain address that should send mail.
3. Copy the address and the SMTP token. The mailbox password does not work for SMTP, and Proton shows the token only once.

Submission settings: host `smtp.protonmail.ch`, port `587` with STARTTLS (or port `465` with implicit TLS). See [Proton's SMTP submission guide](https://proton.me/support/smtp-submission).

### 5.2 Add the variables in Vercel and redeploy

`VAULT_EMAIL_FROM` is the From header. It must be the token's address or an alias on that domain.

```bash
vercel env add SMTP_HOST          # smtp.protonmail.ch
vercel env add SMTP_PORT          # 587
vercel env add SMTP_USER          # the Proton address paired with the token
vercel env add SMTP_PASSWORD      # the SMTP token
vercel env add VAULT_EMAIL_FROM   # NextGen Vault <notifications@nextgen-vault.com>
```

Redeploy after the variables are saved. If they are missing, the server logs that SMTP is not configured and the invitation is not sent. The SMTP token is never written to logs.

---

## 🧪 Step 6: Production Testing

### 6.1 Test Checklist

Visit `https://nextgen-vault.com` and test:

- [ ] **Signup**: Create a new account
- [ ] **Email Verification**: Check email and verify
- [ ] **Login**: Log in with verified account
- [ ] **Upload File**: Upload a test file
- [ ] **Download File**: Download and verify decryption
- [ ] **Delete File**: Delete a file
- [ ] **Add Beneficiary**: Add a test beneficiary
- [ ] **Send Invitation**: Send invitation email
- [ ] **Add Password**: Add a password in Memories
- [ ] **View Activity**: Check activity log
- [ ] **View Storage**: Check storage stats
- [ ] **Logout**: Log out successfully

### 6.2 Performance Testing

1. Test page load speed: [PageSpeed Insights](https://pagespeed.web.dev/)
2. Test SSL: [SSL Labs](https://www.ssllabs.com/ssltest/)
3. Test security headers: [Security Headers](https://securityheaders.com/)

---

## 📊 Step 7: Monitoring & Analytics

### 7.1 Set up Vercel Analytics

1. Go to Vercel Dashboard → Your Project
2. Go to **Analytics** tab
3. Enable **Web Analytics**
4. Add this to your `layout.tsx`:

```tsx
import { Analytics } from '@vercel/analytics/react'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```

### 7.2 Set up Error Tracking (Optional - Sentry)

```bash
npm install @sentry/nextjs
npx @sentry/wizard@latest -i nextjs
```

Follow the wizard to configure Sentry.

### 7.3 Monitor Supabase

1. Go to Supabase Dashboard → **Reports**
2. Monitor:
   - Database size
   - API requests
   - Storage usage
   - Active users

---

## 🎯 Step 8: Post-Deployment

### 8.1 Update README

Update your README.md with:

- Production URL: `https://nextgen-vault.com`
- Features list
- Tech stack
- Setup instructions

### 8.2 Create Backup Strategy

1. **Database Backups**:
   - Supabase Pro plan includes daily backups
   - Or set up manual exports weekly

2. **Code Backups**:
   - Push to GitHub (if not already)
   - Enable Vercel Git integration

### 8.3 Set up Monitoring Alerts

1. **Vercel**: Set up deployment notifications
2. **Supabase**: Set up usage alerts
3. **Cloudflare**: Set up security alerts

---

## 🚨 Troubleshooting

### Issue: Domain not resolving

**Solution**:

- Wait 30 minutes for DNS propagation
- Check DNS records in Cloudflare
- Verify records match Vercel's requirements

### Issue: SSL certificate error

**Solution**:

- Ensure Cloudflare SSL mode is "Full (strict)"
- Wait for certificate to provision (~10 minutes)
- Clear browser cache

### Issue: Signup not working

**Solution**:

- Check Supabase Site URL is correct
- Verify email confirmation is enabled
- Check environment variables in Vercel

### Issue: File upload failing

**Solution**:

- Verify storage bucket exists
- Check storage policies are correct
- Verify environment variables

---

## ✅ Final Checklist

Before announcing your launch:

- [ ] Production Supabase project created
- [ ] All database migrations run
- [ ] Storage bucket created with policies
- [ ] Email verification enabled
- [ ] Deployed to Vercel
- [ ] Environment variables configured
- [ ] Custom domain configured (nextgen-vault.com)
- [ ] DNS records added to Cloudflare
- [ ] SSL/HTTPS working
- [ ] All features tested in production
- [ ] Security headers configured
- [ ] Analytics enabled
- [ ] Monitoring set up
- [ ] Backup strategy in place

---

## 🎉 Launch!

Once everything is checked:

1. **Announce on social media**
2. **Share with friends/family**
3. **Monitor for issues**
4. **Gather feedback**
5. **Iterate and improve**

---

**Congratulations! Legacy Vault is now live at <https://nextgen-vault.com!> 🚀**

---

## 📞 Support

If you encounter issues:

- Check Vercel deployment logs
- Check Supabase logs
- Review Cloudflare analytics
- Test in incognito mode
- Clear browser cache

---
