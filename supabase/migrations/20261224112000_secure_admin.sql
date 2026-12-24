-- Secure single-admin bootstrap and session-bound write authorization.
-- Public site content remains readable; all mutations require a verified admin
-- claim plus a live, signed Supabase Auth session_id claim.

CREATE SCHEMA IF NOT EXISTS private;

-- API roles must not inspect or mutate bootstrap/session state directly.
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS private.admin_bootstrap_allowlist (
    email text PRIMARY KEY,
    username text NOT NULL UNIQUE,
    consumed_at timestamptz,
    consumed_by uuid,
    CONSTRAINT admin_bootstrap_email_lowercase CHECK (email = lower(email)),
    CONSTRAINT admin_bootstrap_username_nonempty CHECK (length(username) > 0),
    CONSTRAINT admin_bootstrap_consumption_pair CHECK (
        (consumed_at IS NULL AND consumed_by IS NULL)
        OR (consumed_at IS NOT NULL AND consumed_by IS NOT NULL)
    )
);

-- The single approved bootstrap identity. This is configuration, not a password
-- or credential; the administrator sets their password through Supabase Auth.
INSERT INTO private.admin_bootstrap_allowlist (email, username)
VALUES ('ketabban8@gmail.com', 'mehrdad.veysi')
ON CONFLICT (email) DO NOTHING;

CREATE TABLE IF NOT EXISTS private.admin_users (
    singleton_id smallint PRIMARY KEY DEFAULT 1,
    user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
    username text NOT NULL UNIQUE,
    email text NOT NULL,
    claimed_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT admin_users_singleton CHECK (singleton_id = 1),
    CONSTRAINT admin_users_username CHECK (username = 'mehrdad.veysi'),
    CONSTRAINT admin_users_email CHECK (email = 'ketabban8@gmail.com')
);

CREATE TABLE IF NOT EXISTS private.admin_sessions (
    session_id text PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES private.admin_users(user_id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    CONSTRAINT admin_session_id_nonempty CHECK (length(session_id) > 0),
    CONSTRAINT admin_session_four_hour_max CHECK (
        expires_at > created_at AND expires_at <= created_at + interval '4 hours'
    )
);

CREATE INDEX IF NOT EXISTS admin_sessions_user_id_idx
    ON private.admin_sessions (user_id);

REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA private FROM PUBLIC, anon, authenticated;

-- Default-deny privilege posture for the public content table. Create it if not
-- present; do not overwrite existing site content or perform destructive DDL.
CREATE TABLE IF NOT EXISTS public.site_content (
    id smallint PRIMARY KEY DEFAULT 1,
    content jsonb NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT site_content_singleton CHECK (id = 1)
);

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content FORCE ROW LEVEL SECURITY;

-- Signed token claim, administrator identity, and non-revoked, unexpired session
-- must all agree. The function has no caller-controlled arguments.
CREATE OR REPLACE FUNCTION private.is_admin_session()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND NULLIF(auth.jwt() ->> 'session_id', '') IS NOT NULL
       AND EXISTS (
            SELECT 1
            FROM private.admin_users AS admin
            JOIN private.admin_sessions AS session
              ON session.user_id = admin.user_id
            WHERE admin.user_id = auth.uid()
              AND session.session_id = auth.jwt() ->> 'session_id'
              AND session.revoked_at IS NULL
              AND session.expires_at > pg_catalog.now()
       );
$function$;

REVOKE ALL ON TABLE public.site_content FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.site_content TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.site_content TO authenticated;

DROP POLICY IF EXISTS site_content_public_select ON public.site_content;
CREATE POLICY site_content_public_select
    ON public.site_content FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS site_content_admin_insert ON public.site_content;
CREATE POLICY site_content_admin_insert
    ON public.site_content FOR INSERT
    TO authenticated
    WITH CHECK (private.is_admin_session());

DROP POLICY IF EXISTS site_content_admin_update ON public.site_content;
CREATE POLICY site_content_admin_update
    ON public.site_content FOR UPDATE
    TO authenticated
    USING (private.is_admin_session())
    WITH CHECK (private.is_admin_session());

DROP POLICY IF EXISTS site_content_admin_delete ON public.site_content;
CREATE POLICY site_content_admin_delete
    ON public.site_content FOR DELETE
    TO authenticated
    USING (private.is_admin_session());

REVOKE ALL ON FUNCTION private.is_admin_session() FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin_session() TO authenticated;

-- Only reveals whether the single admin slot is available; it exposes no user
-- identifiers, email, or allowlist details.
CREATE OR REPLACE FUNCTION public.get_admin_setup_status()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT NOT EXISTS (SELECT 1 FROM private.admin_users WHERE singleton_id = 1);
$function$;

-- A verified Auth identity matching the one configured address may claim the
-- sole slot once. Repeat claims by that same UID are successful and idempotent.
CREATE OR REPLACE FUNCTION public.claim_initial_admin()
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_email text;
    v_confirmed_at timestamptz;
    v_username text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN false;
    END IF;

    SELECT pg_catalog.lower(u.email), u.email_confirmed_at
      INTO v_email, v_confirmed_at
      FROM auth.users AS u
     WHERE u.id = v_uid;

    IF v_confirmed_at IS NULL OR v_email IS DISTINCT FROM 'ketabban8@gmail.com' THEN
        RETURN false;
    END IF;

    -- Serialize concurrent claim attempts; only one transaction can consume
    -- the configured allowlist row and insert the singleton admin record.
    PERFORM pg_catalog.pg_advisory_xact_lock(20261224112000::bigint);

    IF EXISTS (
        SELECT 1 FROM private.admin_users AS admin WHERE admin.singleton_id = 1
    ) THEN
        RETURN EXISTS (
            SELECT 1 FROM private.admin_users AS admin
             WHERE admin.singleton_id = 1 AND admin.user_id = v_uid
        );
    END IF;

    SELECT allowlist.username
      INTO v_username
      FROM private.admin_bootstrap_allowlist AS allowlist
     WHERE allowlist.email = v_email
       AND allowlist.username = 'mehrdad.veysi'
       AND allowlist.consumed_at IS NULL
     FOR UPDATE;

    IF v_username IS NULL THEN
        RETURN false;
    END IF;

    INSERT INTO private.admin_users (singleton_id, user_id, username, email)
    VALUES (1, v_uid, v_username, v_email);

    UPDATE private.admin_bootstrap_allowlist
       SET consumed_at = pg_catalog.now(), consumed_by = v_uid
     WHERE email = v_email AND consumed_at IS NULL;

    RETURN true;
END;
$function$;

-- Store the signed Auth session ID once per login. Its expiry is anchored to
-- creation time, and an existing row is never extended by repeated calls.
CREATE OR REPLACE FUNCTION public.register_admin_session()
RETURNS timestamptz
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_session_id text := NULLIF(auth.jwt() ->> 'session_id', '');
    v_expiry timestamptz;
    v_now timestamptz := pg_catalog.now();
BEGIN
    IF v_uid IS NULL OR v_session_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM private.admin_users AS admin WHERE admin.user_id = v_uid
    ) THEN
        RETURN NULL;
    END IF;

    INSERT INTO private.admin_sessions (session_id, user_id, created_at, expires_at)
    VALUES (v_session_id, v_uid, v_now, v_now + interval '4 hours')
    ON CONFLICT (session_id) DO NOTHING;

    SELECT session.expires_at
      INTO v_expiry
      FROM private.admin_sessions AS session
     WHERE session.session_id = v_session_id
       AND session.user_id = v_uid
       AND session.revoked_at IS NULL
       AND session.expires_at > v_now;

    RETURN v_expiry;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_admin_session_status()
RETURNS TABLE (active boolean, expires_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT COALESCE(session.revoked_at IS NULL AND session.expires_at > pg_catalog.now(), false),
           session.expires_at
      FROM (SELECT 1) AS singleton
      LEFT JOIN private.admin_sessions AS session
        ON session.session_id = NULLIF(auth.jwt() ->> 'session_id', '')
       AND session.user_id = auth.uid()
       AND EXISTS (
            SELECT 1 FROM private.admin_users AS admin
             WHERE admin.user_id = auth.uid()
       );
$function$;

CREATE OR REPLACE FUNCTION public.revoke_my_admin_sessions()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_uid uuid := auth.uid();
    v_count integer;
BEGIN
    IF v_uid IS NULL THEN
        RETURN 0;
    END IF;

    UPDATE private.admin_sessions AS session
       SET revoked_at = pg_catalog.now()
     WHERE session.user_id = v_uid
       AND session.revoked_at IS NULL;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$function$;

-- RPCs are unavailable to PUBLIC by default; expose only the intended calls to
-- signed-in clients (setup status is intentionally readable before sign-in).
REVOKE ALL ON FUNCTION public.get_admin_setup_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_initial_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_admin_session() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_admin_session_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.revoke_my_admin_sessions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_setup_status() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_admin_session() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_session_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_my_admin_sessions() TO authenticated;

-- Do not grant TRUNCATE (or DDL privileges) on site_content to API roles.
