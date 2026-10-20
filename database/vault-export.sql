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
