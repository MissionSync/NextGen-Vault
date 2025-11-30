-- Link beneficiaries to actual users
ALTER TABLE beneficiaries 
ADD COLUMN IF NOT EXISTS linked_user_id UUID REFERENCES auth.users(id);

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

-- RLS for Legacy Settings
ALTER TABLE legacy_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own legacy settings"
    ON legacy_settings
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Update Files RLS to allow Beneficiaries to VIEW
-- Logic: Allow SELECT if auth.uid() is a linked_user_id in beneficiaries table where user_id is the file owner
CREATE POLICY "Beneficiaries can view files"
    ON files FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM beneficiaries
            WHERE beneficiaries.user_id = files.user_id -- The file owner
            AND beneficiaries.linked_user_id = auth.uid() -- The current user is the beneficiary
            AND beneficiaries.status = 'active'
        )
    );

-- Update Files RLS to allow Beneficiaries to INSERT
-- Logic: Allow INSERT if auth.uid() is a linked_user_id for the target user_id
-- Note: We need to trust the user_id passed in the INSERT matches the owner they are a beneficiary for.
-- But standard RLS on INSERT checks the *NEW* row.
CREATE POLICY "Beneficiaries can insert files"
    ON files FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM beneficiaries
            WHERE beneficiaries.user_id = files.user_id -- The target owner
            AND beneficiaries.linked_user_id = auth.uid() -- The current user is the beneficiary
            AND beneficiaries.status = 'active'
        )
    );

-- Trigger to automatically link beneficiaries on user signup
CREATE OR REPLACE FUNCTION link_beneficiary_on_signup()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE beneficiaries
    SET linked_user_id = NEW.id,
        status = 'active', 
        accepted_at = NOW()
    WHERE email = NEW.email;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists to avoid duplication errors on re-runs
DROP TRIGGER IF EXISTS on_auth_user_created_link_beneficiary ON auth.users;

CREATE TRIGGER on_auth_user_created_link_beneficiary
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION link_beneficiary_on_signup();

-- Allow beneficiaries to see who invited them (so they can upload to that vault)
CREATE POLICY "Beneficiaries can view their inviters"
    ON beneficiaries FOR SELECT
    USING (linked_user_id = auth.uid());
