-- Passwords table for Memories page
CREATE TABLE IF NOT EXISTS passwords (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    username TEXT NOT NULL,
    password TEXT NOT NULL, -- Server ciphertext (v1.*). The browser receives plaintext only through a server action.
    url TEXT,
    category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('social_media', 'general')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_passwords_user_id ON passwords(user_id);
CREATE INDEX IF NOT EXISTS idx_passwords_category ON passwords(category);

-- Row Level Security
ALTER TABLE passwords ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own passwords" ON passwords;
CREATE POLICY "Users can view their own passwords"
    ON passwords FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own passwords" ON passwords;
CREATE POLICY "Users can insert their own passwords"
    ON passwords FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own passwords" ON passwords;
CREATE POLICY "Users can update their own passwords"
    ON passwords FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own passwords" ON passwords;
CREATE POLICY "Users can delete their own passwords"
    ON passwords FOR DELETE
    USING (auth.uid() = user_id);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_passwords_updated_at ON passwords;
CREATE TRIGGER update_passwords_updated_at BEFORE UPDATE ON passwords
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

REVOKE ALL ON TABLE public.passwords FROM PUBLIC, anon, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.passwords TO authenticated;
