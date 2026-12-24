-- Private lead storage. Public submissions must pass through the rate-limited Edge Function.

CREATE TABLE IF NOT EXISTS public.inquiries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
    phone text CHECK (phone IS NULL OR length(phone) <= 40),
    category text CHECK (category IS NULL OR length(category) <= 80),
    budget text CHECK (budget IS NULL OR length(budget) <= 80),
    message text NOT NULL CHECK (length(message) BETWEEN 10 AND 5000),
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'responded', 'in_progress', 'completed', 'archived')),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS inquiries_status_created_idx
    ON public.inquiries (status, created_at DESC);
CREATE INDEX IF NOT EXISTS inquiries_created_idx
    ON public.inquiries (created_at DESC);

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.inquiries FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.inquiries TO authenticated;

DROP POLICY IF EXISTS inquiries_admin_select ON public.inquiries;
CREATE POLICY inquiries_admin_select
    ON public.inquiries FOR SELECT
    TO authenticated
    USING (private.is_admin_session());

DROP POLICY IF EXISTS inquiries_admin_update ON public.inquiries;
CREATE POLICY inquiries_admin_update
    ON public.inquiries FOR UPDATE
    TO authenticated
    USING (private.is_admin_session())
    WITH CHECK (private.is_admin_session());

CREATE TABLE IF NOT EXISTS private.inquiry_rate_limits (
    ip_fingerprint text PRIMARY KEY CHECK (length(ip_fingerprint) = 64),
    window_started_at timestamptz NOT NULL,
    submission_count integer NOT NULL CHECK (submission_count > 0)
);
REVOKE ALL ON TABLE private.inquiry_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_public_inquiry(
    p_name text,
    p_email text,
    p_phone text,
    p_category text,
    p_budget text,
    p_message text,
    p_ip_fingerprint text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_count integer;
BEGIN
    IF p_ip_fingerprint IS NULL OR p_ip_fingerprint !~ '^[0-9a-f]{64}$'
       OR p_name IS NULL OR length(pg_catalog.btrim(p_name)) NOT BETWEEN 1 AND 120
       OR p_email IS NULL OR length(pg_catalog.btrim(p_email)) NOT BETWEEN 3 AND 254
       OR p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
       OR p_phone IS NOT NULL AND length(pg_catalog.btrim(p_phone)) > 40
       OR p_category IS NOT NULL AND length(pg_catalog.btrim(p_category)) > 80
       OR p_budget IS NOT NULL AND length(pg_catalog.btrim(p_budget)) > 80
       OR p_message IS NULL OR length(pg_catalog.btrim(p_message)) NOT BETWEEN 10 AND 5000
    THEN
        RETURN false;
    END IF;

    -- Keep only short-lived keyed fingerprints; raw client IPs are never stored.
    DELETE FROM private.inquiry_rate_limits
    WHERE window_started_at < pg_catalog.now() - interval '7 days';

    INSERT INTO private.inquiry_rate_limits (ip_fingerprint, window_started_at, submission_count)
    VALUES (p_ip_fingerprint, pg_catalog.now(), 1)
    ON CONFLICT (ip_fingerprint) DO UPDATE
       SET window_started_at = CASE
               WHEN private.inquiry_rate_limits.window_started_at <= pg_catalog.now() - interval '1 hour'
               THEN pg_catalog.now()
               ELSE private.inquiry_rate_limits.window_started_at
           END,
           submission_count = CASE
               WHEN private.inquiry_rate_limits.window_started_at <= pg_catalog.now() - interval '1 hour'
               THEN 1
               ELSE private.inquiry_rate_limits.submission_count + 1
           END
    RETURNING submission_count INTO v_count;

    IF v_count > 5 THEN
        RETURN false;
    END IF;

    INSERT INTO public.inquiries (name, email, phone, category, budget, message)
    VALUES (
        pg_catalog.btrim(p_name),
        pg_catalog.lower(pg_catalog.btrim(p_email)),
        NULLIF(pg_catalog.btrim(p_phone), ''),
        NULLIF(pg_catalog.btrim(p_category), ''),
        NULLIF(pg_catalog.btrim(p_budget), ''),
        pg_catalog.btrim(p_message)
    );

    RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_public_inquiry(text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_inquiry(text, text, text, text, text, text, text) TO service_role;
