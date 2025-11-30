-- ============================================================
-- SIMPLIFIED RLS BYPASS FOR TESTING
-- Run this ONLY AFTER you've run supabase-schema.sql
-- ============================================================

-- STEP 1: Make user_id nullable (allows NULL for testing)
ALTER TABLE files ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE beneficiaries ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE activity_log ALTER COLUMN user_id DROP NOT NULL;

-- STEP 2: Disable RLS on all tables
ALTER TABLE files DISABLE ROW LEVEL SECURITY;
ALTER TABLE beneficiaries DISABLE ROW LEVEL SECURITY;
ALTER TABLE file_permissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- DONE! Now uploads should work.
-- ============================================================

-- NOTE: You do NOT need storage policies if you disabled RLS
-- on the storage bucket via the Dashboard UI.
--
-- To disable RLS on storage bucket:
-- 1. Supabase Dashboard → Storage → vault-files
-- 2. Click "Policies" tab
-- 3. Toggle "Enable RLS" toOFF
