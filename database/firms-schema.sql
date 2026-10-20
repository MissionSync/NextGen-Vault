-- Firm tenants for the founding-firm pilot.
-- Safe to re-run. Provision firms with scripts/create-firm.ts (service role) or the SQL snippet below.
-- There is no self-serve firm signup.
--
-- Hard rule: this file must not give a firm member access to a client's files,
-- passwords, beneficiaries, activity_log, storage objects, or vault_file_secret().
-- It grants SELECT only on firms, firm_members, and firm_clients.
--
-- Example (run as the service role in the SQL editor, then replace the ids):
--   insert into public.firms (name, slug, status)
--   values ('Smith Law', 'smith-law', 'pilot')
--   returning id;
--   insert into public.firm_members (firm_id, user_id, role)
--   select '<firm id>', id, 'owner' from auth.users where email = 'owner@example.com';

CREATE TABLE IF NOT EXISTS public.firms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    logo_path TEXT,
    brand_color TEXT,
    support_email TEXT,
    seat_limit INT NOT NULL DEFAULT 25,
    status TEXT NOT NULL DEFAULT 'pilot',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT firms_brand_color_check CHECK (brand_color IS NULL OR brand_color ~ '^#[0-9a-fA-F]{6}$'),
    CONSTRAINT firms_status_check CHECK (status IN ('pilot', 'active', 'paused'))
);

CREATE TABLE IF NOT EXISTS public.firm_members (
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (firm_id, user_id),
    CONSTRAINT firm_members_role_check CHECK (role IN ('owner', 'staff'))
);

CREATE TABLE IF NOT EXISTS public.firm_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
    name TEXT,
    email TEXT NOT NULL,
    client_user_id UUID REFERENCES auth.users(id),
    status TEXT NOT NULL DEFAULT 'invited',
    invite_token_hash TEXT UNIQUE,
    invite_expires_at TIMESTAMPTZ,
    invited_at TIMESTAMPTZ,
    accepted_at TIMESTAMPTZ,
    CONSTRAINT firm_clients_status_check CHECK (status IN ('invited', 'active', 'revoked'))
);

CREATE INDEX IF NOT EXISTS firm_members_user_id_idx ON public.firm_members (user_id);
CREATE INDEX IF NOT EXISTS firm_clients_firm_id_idx ON public.firm_clients (firm_id);
CREATE INDEX IF NOT EXISTS firm_clients_client_user_id_idx ON public.firm_clients (client_user_id);

ALTER TABLE public.firms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.firm_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.firm_clients ENABLE ROW LEVEL SECURITY;

-- Avoids recursive policies on firm_members. Returns a boolean only.
CREATE OR REPLACE FUNCTION public.is_firm_member(p_firm_id uuid)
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
    );
$$;

REVOKE ALL ON FUNCTION public.is_firm_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_firm_member(uuid) TO authenticated;

DROP POLICY IF EXISTS "Firm members and clients can view the firm" ON public.firms;
CREATE POLICY "Firm members and clients can view the firm"
    ON public.firms FOR SELECT
    TO authenticated
    USING (
        public.is_firm_member(id)
        OR EXISTS (
            SELECT 1 FROM public.firm_clients c
            WHERE c.firm_id = firms.id
              AND c.client_user_id = auth.uid()
              AND c.status = 'active'
        )
    );

DROP POLICY IF EXISTS "Firm members can view members" ON public.firm_members;
CREATE POLICY "Firm members can view members"
    ON public.firm_members FOR SELECT
    TO authenticated
    USING (public.is_firm_member(firm_id));

DROP POLICY IF EXISTS "Firm members and the client can view the client row" ON public.firm_clients;
CREATE POLICY "Firm members and the client can view the client row"
    ON public.firm_clients FOR SELECT
    TO authenticated
    USING (
        client_user_id = auth.uid()
        OR public.is_firm_member(firm_id)
    );

REVOKE ALL ON TABLE public.firms FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.firm_members FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.firm_clients FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.firms TO authenticated;
GRANT SELECT ON TABLE public.firm_members TO authenticated;
GRANT SELECT ON TABLE public.firm_clients TO authenticated;
