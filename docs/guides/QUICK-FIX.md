# ⚡ QUICK FIX - 5 Minutes

## The Problem
**Upload fails with "Failed to fetch"**

## The Solution (5 steps)

### ✅ Step 1: Create Storage Bucket (2 min)
1. Open **Supabase Dashboard**
2. Click **Storage** (left sidebar)
3. Click **"New Bucket"**
4. Name: `vault-files`
5. Public: **NO**
6. Click **Create**
7. Click on `vault-files` bucket
8. Click **"Policies"** tab
9. **Turn OFF "Enable RLS"** toggle

### ✅ Step 2: Create Database Tables (1 min)
1. Still in Supabase Dashboard
2. Click **SQL Editor** (left sidebar)
3. Click **"New Query"**
4. Open `supabase-schema.sql` from your project
5. Copy **entire contents**
6. Paste into SQL Editor
7. Click **"Run"**
8. Should see: "Success"

### ✅ Step 3: Disable RLS for Testing (30 sec)
1. Still in SQL Editor
2. Click **"New Query"**
3. Open `fix-all-rls.sql` from your project
4. Copy contents
5. Paste into SQL Editor  
6. Click **"Run"**
7. Should see: "Success"

### ✅ Step 4: Verify Environment Variables (1 min)
1. In Supabase Dashboard: **Settings** → **API**
2. Copy **Project URL**
3. Open your `.env.local` file
4. Make sure it has:
   ```
   NEXT_PUBLIC_SUPABASE_URL=<paste URL here>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<paste anon key here>
   ```
5. **Save the file**

### ✅ Step 5: Restart & Test (30 sec)
1. **Stop your dev server** (Ctrl+C in terminal)
2. **Start it again**: `npm run dev`
3. **Refresh browser**
4. Go to http://localhost:3000/dashboard
5. Click **"New Upload"**
6. Select a file
7. Click **Upload**
8. **Should work!** ✅

---

## Still Not Working?

### Quick Checks:
- [ ] Did you create the `vault-files` bucket?
- [ ] Did you turn OFF RLS on the storage bucket?
- [ ] Did you run BOTH SQL files (schema + fix)?
- [ ] Did you restart the dev server?
- [ ] Did you refresh the browser?

### Get Help:
Open browser console (F12) → Network tab → Try upload → Screenshot the red/failed request → Share it

---

## What You Should See After Upload:

**Supabase Dashboard:**
- Storage → `vault-files` → encrypted file appears
- Table Editor → `files` → metadata row appears

**Browser:**
- Upload dialog closes
- No errors in console

**That's it!** 🎉
