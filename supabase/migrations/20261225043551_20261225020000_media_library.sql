-- Private-first media library for the existing single-admin portfolio.
-- Apply only after confirming the connected Supabase project, plan, quota and
-- project-wide upload limit. Never replace the service-role key with a browser key.

DO $migration$
DECLARE
    v_allowed_mime_types text[] := ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'video/mp4',
        'video/webm',
        'application/vnd.android.package-archive',
        'application/zip',
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/csv'
    ];
BEGIN
    -- The handoff states no Storage buckets exist. Upsert by these explicit IDs
    -- so rerunning this migration restores only this feature's intended policy.
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
        ('media-drafts', 'media-drafts', false, 50000000, v_allowed_mime_types),
        ('media-public', 'media-public', true, 50000000, v_allowed_mime_types)
    ON CONFLICT (id) DO UPDATE
       SET name = EXCLUDED.name,
           public = EXCLUDED.public,
           file_size_limit = EXCLUDED.file_size_limit,
           allowed_mime_types = EXCLUDED.allowed_mime_types;
END;
$migration$;

CREATE TABLE IF NOT EXISTS public.media_assets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
    original_name text NOT NULL CHECK (length(original_name) BETWEEN 1 AND 255),
    display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 255),
    mime_type text NOT NULL,
    file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 50000000),
    file_type text NOT NULL CHECK (file_type IN ('image', 'video', 'document', 'archive')),
    draft_path text NOT NULL UNIQUE,
    public_path text UNIQUE,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    tags text[] NOT NULL DEFAULT '{}'::text[] CHECK (cardinality(tags) <= 30),
    created_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    CONSTRAINT media_assets_object_paths_are_namespaced CHECK (
        draft_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,110}$'
        AND (public_path IS NULL OR public_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,180}$')
    ),
    CONSTRAINT media_assets_status_matches_public_path CHECK (
        (status = 'draft' AND public_path IS NULL AND published_at IS NULL)
        OR (status = 'published' AND public_path IS NOT NULL AND published_at IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS media_assets_created_at_idx
    ON public.media_assets (created_at DESC);
CREATE INDEX IF NOT EXISTS media_assets_category_idx
    ON public.media_assets (file_type, status);

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.media_assets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.media_assets TO authenticated;

DROP POLICY IF EXISTS media_assets_admin_select ON public.media_assets;
CREATE POLICY media_assets_admin_select
    ON public.media_assets FOR SELECT
    TO authenticated
    USING (private.is_admin_session());

DROP POLICY IF EXISTS media_assets_admin_insert ON public.media_assets;
CREATE POLICY media_assets_admin_insert
    ON public.media_assets FOR INSERT
    TO authenticated
    WITH CHECK (private.is_admin_session() AND created_by = auth.uid());

DROP POLICY IF EXISTS media_assets_admin_update ON public.media_assets;
CREATE POLICY media_assets_admin_update
    ON public.media_assets FOR UPDATE
    TO authenticated
    USING (private.is_admin_session())
    WITH CHECK (private.is_admin_session() AND created_by = auth.uid());

DROP POLICY IF EXISTS media_assets_admin_delete ON public.media_assets;
CREATE POLICY media_assets_admin_delete
    ON public.media_assets FOR DELETE
    TO authenticated
    USING (private.is_admin_session());

-- Exact bucket scoping is intentional: public download access comes from the
-- public bucket setting, not from a permissive SELECT policy on storage.objects.
DROP POLICY IF EXISTS media_drafts_admin_select ON storage.objects;
CREATE POLICY media_drafts_admin_select
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'media-drafts' AND private.is_admin_session());

DROP POLICY IF EXISTS media_drafts_admin_insert ON storage.objects;
CREATE POLICY media_drafts_admin_insert
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'media-drafts' AND private.is_admin_session());

DROP POLICY IF EXISTS media_drafts_admin_update ON storage.objects;
CREATE POLICY media_drafts_admin_update
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (bucket_id = 'media-drafts' AND private.is_admin_session())
    WITH CHECK (bucket_id = 'media-drafts' AND private.is_admin_session());

DROP POLICY IF EXISTS media_drafts_admin_delete ON storage.objects;
CREATE POLICY media_drafts_admin_delete
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'media-drafts' AND private.is_admin_session());

DROP POLICY IF EXISTS media_public_admin_select ON storage.objects;
CREATE POLICY media_public_admin_select
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'media-public' AND private.is_admin_session());

DROP POLICY IF EXISTS media_public_admin_insert ON storage.objects;
CREATE POLICY media_public_admin_insert
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'media-public' AND private.is_admin_session());

DROP POLICY IF EXISTS media_public_admin_update ON storage.objects;
CREATE POLICY media_public_admin_update
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (bucket_id = 'media-public' AND private.is_admin_session())
    WITH CHECK (bucket_id = 'media-public' AND private.is_admin_session());

DROP POLICY IF EXISTS media_public_admin_delete ON storage.objects;
CREATE POLICY media_public_admin_delete
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'media-public' AND private.is_admin_session());
