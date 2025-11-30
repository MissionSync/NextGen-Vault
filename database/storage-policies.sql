-- Storage Bucket Policies for Development (No Auth Required)
-- Run this in Supabase SQL Editor

-- Allow anyone to upload to vault-files bucket
CREATE POLICY "Dev: Allow all uploads"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'vault-files');

-- Allow anyone to download from vault-files bucket
CREATE POLICY "Dev: Allow all downloads"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'vault-files');

-- Allow anyone to delete from vault-files bucket
CREATE POLICY "Dev: Allow all deletes"
ON storage.objects FOR DELETE
TO public
USING (bucket_id = 'vault-files');

-- NOTE: These are permissive policies for DEVELOPMENT ONLY!
-- When you implement auth, replace these with user-specific policies like:
-- 
-- CREATE POLICY "Users can upload their own files"
-- ON storage.objects FOR INSERT
-- TO authenticated
-- WITH CHECK (
--   bucket_id = 'vault-files' AND 
--   auth.uid()::text = (storage.foldername(name))[1]
-- );
