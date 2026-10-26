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

-- Expired export zips are removed by the API through Storage list/remove.
-- The signed-in user's folder is always listed. When SUPABASE_SERVICE_ROLE_KEY is set,
-- the API also lists every folder in the private bucket and removes expired objects.
-- Do not restore a SQL sweep: deleting storage.objects leaves the underlying file in place.
DROP FUNCTION IF EXISTS public.cleanup_expired_vault_exports();

-- One row per user so the check and increment share a row lock.
-- The cap matches EXPORT_REAUTH_MAX_FAILURES (5) and the window matches
-- EXPORT_REAUTH_WINDOW_MINUTES (15) in src/lib/vault/export-delivery.ts.
CREATE TABLE IF NOT EXISTS public.export_reauth_attempts (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    attempts integer NOT NULL DEFAULT 0,
    window_start timestamptz NOT NULL DEFAULT NOW(),
    CONSTRAINT export_reauth_attempts_count_check CHECK (attempts >= 0 AND attempts <= 5)
);

ALTER TABLE public.export_reauth_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.export_reauth_attempts FROM PUBLIC, anon, authenticated;

-- Keep a lockout that was stored as individual failure rows.
DO $$
BEGIN
    IF to_regclass('public.export_reauth_failures') IS NOT NULL THEN
        INSERT INTO public.export_reauth_attempts (user_id, attempts, window_start)
        SELECT user_id, LEAST(count(*)::integer, 5), min(created_at)
        FROM public.export_reauth_failures
        WHERE created_at > NOW() - interval '15 minutes'
        GROUP BY user_id
        ON CONFLICT (user_id) DO UPDATE
        SET attempts = GREATEST(public.export_reauth_attempts.attempts, EXCLUDED.attempts),
            window_start = LEAST(public.export_reauth_attempts.window_start, EXCLUDED.window_start);
    END IF;
END $$;

DROP FUNCTION IF EXISTS public.record_export_reauth_failure();
DROP TABLE IF EXISTS public.export_reauth_failures;

-- Atomically consumes one try. Concurrent calls lock the same user row, so the
-- counter cannot pass 5. A later insert is not required and cannot race ahead.
CREATE OR REPLACE FUNCTION public.export_reauth_attempt_allowed()
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_attempts integer;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    INSERT INTO public.export_reauth_attempts (user_id, attempts, window_start)
    VALUES (auth.uid(), 1, NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET
        attempts = CASE
            WHEN public.export_reauth_attempts.window_start <= NOW() - interval '15 minutes' THEN 1
            ELSE public.export_reauth_attempts.attempts + 1
        END,
        window_start = CASE
            WHEN public.export_reauth_attempts.window_start <= NOW() - interval '15 minutes' THEN NOW()
            ELSE public.export_reauth_attempts.window_start
        END
    WHERE public.export_reauth_attempts.window_start <= NOW() - interval '15 minutes'
       OR public.export_reauth_attempts.attempts < 5
    RETURNING public.export_reauth_attempts.attempts INTO v_attempts;

    RETURN v_attempts IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.export_reauth_attempt_allowed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_reauth_attempt_allowed() TO authenticated;
