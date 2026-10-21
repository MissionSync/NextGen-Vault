-- Owner-only file secret for a full vault export. Apply after database/restore-security.sql.
-- Safe to re-run.
-- This is not vault_file_secret. A beneficiary grant does not satisfy the owner check.

CREATE OR REPLACE FUNCTION public.vault_owner_file_secret(p_file_id uuid)
RETURNS TABLE (
    storage_path text,
    encryption_key text,
    mime_type text,
    file_name text,
    file_size bigint,
    user_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT f.storage_path, f.encryption_key, f.mime_type, f.file_name, f.file_size, f.user_id
    FROM public.files f
    WHERE f.id = p_file_id
      AND f.user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.vault_owner_file_secret(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vault_owner_file_secret(uuid) TO authenticated;

-- Private bucket for a finished export. The API returns a short-lived signed URL, not the zip bytes.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('vault-exports', 'vault-exports', false, 220200960)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;

DROP POLICY IF EXISTS "Owners can upload their export" ON storage.objects;
CREATE POLICY "Owners can upload their export"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'vault-exports'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.zip$'
);

DROP POLICY IF EXISTS "Owners can read their export" ON storage.objects;
CREATE POLICY "Owners can read their export"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'vault-exports'
    AND (storage.foldername(name))[1] = auth.uid()::text
);
