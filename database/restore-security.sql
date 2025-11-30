-- ============================================================
-- RESTORE SECURITY AFTER IMPLEMENTING AUTHENTICATION
-- Run this when you're ready to enable authentication
-- ============================================================

-- ============================================================
-- PART 1: Re-enable Database RLS
-- ============================================================

-- Re-enable RLS on all tables
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- Clean up orphaned test data (files without owners)
DELETE FROM files WHERE user_id IS NULL;
DELETE FROM beneficiaries WHERE user_id IS NULL;
DELETE FROM activity_log WHERE user_id IS NULL;

-- Make user_id required again
ALTER TABLE files ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE beneficiaries ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE activity_log ALTER COLUMN user_id SET NOT NULL;

-- ============================================================
-- PART 2: Remove Permissive Storage Policies
-- ============================================================

-- Drop development policies
DROP POLICY IF EXISTS "Dev: Allow all uploads" ON storage.objects;
DROP POLICY IF EXISTS "Dev: Allow all downloads" ON storage.objects;
DROP POLICY IF EXISTS "Dev: Allow all deletes" ON storage.objects;

-- Add proper authenticated policies
CREATE POLICY "Users can upload their own files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- ============================================================
-- PART 3: Update Existing Records (if needed)
-- ============================================================

-- If you have test records with NULL user_id, you'll need to either:
-- 1. Delete them: DELETE FROM files WHERE user_id IS NULL;
-- 2. Or assign them to a test user: 
--    UPDATE files SET user_id = 'YOUR_TEST_USER_UUID' WHERE user_id IS NULL;

-- ============================================================
-- SUCCESS! Security is now fully restored.
-- ============================================================
