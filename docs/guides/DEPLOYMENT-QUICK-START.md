# 🚀 Quick Deployment Reference

## Domain
**nextgen-vault.com** (Cloudflare DNS)

---

## Step-by-Step Deployment

### 1️⃣ Production Supabase (15 minutes)
```
1. Create new project at supabase.com
2. Run SQL files in order:
   - supabase-schema.sql
   - beneficiary-updates.sql
   - passwords-schema.sql
   - subscriptions-schema.sql
   - fix-signup-trigger.sql
   - storage-policies.sql
   - restore-security.sql
3. Create a private storage bucket: "vault-files"
4. Do not disable row-level security
5. Enable email verification
6. Copy URL and anon key
```

### 2️⃣ Deploy to Vercel (10 minutes)
```bash
# Install Vercel CLI
npm install -g vercel

# Login
vercel login

# Deploy
cd /home/cdo/.gemini/antigravity/scratch/legacy-vault/web
./deploy.sh
# Or: vercel --prod

# Add environment variables in Vercel Dashboard:
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 3️⃣ Configure DNS (5 minutes)
```
Cloudflare Dashboard → nextgen-vault.com → DNS

Add records from Vercel:
┌──────┬──────┬─────────────────────┬──────────┐
│ Type │ Name │ Value               │ Proxied  │
├──────┼──────┼─────────────────────┼──────────┤
│ A    │ @    │ 76.76.21.21         │ ☁️ Yes   │
│ CNAME│ www  │ cname.vercel-dns.com│ ☁️ Yes   │
└──────┴──────┴─────────────────────┴──────────┘

Cloudflare → SSL/TLS → Full (strict)
```

### 4️⃣ Configure Supabase Site URL (2 minutes)
```
Supabase → Authentication → URL Configuration
Site URL: https://nextgen-vault.com
Redirect URLs: https://nextgen-vault.com/**
```

### 5️⃣ Test Production (5 minutes)
```
Visit: https://nextgen-vault.com
✅ Signup
✅ Email verification
✅ Login
✅ Upload file
✅ Download file
✅ Add beneficiary
✅ Add password
```

---

## 🔑 Important URLs

| Service | URL |
|---------|-----|
| **Production Site** | https://nextgen-vault.com |
| **Vercel Dashboard** | https://vercel.com/dashboard |
| **Supabase Dashboard** | https://supabase.com/dashboard |
| **Cloudflare Dashboard** | https://dash.cloudflare.com |

---

## 📋 Environment Variables

```bash
# Production Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Proton Mail SMTP submission (paid plan, custom domain)
# Settings > All settings > IMAP/SMTP > SMTP tokens, then set these in Vercel and redeploy.
# Port 587 is STARTTLS. VAULT_EMAIL_FROM must be SMTP_USER or an alias on that domain.
SMTP_HOST=smtp.protonmail.ch
SMTP_PORT=587
SMTP_USER=notifications@nextgen-vault.com
SMTP_PASSWORD=the-smtp-token
VAULT_EMAIL_FROM=NextGen Vault <notifications@nextgen-vault.com>
```

---

## 🗄️ SQL Files to Run (In Order)

1. `supabase-schema.sql` - Core tables
2. `beneficiary-updates.sql` - Beneficiary features
3. `passwords-schema.sql` - Memories/passwords
4. `fix-signup-trigger.sql` - Signup fix

---

## 🔒 Security Checklist

- [x] `vercel.json` - Security headers
- [ ] Supabase email verification enabled
- [ ] Cloudflare SSL: Full (strict)
- [ ] Cloudflare WAF enabled
- [ ] Storage bucket: Private
- [ ] RLS policies enabled
- [ ] Site URL configured

---

## 🚨 Troubleshooting

**Domain not working?**
- Wait 30 minutes for DNS propagation
- Check DNS records in Cloudflare
- Verify Vercel domain status

**Signup failing?**
- Check Supabase Site URL
- Verify email verification is ON
- Check environment variables

**File upload failing?**
- Verify storage bucket exists
- Check storage policies
- Test with small file first

---

## 📞 Quick Commands

```bash
# Deploy to production
vercel --prod

# Check deployment status
vercel ls

# View logs
vercel logs

# Add environment variable
vercel env add NEXT_PUBLIC_SUPABASE_URL

# Remove deployment
vercel rm [deployment-url]
```

---

## ⏱️ Total Time: ~40 minutes

1. Supabase setup: 15 min
2. Vercel deployment: 10 min
3. DNS configuration: 5 min
4. Supabase URL config: 2 min
5. Testing: 5 min
6. DNS propagation: 10-30 min

---

## ✅ Launch Checklist

- [ ] Production Supabase created
- [ ] Database migrations run
- [ ] Storage bucket created
- [ ] Email verification enabled
- [ ] Deployed to Vercel
- [ ] Environment variables set
- [ ] DNS configured in Cloudflare
- [ ] SSL working (https://)
- [ ] All features tested
- [ ] Monitoring enabled

---

**Ready to launch? Follow PRODUCTION-DEPLOYMENT.md for detailed steps!**
