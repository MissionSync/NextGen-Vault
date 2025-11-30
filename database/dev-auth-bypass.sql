-- Quick Fix for Testing Without Authentication
-- Run this in Supabase SQL Editor

-- Make user_id nullable temporarily so uploads work without auth
ALTER TABLE files 
ALTER COLUMN user_id DROP NOT NULL;

-- Disable RLS temporarily for testing (ONLY for development!)
ALTER TABLE files DISABLE ROW LEVEL SECURITY;

-- Do the same for other tables
ALTER TABLE beneficiaries 
ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE beneficiaries DISABLE ROW LEVEL SECURITY;

ALTER TABLE file_permissions DISABLE ROW LEVEL SECURITY;

ALTER TABLE activity_log 
ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE activity_log DISABLE ROW LEVEL SECURITY;

-- NOTE: This is ONLY for testing! 
-- When you implement authentication:
-- 1. Re-enable RLS on all tables
-- 2. Make user_id NOT NULL again
-- 3. Update existing records with proper user_id values
