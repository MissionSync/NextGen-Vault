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
-- file_size_limit matches MAX_EXPORT_BYTES in src/lib/vault/export-delivery.ts (under the 50 MiB free-plan cap).
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('vault-exports', 'vault-exports', false, 50331648)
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

DROP POLICY IF EXISTS "Owners can delete their export" ON storage.objects;
CREATE POLICY "Owners can delete their export"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'vault-exports'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Opportunistic and scheduled cleanup. Signed links last 2 minutes; objects older than 5 minutes are removed.
CREATE OR REPLACE FUNCTION public.cleanup_expired_vault_exports()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
    v_count integer;
BEGIN
    DELETE FROM storage.objects
    WHERE bucket_id = 'vault-exports'
      AND created_at < NOW() - interval '5 minutes';
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_vault_exports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_vault_exports() TO authenticated;

-- Per-user password failures for export. Checked before signInWithPassword so the shared server IP is not the only limit.
CREATE TABLE IF NOT EXISTS public.export_reauth_failures (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS export_reauth_failures_user_created_idx
    ON public.export_reauth_failures (user_id, created_at);

ALTER TABLE public.export_reauth_failures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.export_reauth_failures FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.export_reauth_attempt_allowed()
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_count integer;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;
    SELECT count(*) INTO v_count
    FROM public.export_reauth_failures
    WHERE user_id = auth.uid()
      AND created_at > NOW() - interval '15 minutes';
    RETURN v_count < 5;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_export_reauth_failure()
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;
    INSERT INTO public.export_reauth_failures (user_id)
    VALUES (auth.uid());
END;
$$;

REVOKE ALL ON FUNCTION public.export_reauth_attempt_allowed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_reauth_attempt_allowed() TO authenticated;
REVOKE ALL ON FUNCTION public.record_export_reauth_failure() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_export_reauth_failure() TO authenticated;
