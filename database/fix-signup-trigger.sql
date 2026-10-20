-- Replaces the email-wide signup trigger.
-- One invite token activates one beneficiary row, and only when the account email matches.
-- Run database/restore-security.sql for the full lockdown. This file is safe to re-run on its own.

DROP TRIGGER IF EXISTS on_auth_user_created_link_beneficiary ON auth.users;
DROP FUNCTION IF EXISTS public.link_beneficiary_on_signup();

ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS linked_user_id UUID REFERENCES auth.users(id);

ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS invite_token_hash TEXT;

ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS invite_expires_at TIMESTAMPTZ;

ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS invite_used_at TIMESTAMPTZ;

ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS access_mode TEXT DEFAULT 'on_release';
ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS released_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'beneficiaries_access_mode_check'
    ) THEN
        ALTER TABLE beneficiaries
            ADD CONSTRAINT beneficiaries_access_mode_check
            CHECK (access_mode IN ('immediate', 'on_release'));
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS beneficiaries_invite_token_hash_key
    ON beneficiaries (invite_token_hash);

CREATE TABLE IF NOT EXISTS vault_access_grants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    beneficiary_id UUID NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    grantee_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (beneficiary_id)
);

ALTER TABLE vault_access_grants ENABLE ROW LEVEL SECURITY;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.accept_beneficiary_invite(p_token text, p_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_email text;
    v_hash text;
    v_beneficiary_id uuid;
    v_owner_id uuid;
    v_access_mode text;
BEGIN
    IF p_user_id IS NULL OR p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
    IF v_email IS NULL THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    v_hash := encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');

    SELECT id, user_id, access_mode
      INTO v_beneficiary_id, v_owner_id, v_access_mode
    FROM public.beneficiaries
    WHERE invite_token_hash = v_hash
      AND lower(email) = lower(v_email)
      AND status = 'pending'
      AND invite_used_at IS NULL
      AND (invite_expires_at IS NULL OR invite_expires_at > NOW())
      AND user_id <> p_user_id
    FOR UPDATE;

    IF v_beneficiary_id IS NULL THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    UPDATE public.beneficiaries
    SET linked_user_id = p_user_id,
        status = 'active',
        accepted_at = NOW(),
        invite_used_at = NOW(),
        invite_token_hash = NULL,
        invite_expires_at = NULL,
        released_at = CASE WHEN access_mode = 'immediate' THEN NOW() ELSE NULL END
    WHERE id = v_beneficiary_id;

    IF v_access_mode = 'immediate' THEN
        INSERT INTO public.vault_access_grants (owner_id, beneficiary_id, grantee_user_id)
        VALUES (v_owner_id, v_beneficiary_id, p_user_id)
        ON CONFLICT (beneficiary_id) DO NOTHING;
    END IF;

    RETURN v_beneficiary_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_beneficiary_invite(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_beneficiary_invite(text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.release_beneficiary_access(p_beneficiary_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_linked uuid;
    v_status text;
BEGIN
    IF auth.uid() IS NULL OR p_beneficiary_id IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    SELECT linked_user_id, status
      INTO v_linked, v_status
    FROM public.beneficiaries
    WHERE id = p_beneficiary_id
      AND user_id = auth.uid()
    FOR UPDATE;

    IF v_status IS DISTINCT FROM 'active' OR v_linked IS NULL THEN
        RAISE EXCEPTION 'beneficiary not ready';
    END IF;

    INSERT INTO public.vault_access_grants (owner_id, beneficiary_id, grantee_user_id)
    VALUES (auth.uid(), p_beneficiary_id, v_linked)
    ON CONFLICT (beneficiary_id) DO NOTHING;

    UPDATE public.beneficiaries
    SET released_at = COALESCE(released_at, NOW())
    WHERE id = p_beneficiary_id
      AND user_id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.release_beneficiary_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_beneficiary_access(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.issue_beneficiary_invite(p_beneficiary_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_token text;
    v_hash text;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.beneficiaries
        WHERE id = p_beneficiary_id
          AND user_id = auth.uid()
          AND status = 'pending'
    ) THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    v_token := rtrim(translate(encode(gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
    v_hash := encode(digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');

    UPDATE public.beneficiaries
    SET invite_token_hash = v_hash,
        invite_expires_at = NOW() + interval '7 days',
        invite_used_at = NULL,
        invited_at = NOW()
    WHERE id = p_beneficiary_id
      AND user_id = auth.uid()
      AND status = 'pending';

    RETURN v_token;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_beneficiary_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_beneficiary_invite(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.vault_file_secret(p_file_id uuid)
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
      AND (
        f.user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.vault_access_grants g
            WHERE g.owner_id = f.user_id
              AND g.grantee_user_id = auth.uid()
        )
      );
$$;

REVOKE ALL ON FUNCTION public.vault_file_secret(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vault_file_secret(uuid) TO authenticated;
