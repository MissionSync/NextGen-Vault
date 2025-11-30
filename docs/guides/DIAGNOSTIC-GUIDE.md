# 🔧 COMPLETE DIAGNOSTIC & FIX GUIDE

## 🎯 The "Failed to Fetch" Error - Root Causes

When you see **"Upload failed: Failed to fetch"**, it means the browser can't reach Supabase. This happens BEFORE any RLS check.

### Most Common Causes (in order):
1. ❌ **Storage bucket doesn't exist** → Most likely!
2. ❌ **Wrong/missing Supabase credentials** in `.env.local`
3. ❌ **Database tables don't exist** (haven't run schema yet)
4. ❌ **Network/CORS issues**

---

## ✅ DIAGNOSTIC CHECKLIST (Run these in order)

### Step 1: Verify Storage Bucket Exists

**Go to Supabase Dashboard:**
1. Click **Storage** in left sidebar
2. Look for a bucket named: **`vault-files`**

**If it DOESN'T exist:**
- Click **"New Bucket"**
- Name: `vault-files`
- Public: **NO** (keep private)
- Click **Create**

**If RLS is enabled on the bucket:**
- Click on `vault-files` bucket
- Click **"Policies"** tab  
- Toggle **"Enable RLS"** to **OFF** ← Important for testing!

---

### Step 2: Verify Database Tables Exist

**Go to Supabase Dashboard → Table Editor**

Check if these tables exist:
- [ ] `files`
- [ ] `beneficiaries`
- [ ] `file_permissions`
- [ ] `activity_log`

**If tables DON'T exist:**
1. **Go to SQL Editor**
2. **Open**: `supabase-schema.sql` from your project
3. **Copy entire contents**
4. **Paste and Run**

**Note:** The schema has been FIXED (no more app.jwt_secret error). Use the current version!

---

### Step 3: Verify Environment Variables

**Check your `.env.local` file** has valid values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Where to get these:**
- Supabase Dashboard → **Settings** → **API**
- Copy **Project URL** → paste as `NEXT_PUBLIC_SUPABASE_URL`
- Copy **Project API Key** (anon/public) → paste as `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**After updating `.env.local`:**
1. **Stop the dev server** (Ctrl+C in terminal)
2. **Restart**: `npm run dev`
3. **Refresh browser**

---

### Step 4: Test Basic Supabase Connection

**Create a test file to verify connection:**

```typescript
// test-supabase.ts (create in project root)
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

console.log('Supabase URL:', supabaseUrl)
console.log('Supabase Key (first 20 chars):', supabaseKey.substring(0, 20) + '...')

const supabase = createClient(supabaseUrl, supabaseKey)

// Test connection
supabase
  .from('files')
  .select('count')
  .then(({ data, error }) => {
    if (error) {
      console.error('❌ Connection failed:', error)
    } else {
      console.log('✅ Connection successful!', data)
    }
  })
```

Run: `npx tsx test-supabase.ts`

If this fails, your credentials are wrong.

---

## 🚀 THE COMPLETE FIX (Step-by-Step)

### Phase 1: Initial Setup

#### 1A. Create Storage Bucket
- Supabase → **Storage** → **New Bucket**
- Name: `vault-files`
- Public: **NO**
- **Create**

#### 1B. Disable RLS on Storage Bucket
- Click `vault-files` bucket
- **Policies** tab
- **Disable RLS** toggle

#### 1C. Run Database Schema
- Supabase → **SQL Editor** → **New Query**
- Copy/paste **entire** `supabase-schema.sql`
- **Run**
- Should see: "Success. No rows returned"

### Phase 2: Disable RLS for Testing

**Now run this simplified script in SQL Editor:**

```sql
-- Simple script to disable RLS for testing
-- Run in Supabase SQL Editor

-- Only run if tables exist! Check with Table Editor first.

-- Make user_id nullable
ALTER TABLE files ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE beneficiaries ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE activity_log ALTER COLUMN user_id DROP NOT NULL;

-- Disable RLS
ALTER TABLE files DISABLE ROW LEVEL SECURITY;
ALTER TABLE beneficiaries DISABLE ROW LEVEL SECURITY;
ALTER TABLE file_permissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log DISABLE ROW LEVEL SECURITY;

-- Done!
```

**Note:** The storage bucket policies are NO LONGER NEEDED if you disabled RLS on the bucket!

### Phase 3: Verify & Test

#### 3A. Check Environment
```bash
# In your terminal
cat .env.local
```

Should show valid Supabase URL and key.

#### 3B. Restart Dev Server
```bash
# Stop current server (Ctrl+C)
npm run dev
```

#### 3C. Test Upload
1. Open http://localhost:3000/dashboard
2. Click **"New Upload"**
3. Select a small file
4. Click **Upload**
5. Should succeed! ✅

---

## 🔍 DEBUGGING SPECIFIC ERRORS

### Error: "Failed to fetch"
**Causes:**
- Storage bucket doesn't exist
- Wrong Supabase URL or key
- Network issue

**Fix:**
1. Check bucket exists: Supabase → Storage
2. Check `.env.local` has correct values
3. Restart dev server
4. Hard refresh browser (Ctrl+Shift+R)

### Error: "new row violates row-level security policy"
**Causes:**
- RLS still enabled on bucket or tables

**Fix:**
1. Disable RLS on storage bucket
2. Run the Phase 2 SQL script above
3. Refresh browser

### Error: "relation 'files' does not exist"
**Causes:**
- Haven't run `supabase-schema.sql` yet

**Fix:**
1. Run `supabase-schema.sql` in SQL Editor
2. Verify tables exist in Table Editor

### Error: "Invalid API key"
**Causes:**
- Wrong `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Used service_role key instead of anon key

**Fix:**
1. Supabase → Settings → API
2. Copy **Project API Key (anon public)**
3. Update `.env.local`
4. Restart dev server

---

## ✅ EXPECTED SUCCESS STATE

After completing all steps:

**Supabase Dashboard:**
- ✅ Storage bucket `vault-files` exists (RLS disabled)
- ✅ Tables exist: files, beneficiaries, file_permissions, activity_log
- ✅ RLS disabled on all tables

**Local Environment:**
- ✅ `.env.local` has valid Supabase credentials
- ✅ Dev server running without errors
- ✅ Can access dashboard at localhost:3000/dashboard

**Upload Test:**
- ✅ Upload dialog opens
- ✅ Can select files
- ✅ Upload completes successfully
- ✅ No errors in console (except harmless hydration warning)
- ✅ Files visible in Supabase Storage
- ✅ Metadata visible in `files` table

---

## 🆘 STILL NOT WORKING?

### Get Detailed Error Info:

1. **Open Browser Console (F12)**
2. **Go to Network tab**
3. **Try upload again**
4. **Find the failed request** (red text)
5. **Click on it**
6. **Screenshot or copy:**
   - Request URL
   - Status code
   - Response body
   - Headers

**Share this info and I'll pinpoint the exact issue!**

### Quick Health Check:

Run in browser console (F12):
```javascript
console.log('URL:', process.env.NEXT_PUBLIC_SUPABASE_URL)
console.log('Key:', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.substring(0, 20))
```

Should show your actual Supabase URL and first 20 chars of key.

---

## 📋 SIMPLIFIED CHECKLIST

Before you can upload, you MUST have:

- [ ] Created `vault-files` storage bucket
- [ ] Disabled RLS on storage bucket
- [ ] Run `supabase-schema.sql` to create tables
- [ ] Run Phase 2 SQL to disable table RLS
- [ ] Added Supabase credentials to `.env.local`
- [ ] Restarted dev server after adding credentials
- [ ] Hard refreshed browser

**All checked?** Upload should work!

**Still failing?** Share the Network tab error details!
