-- Legacy Vault Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Files table
CREATE TABLE IF NOT EXISTS files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    file_name TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'documents',
    description TEXT,
    encryption_key TEXT NOT NULL, -- Server-wrapped file key. Never returned to the browser.
    storage_path TEXT NOT NULL UNIQUE, -- {userId}/{fileId} inside the private vault-files bucket.
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Beneficiaries table
CREATE TABLE IF NOT EXISTS beneficiaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    relation TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'inactive')),
    invited_at TIMESTAMPTZ,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(user_id, email)
);

-- File access permissions for beneficiaries
CREATE TABLE IF NOT EXISTS file_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    file_id UUID REFERENCES files(id) ON DELETE CASCADE NOT NULL,
    beneficiary_id UUID REFERENCES beneficiaries(id) ON DELETE CASCADE NOT NULL,
    access_type TEXT DEFAULT 'view' CHECK (access_type IN ('view', 'download')),
    granted_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    expires_at TIMESTAMPTZ,
    UNIQUE(file_id, beneficiary_id)
);

-- Activity log for audit trail
CREATE TABLE IF NOT EXISTS activity_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id UUID,
    metadata JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);
CREATE INDEX IF NOT EXISTS idx_files_category ON files(category);
CREATE INDEX IF NOT EXISTS idx_files_created_at ON files(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_beneficiaries_user_id ON beneficiaries(user_id);
CREATE INDEX IF NOT EXISTS idx_file_permissions_file_id ON file_permissions(file_id);
CREATE INDEX IF NOT EXISTS idx_file_permissions_beneficiary_id ON file_permissions(beneficiary_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON activity_log(created_at DESC);

-- Row Level Security Policies

-- Files RLS
ALTER TABLE files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own files" ON files;
CREATE POLICY "Users can view their own files"
    ON files FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own files" ON files;
CREATE POLICY "Users can insert their own files"
    ON files FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own files" ON files;
CREATE POLICY "Users can update their own files"
    ON files FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own files" ON files;
CREATE POLICY "Users can delete their own files"
    ON files FOR DELETE
    USING (auth.uid() = user_id);

-- Beneficiaries RLS
ALTER TABLE beneficiaries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own beneficiaries" ON beneficiaries;
CREATE POLICY "Users can view their own beneficiaries"
    ON beneficiaries FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own beneficiaries" ON beneficiaries;
CREATE POLICY "Users can insert their own beneficiaries"
    ON beneficiaries FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own beneficiaries" ON beneficiaries;
CREATE POLICY "Users can update their own beneficiaries"
    ON beneficiaries FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own beneficiaries" ON beneficiaries;
CREATE POLICY "Users can delete their own beneficiaries"
    ON beneficiaries FOR DELETE
    USING (auth.uid() = user_id);

-- File permissions RLS
ALTER TABLE file_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view permissions for their files" ON file_permissions;
CREATE POLICY "Users can view permissions for their files"
    ON file_permissions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM files
            WHERE files.id = file_permissions.file_id
            AND files.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can create permissions for their files" ON file_permissions;
CREATE POLICY "Users can create permissions for their files"
    ON file_permissions FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM files
            WHERE files.id = file_permissions.file_id
            AND files.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can update permissions for their files" ON file_permissions;
CREATE POLICY "Users can update permissions for their files"
    ON file_permissions FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM files
            WHERE files.id = file_permissions.file_id
            AND files.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can delete permissions for their files" ON file_permissions;
CREATE POLICY "Users can delete permissions for their files"
    ON file_permissions FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM files
            WHERE files.id = file_permissions.file_id
            AND files.user_id = auth.uid()
        )
    );

-- Activity log RLS
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own activity" ON activity_log;
CREATE POLICY "Users can view their own activity"
    ON activity_log FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own activity" ON activity_log;
CREATE POLICY "Users can insert their own activity"
    ON activity_log FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Functions

-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_files_updated_at ON files;
CREATE TRIGGER update_files_updated_at BEFORE UPDATE ON files
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_beneficiaries_updated_at ON beneficiaries;
CREATE TRIGGER update_beneficiaries_updated_at BEFORE UPDATE ON beneficiaries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Storage bucket
-- Note: Create this bucket in Supabase Dashboard > Storage
-- Bucket name: vault-files
-- Public: false
-- File size limit: 50MB (adjust as needed)
-- Allowed MIME types: All

-- The anon key must not read vault tables, even if row-level security is later disabled.
REVOKE ALL ON TABLE public.files FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (
    id,
    user_id,
    file_name,
    file_size,
    mime_type,
    category,
    description,
    created_at,
    updated_at
) ON TABLE public.files TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.files TO authenticated;

-- Apply database/storage-policies.sql after the private vault-files bucket exists.
-- Apply database/restore-security.sql to install invite tokens, grants, and the key reader.
