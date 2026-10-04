-- Link one beneficiary row to the user who accepts that row's invite.
-- This script does not grant beneficiaries access to file keys.

ALTER TABLE beneficiaries
ADD COLUMN IF NOT EXISTS linked_user_id UUID REFERENCES auth.users(id);

ALTER TABLE beneficiaries
ADD COLUMN IF NOT EXISTS invite_token_hash TEXT;

ALTER TABLE beneficiaries
ADD COLUMN IF NOT EXISTS invite_expires_at TIMESTAMPTZ;

ALTER TABLE beneficiaries
ADD COLUMN IF NOT EXISTS invite_used_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS beneficiaries_invite_token_hash_key
    ON beneficiaries (invite_token_hash);

-- Legacy Settings for Death Protocol
CREATE TABLE IF NOT EXISTS legacy_settings (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    activation_delay_days INTEGER DEFAULT 14,
    email_frequency_days INTEGER DEFAULT 3,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'pending_transfer', 'transferred')),
    transfer_to_beneficiary_id UUID REFERENCES beneficiaries(id),
    last_active_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE legacy_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own legacy settings" ON legacy_settings;
CREATE POLICY "Users can manage their own legacy settings"
    ON legacy_settings
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Server-side grant. Holds no file keys. Created only when one invite token is accepted.
CREATE TABLE IF NOT EXISTS vault_access_grants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    beneficiary_id UUID NOT NULL REFERENCES beneficiaries(id) ON DELETE CASCADE,
    grantee_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (beneficiary_id)
);

ALTER TABLE vault_access_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view their grants" ON vault_access_grants;
CREATE POLICY "Owners can view their grants"
    ON vault_access_grants FOR SELECT
    TO authenticated
    USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Grantees can view their grants" ON vault_access_grants;
CREATE POLICY "Grantees can view their grants"
    ON vault_access_grants FOR SELECT
    TO authenticated
    USING (auth.uid() = grantee_user_id);

-- Remove the email-wide signup trigger. Invite acceptance is a single token checked by the server.
DROP TRIGGER IF EXISTS on_auth_user_created_link_beneficiary ON auth.users;
DROP FUNCTION IF EXISTS public.link_beneficiary_on_signup();

-- Remove policies that let a linked user read every column of another owner's files.
DROP POLICY IF EXISTS "Beneficiaries can view files" ON files;
DROP POLICY IF EXISTS "Beneficiaries can insert files" ON files;

DROP POLICY IF EXISTS "Grantees can view shared file metadata" ON files;
CREATE POLICY "Grantees can view shared file metadata"
    ON files FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM vault_access_grants g
            WHERE g.owner_id = files.user_id
              AND g.grantee_user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Beneficiaries can view their inviters" ON beneficiaries;
CREATE POLICY "Beneficiaries can view their inviters"
    ON beneficiaries FOR SELECT
    TO authenticated
    USING (linked_user_id = auth.uid());
