-- Fix for Signup Error: "Database error saving new user"
-- This script drops the problematic trigger and re-creates it with error handling.

-- 1. Drop existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created_link_beneficiary ON auth.users;
DROP FUNCTION IF EXISTS link_beneficiary_on_signup();

-- 2. Ensure column exists
ALTER TABLE beneficiaries 
ADD COLUMN IF NOT EXISTS linked_user_id UUID REFERENCES auth.users(id);

-- 3. Re-create function with exception handling
CREATE OR REPLACE FUNCTION link_beneficiary_on_signup()
RETURNS TRIGGER AS $$
BEGIN
    BEGIN
        UPDATE beneficiaries
        SET linked_user_id = NEW.id,
            status = 'active', 
            accepted_at = NOW()
        WHERE email = NEW.email;
    EXCEPTION WHEN OTHERS THEN
        -- Log error to Postgres logs but don't fail the transaction
        RAISE WARNING 'Failed to link beneficiary for user %: %', NEW.email, SQLERRM;
    END;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Re-create trigger
CREATE TRIGGER on_auth_user_created_link_beneficiary
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION link_beneficiary_on_signup();
