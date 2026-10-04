-- Private vault-files policies. Object names are {userId}/{fileId}.
-- The first folder must be the authenticated user's id.
-- Run this after creating the vault-files bucket. Do not add public policies.

INSERT INTO storage.buckets (id, name, public)
VALUES ('vault-files', 'vault-files', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Dev: Allow all uploads" ON storage.objects;
DROP POLICY IF EXISTS "Dev: Allow all downloads" ON storage.objects;
DROP POLICY IF EXISTS "Dev: Allow all deletes" ON storage.objects;

DROP POLICY IF EXISTS "Users can upload their own files" ON storage.objects;
CREATE POLICY "Users can upload their own files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users can view their own files" ON storage.objects;
CREATE POLICY "Users can view their own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users can delete their own files" ON storage.objects;
CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- A beneficiary with a vault grant may download ciphertext for that owner only.
-- The file key is wrapped by the application server, so the object alone is not readable.
DROP POLICY IF EXISTS "Grantees can download granted objects" ON storage.objects;
CREATE POLICY "Grantees can download granted objects"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'vault-files' AND
  EXISTS (
    SELECT 1 FROM public.vault_access_grants g
    WHERE g.grantee_user_id = auth.uid()
      AND g.owner_id::text = (storage.foldername(name))[1]
  )
);
