# Email Invitation System - Development Guide

## 📧 How It Works

The invitation system has been updated to handle Resend's free tier limitations gracefully.

## 🔑 Resend Free Tier Limitation

**Important**: Resend's free tier only allows sending emails to **your verified email address** (`cdobratz@pm.me`) unless you verify a custom domain.

## 🛠️ Development Mode Behavior

The system now automatically detects development mode and handles invitations intelligently:

### Scenario 1: Inviting Your Own Email
✅ **Email WILL be sent**
- If beneficiary email is `cdobratz@pm.me`
- Email will be delivered normally
- You can test the full email flow

### Scenario 2: Inviting Other Emails
⚠️ **Email will NOT be sent** (but invitation still works!)
- Invitation is created in database
- `invited_at` timestamp is set
- Activity is logged
- **Invite link is printed to terminal console**
- You can copy the link and share it manually

## 📋 Testing Invitations

### Option 1: Test with Your Email
```
1. Add beneficiary with email: cdobratz@pm.me
2. Click "Invite"
3. ✅ Email will be sent
4. Check your inbox
```

### Option 2: Test with Other Emails
```
1. Add beneficiary with any email (e.g., test@example.com)
2. Click "Invite"
3. ⚠️ Email skipped (development mode)
4. Check terminal console for invite link
5. Copy link: http://localhost:3000/login?email=test@example.com
6. Share link manually or open in browser
```

## 🖥️ What You'll See

### In Browser
- **Success Toast**: "Invitation created! Check terminal for invite link (development mode)"
- **Browser Console**: Invitation link is logged

### In Terminal (npm run dev)
```
Invite API: Skipping email send in development mode for unverified email: test@example.com
Invite API: Invitation link (copy to share manually): http://localhost:3000/login?email=test@example.com
Invite API: Invitation processed for test@example.com
```

## 🚀 Production Setup

For production, you have two options:

### Option A: Verify a Domain (Recommended)
1. Go to https://resend.com/domains
2. Add your domain (e.g., `legacyvault.app`)
3. Add DNS records as instructed
4. Update sender email in code:
   ```typescript
   const sender = 'Legacy Vault <noreply@legacyvault.app>';
   ```
5. Emails will work for any recipient

### Option B: Keep Free Tier
- Only send invitations to verified email addresses
- Manually share invite links for other recipients
- Good for personal use or small testing

## 🔧 Configuration

### Current Settings
- **Verified Email**: `cdobratz@pm.me`
- **Sender**: `Legacy Vault <onboarding@resend.dev>`
- **Development Mode**: Automatically detected via `NODE_ENV`

### To Change Verified Email
Edit `/src/app/api/beneficiaries/invite/route.ts`:
```typescript
const verifiedEmail = 'your-email@example.com';
```

## ✅ Testing Checklist

- [ ] Add beneficiary with your email → Invite → Check inbox
- [ ] Add beneficiary with other email → Invite → Check terminal for link
- [ ] Copy invite link from terminal → Open in browser → Verify pre-filled email
- [ ] Check Activity Dashboard → Verify invite is logged
- [ ] Check beneficiary list → Verify "Invited" status shows

## 📝 Notes

- Invitation links work regardless of email delivery
- Links pre-fill the email field on login page
- All invitations are logged in activity dashboard
- `invited_at` timestamp is always set
- System works seamlessly in production with verified domain

## 🐛 Troubleshooting

**"Email service not configured"**
- Check `.env.local` has `RESEND_API_KEY`
- Restart dev server after adding key

**"Unauthorized"**
- Make sure you're logged in
- Check browser has valid session cookies

**Email not received (your email)**
- Check spam folder
- Verify email address is exactly `cdobratz@pm.me`
- Check Resend dashboard for delivery status

**Invite link doesn't work**
- Copy full URL from terminal
- Make sure dev server is running
- Link should start with `http://localhost:3000/login?email=...`

---

**Current Status**: ✅ Working in development mode with graceful handling of Resend limitations
