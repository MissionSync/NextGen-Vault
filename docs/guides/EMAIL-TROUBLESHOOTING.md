# Email Troubleshooting Steps

## Quick Checks

### 1. Check Terminal Output
Look at your terminal where `npm run dev` is running. After clicking "Invite", you should see:

**If email was sent:**
```
Invite API: Successfully sent invitation email to cdobratz@pm.me
Invite API: Invitation processed for cdobratz@pm.me
```

**If email was skipped:**
```
Invite API: Skipping email send in development mode for unverified email: other@email.com
Invite API: Invitation link (copy to share manually): http://localhost:3000/login?email=...
```

### 2. Check Resend Dashboard
1. Go to: https://resend.com/emails
2. Log in with your Resend account
3. Check the "Emails" tab
4. Look for recent sends
5. Check status: Delivered, Bounced, or Failed

### 3. Check Spam Folder
- Check your spam/junk folder in cdobratz@pm.me
- Search for "Legacy Vault" or "onboarding@resend.dev"

### 4. Verify Email Address
Make sure the beneficiary email is EXACTLY: `cdobratz@pm.me`
- No extra spaces
- Correct spelling
- Lowercase

## Common Issues

### Issue 1: Wrong Email Address
**Problem**: Used different email than `cdobratz@pm.me`
**Solution**: Email was skipped. Check terminal for invite link.

### Issue 2: Resend API Key Invalid
**Problem**: API key not working
**Check**: 
```bash
# In .env.local, verify:
RESEND_API_KEY=re_xxxxxxxxxxxxx
```
**Fix**: Get new API key from https://resend.com/api-keys

### Issue 3: Email Delayed
**Problem**: Email can take a few minutes
**Solution**: Wait 5-10 minutes, check spam folder

### Issue 4: Resend Account Issue
**Problem**: Resend account not verified or suspended
**Check**: Log into https://resend.com and check for warnings

## Testing Steps

### Test 1: Check if API Key Works
Run this in a new terminal:
```bash
cd /home/cdo/.gemini/antigravity/scratch/legacy-vault/web
node -e "console.log('RESEND_API_KEY:', process.env.RESEND_API_KEY ? 'Set' : 'Not Set')"
```

### Test 2: Manual API Test
Create a test file to verify Resend works:

```javascript
// test-resend.js
const { Resend } = require('resend');
const resend = new Resend(process.env.RESEND_API_KEY);

(async function() {
  try {
    const { data, error } = await resend.emails.send({
      from: 'Legacy Vault <onboarding@resend.dev>',
      to: 'cdobratz@pm.me',
      subject: 'Test Email from Legacy Vault',
      html: '<p>This is a test email. If you receive this, Resend is working!</p>',
    });

    if (error) {
      console.error('Error:', error);
    } else {
      console.log('Success! Email ID:', data.id);
      console.log('Check your inbox at cdobratz@pm.me');
    }
  } catch (err) {
    console.error('Exception:', err);
  }
})();
```

Run it:
```bash
cd /home/cdo/.gemini/antigravity/scratch/legacy-vault/web
node test-resend.js
```

## What to Share

Please provide:
1. ✅ Terminal output after clicking "Invite" (lines with "Invite API:")
2. ✅ Browser toast message you saw
3. ✅ Email address you used for beneficiary
4. ✅ Screenshot of Resend dashboard emails page (if possible)

This will help me identify exactly what went wrong!
