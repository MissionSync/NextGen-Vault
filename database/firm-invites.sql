-- Client invitations for a firm. Safe to re-run.
-- Apply database/firms-schema.sql first.
-- A seat is an invited or active firm_clients row. Revoked and expired invites do not hold a seat.
-- firm_client_has_uploaded returns only a boolean. It does not return file names or contents.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.firm_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    target_email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.firm_audit_log ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_firm_owner(p_firm_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.firm_members m
        WHERE m.firm_id = p_firm_id
          AND m.user_id = auth.uid()
          AND m.role = 'owner'
    );
$$;

REVOKE ALL ON FUNCTION public.is_firm_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_firm_owner(uuid) TO authenticated;

DROP POLICY IF EXISTS "Firm owners can view the audit log" ON public.firm_audit_log;
CREATE POLICY "Firm owners can view the audit log"
    ON public.firm_audit_log FOR SELECT
    TO authenticated
    USING (public.is_firm_owner(firm_id));

REVOKE ALL ON TABLE public.firm_audit_log FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.firm_audit_log TO authenticated;

-- One open seat per firm and normalized email. Revoked rows stay, so a client can be invited again.
DROP INDEX IF EXISTS public.firm_clients_open_email_key;
CREATE UNIQUE INDEX firm_clients_open_email_key
    ON public.firm_clients (firm_id, lower(email))
    WHERE status IN ('invited', 'active');

CREATE OR REPLACE FUNCTION public.issue_firm_client_invite(p_firm_id uuid, p_name text, p_email text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_limit int;
    v_used int;
    v_token text;
    v_hash text;
    v_email text;
BEGIN
    IF auth.uid() IS NULL OR p_firm_id IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;
    IF p_name IS NULL OR length(btrim(p_name)) = 0 OR length(p_name) > 200 THEN
        RAISE EXCEPTION 'client name is required';
    END IF;
    IF p_email IS NULL OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN
        RAISE EXCEPTION 'client email is required';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.firm_members m
        WHERE m.firm_id = p_firm_id
          AND m.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    -- Lock the firm row so the seat count and insert cannot race.
    SELECT seat_limit INTO v_limit FROM public.firms WHERE id = p_firm_id FOR UPDATE;
    IF v_limit IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    v_email := lower(btrim(p_email));
    IF EXISTS (
        SELECT 1 FROM public.firm_clients c
        WHERE c.firm_id = p_firm_id
          AND lower(c.email) = v_email
          AND c.status IN ('invited', 'active')
    ) THEN
        RAISE EXCEPTION 'that client already has a seat';
    END IF;

    SELECT count(*) INTO v_used
    FROM public.firm_clients c
    WHERE c.firm_id = p_firm_id
      AND c.status IN ('invited', 'active');

    IF v_used >= v_limit THEN
        RAISE EXCEPTION 'This firm has used all of its vault seats.';
    END IF;

    v_token := rtrim(translate(encode(gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
    v_hash := encode(digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');

    BEGIN
        INSERT INTO public.firm_clients (
            firm_id, name, email, status, invite_token_hash, invite_expires_at, invited_at
        ) VALUES (
            p_firm_id, btrim(p_name), v_email, 'invited', v_hash, NOW() + interval '7 days', NOW()
        );
    EXCEPTION
        WHEN unique_violation THEN
            RAISE EXCEPTION 'that client already has a seat';
    END;

    INSERT INTO public.firm_audit_log (firm_id, actor_user_id, action, target_email)
    VALUES (p_firm_id, auth.uid(), 'invite', v_email);

    RETURN v_token;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_firm_client_invite(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_firm_client_invite(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_firm_client_invite(p_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_firm uuid;
    v_email text;
    v_status text;
BEGIN
    IF auth.uid() IS NULL OR p_client_id IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    SELECT firm_id, email, status
      INTO v_firm, v_email, v_status
    FROM public.firm_clients
    WHERE id = p_client_id
    FOR UPDATE;

    IF v_firm IS NULL OR v_status IS DISTINCT FROM 'invited' THEN
        RAISE EXCEPTION 'invitation not found';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.firm_members m
        WHERE m.firm_id = v_firm AND m.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    UPDATE public.firm_clients
    SET status = 'revoked',
        invite_token_hash = NULL,
        invite_expires_at = NULL
    WHERE id = p_client_id;

    INSERT INTO public.firm_audit_log (firm_id, actor_user_id, action, target_email)
    VALUES (v_firm, auth.uid(), 'revoke', v_email);
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_firm_client_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_firm_client_invite(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.accept_firm_client_invite(text, uuid);

CREATE OR REPLACE FUNCTION public.accept_firm_client_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_email text;
    v_confirmed timestamptz;
    v_hash text;
    v_id uuid;
    v_firm uuid;
    v_client_email text;
BEGIN
    IF auth.uid() IS NULL OR p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    SELECT email, email_confirmed_at
      INTO v_email, v_confirmed
    FROM auth.users
    WHERE id = auth.uid();
    IF v_email IS NULL OR v_confirmed IS NULL THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    v_hash := encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');

    SELECT id, firm_id, email
      INTO v_id, v_firm, v_client_email
    FROM public.firm_clients
    WHERE invite_token_hash = v_hash
      AND lower(email) = lower(v_email)
      AND status = 'invited'
      AND (invite_expires_at IS NULL OR invite_expires_at > NOW())
    FOR UPDATE;

    IF v_id IS NULL THEN
        RAISE EXCEPTION 'invite not found';
    END IF;

    UPDATE public.firm_clients
    SET client_user_id = auth.uid(),
        status = 'active',
        accepted_at = NOW(),
        invite_token_hash = NULL,
        invite_expires_at = NULL
    WHERE id = v_id;

    INSERT INTO public.firm_audit_log (firm_id, actor_user_id, action, target_email)
    VALUES (v_firm, auth.uid(), 'accept', v_client_email);

    RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_firm_client_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_firm_client_invite(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.firm_invite_is_open(p_token text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.firm_clients c
        WHERE p_token ~ '^[A-Za-z0-9_-]{43}$'
          AND c.invite_token_hash = encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
          AND c.status = 'invited'
          AND (c.invite_expires_at IS NULL OR c.invite_expires_at > NOW())
    );
$$;

REVOKE ALL ON FUNCTION public.firm_invite_is_open(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.firm_invite_is_open(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.firm_client_has_uploaded(p_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.files f
        JOIN public.firm_clients c ON c.client_user_id = f.user_id
        WHERE c.id = p_client_id
          AND c.status = 'active'
          AND EXISTS (
              SELECT 1 FROM public.firm_members m
              WHERE m.firm_id = c.firm_id
                AND m.user_id = auth.uid()
          )
    );
$$;

REVOKE ALL ON FUNCTION public.firm_client_has_uploaded(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.firm_client_has_uploaded(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.leave_firm()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row record;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not allowed';
    END IF;

    FOR v_row IN
        SELECT id, firm_id, email
        FROM public.firm_clients
        WHERE client_user_id = auth.uid()
          AND status = 'active'
        FOR UPDATE
    LOOP
        UPDATE public.firm_clients
        SET status = 'revoked'
        WHERE id = v_row.id;

        INSERT INTO public.firm_audit_log (firm_id, actor_user_id, action, target_email)
        VALUES (v_row.firm_id, auth.uid(), 'leave', v_row.email);
    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.leave_firm() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_firm() TO authenticated;
