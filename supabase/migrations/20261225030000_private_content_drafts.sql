-- Persist private content drafts separately from the anonymously readable site_content row.
-- Apply only after reviewing the target Supabase project and verifying the existing admin migration.

CREATE TABLE IF NOT EXISTS private.site_content_drafts (
    singleton_id smallint PRIMARY KEY DEFAULT 1,
    content jsonb NOT NULL,
    updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    published_at timestamptz,
    CONSTRAINT site_content_drafts_singleton CHECK (singleton_id = 1),
    CONSTRAINT site_content_drafts_content_object CHECK (
        pg_catalog.jsonb_typeof(content) = 'object'
        AND content ->> 'version' = '1'
        AND pg_catalog.jsonb_typeof(content -> 'site') = 'object'
        AND pg_catalog.jsonb_typeof(content -> 'categories') = 'array'
        AND pg_catalog.jsonb_typeof(content -> 'services') = 'array'
        AND pg_catalog.jsonb_typeof(content -> 'projects') = 'array'
        AND pg_catalog.jsonb_typeof(content -> 'articles') = 'array'
    )
);

REVOKE ALL ON TABLE private.site_content_drafts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_content_draft()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT draft.content
      FROM private.site_content_drafts AS draft
     WHERE draft.singleton_id = 1
       AND private.is_admin_session()
$function$;

CREATE OR REPLACE FUNCTION public.save_admin_content_draft(p_content jsonb)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF NOT private.is_admin_session()
       OR p_content IS NULL
       OR pg_catalog.jsonb_typeof(p_content) IS DISTINCT FROM 'object'
       OR p_content ->> 'version' IS DISTINCT FROM '1'
       OR pg_catalog.jsonb_typeof(p_content -> 'site') IS DISTINCT FROM 'object'
       OR pg_catalog.jsonb_typeof(p_content -> 'categories') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(p_content -> 'services') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(p_content -> 'projects') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(p_content -> 'articles') IS DISTINCT FROM 'array'
    THEN
        RETURN false;
    END IF;

    INSERT INTO private.site_content_drafts (singleton_id, content, updated_by, updated_at, published_at)
    VALUES (1, p_content, auth.uid(), pg_catalog.now(), NULL)
    ON CONFLICT (singleton_id) DO UPDATE
       SET content = EXCLUDED.content,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at,
           published_at = NULL;

    RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.publish_admin_content_draft(p_content jsonb)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_published_content jsonb;
BEGIN
    IF NOT private.is_admin_session()
       OR p_content IS NULL
       OR pg_catalog.jsonb_typeof(p_content) IS DISTINCT FROM 'object'
       OR p_content ->> 'version' IS DISTINCT FROM '1'
       OR pg_catalog.jsonb_typeof(p_content -> 'site') IS DISTINCT FROM 'object'
       OR pg_catalog.jsonb_typeof(p_content -> 'categories') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(p_content -> 'services') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(p_content -> 'projects') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_typeof(p_content -> 'articles') IS DISTINCT FROM 'array'
    THEN
        RETURN false;
    END IF;

    -- Keep hidden projects private instead of exposing their data via public SELECT on site_content.
    SELECT pg_catalog.jsonb_set(
               p_content,
               '{projects}',
               COALESCE(pg_catalog.jsonb_agg(project.value), '[]'::jsonb),
               true
           )
      INTO v_published_content
      FROM pg_catalog.jsonb_array_elements(p_content -> 'projects') AS project(value)
     WHERE project.value ->> 'visible' = 'true';

    INSERT INTO public.site_content (id, content)
    VALUES (1, v_published_content)
    ON CONFLICT (id) DO UPDATE
       SET content = EXCLUDED.content;

    INSERT INTO private.site_content_drafts (singleton_id, content, updated_by, updated_at, published_at)
    VALUES (1, p_content, auth.uid(), pg_catalog.now(), pg_catalog.now())
    ON CONFLICT (singleton_id) DO UPDATE
       SET content = EXCLUDED.content,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at,
           published_at = EXCLUDED.published_at;

    RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_admin_content_draft() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_admin_content_draft(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_admin_content_draft(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_content_draft() TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_admin_content_draft(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_admin_content_draft(jsonb) TO authenticated;
