-- Firm logo bucket and branding reads. Apply after database/firm-invites.sql.
-- Safe to re-run.
-- firm_invite_branding returns only the firm name, logo path, and color.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'firm-assets',
    'firm-assets',
    true,
    524288,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 524288,
    allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "Public can read firm assets" ON storage.objects;
CREATE POLICY "Public can read firm assets"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'firm-assets');

DROP POLICY IF EXISTS "Firm owners can upload their logo" ON storage.objects;
CREATE POLICY "Firm owners can upload their logo"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'firm-assets'
    AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
    AND public.is_firm_owner(((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "Firm owners can replace their logo" ON storage.objects;
CREATE POLICY "Firm owners can replace their logo"
ON storage.objects FOR UPDATE
TO authenticated
USING (
    bucket_id = 'firm-assets'
    AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
    AND public.is_firm_owner(((storage.foldername(name))[1])::uuid)
)
WITH CHECK (
    bucket_id = 'firm-assets'
    AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
    AND public.is_firm_owner(((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "Firm owners can delete their logo" ON storage.objects;
CREATE POLICY "Firm owners can delete their logo"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'firm-assets'
    AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
    AND public.is_firm_owner(((storage.foldername(name))[1])::uuid)
);

CREATE OR REPLACE FUNCTION public.firm_invite_branding(p_token text)
RETURNS TABLE (firm_name text, logo_path text, brand_color text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
    SELECT f.name, f.logo_path, f.brand_color
    FROM public.firm_clients c
    JOIN public.firms f ON f.id = c.firm_id
    WHERE p_token ~ '^[A-Za-z0-9_-]{43}$'
      AND c.invite_token_hash = encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
      AND c.status = 'invited'
      AND (c.invite_expires_at IS NULL OR c.invite_expires_at > NOW());
$$;

REVOKE ALL ON FUNCTION public.firm_invite_branding(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.firm_invite_branding(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_firm_branding(
    p_firm_id uuid,
    p_name text,
    p_brand_color text,
    p_support_email text,
    p_logo_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_firm_owner(p_firm_id) THEN
        RAISE EXCEPTION 'not allowed';
    END IF;
    IF p_name IS NULL OR length(btrim(p_name)) = 0 OR length(p_name) > 200 THEN
        RAISE EXCEPTION 'firm name is required';
    END IF;
    IF p_brand_color IS NOT NULL AND p_brand_color !~ '^#[0-9a-fA-F]{6}$' THEN
        RAISE EXCEPTION 'brand color must be a hex color';
    END IF;
    IF p_support_email IS NOT NULL AND p_support_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN
        RAISE EXCEPTION 'support email is not valid';
    END IF;
    IF p_logo_path IS NOT NULL AND p_logo_path !~ ('^' || p_firm_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](png|jpg|webp)$') THEN
        RAISE EXCEPTION 'logo path is not valid';
    END IF;

    UPDATE public.firms
    SET name = btrim(p_name),
        brand_color = p_brand_color,
        support_email = p_support_email,
        logo_path = COALESCE(p_logo_path, logo_path),
        updated_at = NOW()
    WHERE id = p_firm_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_firm_branding(uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_firm_branding(uuid, text, text, text, text) TO authenticated;
