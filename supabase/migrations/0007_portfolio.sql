-- DBACADEMY — Migration 007: Portfolio
-- Portafolio público/privado de usuarios (estudiantes, instructores, admin).
-- App separada (portfolio.dbacademy.com/{slug}) usando la misma base de datos.
-- Convenciones: tablas portfolio_*, user_uid referencia users(uid).

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') THEN
    CREATE EXTENSION IF NOT EXISTS pgcrypto;
  END IF;
END $$;

-- ------------------------------ portfolio_profiles ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid TEXT NOT NULL UNIQUE REFERENCES public.users(uid) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  headline TEXT,
  bio TEXT,
  location TEXT,
  email_public TEXT,
  phone_public TEXT,
  website_url TEXT,
  profile_image_url TEXT,
  profile_image_source TEXT NOT NULL DEFAULT 'none' CHECK (profile_image_source IN ('none', 'url', 'upload', 'admin_upload')),
  cover_image_url TEXT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'hidden', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT portfolio_profiles_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

CREATE INDEX IF NOT EXISTS portfolio_profiles_public_idx ON public.portfolio_profiles (is_public, status);
CREATE INDEX IF NOT EXISTS portfolio_profiles_slug_idx ON public.portfolio_profiles (slug);

-- ------------------------------ portfolio_social_links ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolio_profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'other',
  label TEXT,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portfolio_social_links_portfolio_idx ON public.portfolio_social_links (portfolio_id, sort_order);

-- ------------------------------ portfolio_experience ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_experience (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolio_profiles(id) ON DELETE CASCADE,
  company TEXT NOT NULL,
  role_title TEXT NOT NULL,
  employment_type TEXT,
  location TEXT,
  start_date DATE NOT NULL,
  end_date DATE,
  is_current BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portfolio_experience_portfolio_idx ON public.portfolio_experience (portfolio_id, start_date DESC);

-- ------------------------------ portfolio_projects ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolio_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT,
  description TEXT,
  project_url TEXT,
  repo_url TEXT,
  image_url TEXT,
  image_source TEXT NOT NULL DEFAULT 'none' CHECK (image_source IN ('none', 'url', 'admin_upload')),
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_date DATE,
  end_date DATE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portfolio_projects_portfolio_idx ON public.portfolio_projects (portfolio_id, sort_order);

-- ------------------------------ portfolio_education ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolio_profiles(id) ON DELETE CASCADE,
  institution TEXT NOT NULL,
  degree TEXT,
  field_of_study TEXT,
  start_date DATE,
  end_date DATE,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portfolio_education_portfolio_idx ON public.portfolio_education (portfolio_id, sort_order);

-- ------------------------------ portfolio_skills ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolio_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  level TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portfolio_skills_portfolio_idx ON public.portfolio_skills (portfolio_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS portfolio_skills_unique_name_idx ON public.portfolio_skills (portfolio_id, lower(name));

-- ------------------------------ portfolio_certificates ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.portfolio_profiles(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('dbacademy', 'external')),
  dbacademy_certificate_id TEXT REFERENCES public.certificates(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  issuer TEXT NOT NULL,
  issue_date DATE,
  expiration_date DATE,
  credential_id TEXT,
  credential_url TEXT,
  image_url TEXT,
  image_source TEXT NOT NULL DEFAULT 'external_url' CHECK (image_source IN ('dbacademy', 'external_url', 'admin_upload')),
  file_type TEXT NOT NULL DEFAULT 'image' CHECK (file_type = 'image'),
  verification_status TEXT NOT NULL DEFAULT 'self_reported' CHECK (verification_status IN ('verified', 'self_reported')),
  is_visible BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by_uid TEXT REFERENCES public.users(uid) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT portfolio_certificates_source_check CHECK (
    (source = 'dbacademy' AND dbacademy_certificate_id IS NOT NULL)
    OR (source = 'external' AND image_url IS NOT NULL)
  )
);

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'portfolio_certificates'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'portfolio_certificates_source_check'
  ) THEN
    ALTER TABLE public.portfolio_certificates
      ADD CONSTRAINT portfolio_certificates_source_check CHECK (
        (source = 'dbacademy' AND dbacademy_certificate_id IS NOT NULL)
        OR (source = 'external' AND image_url IS NOT NULL)
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS portfolio_certificates_portfolio_idx ON public.portfolio_certificates (portfolio_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS portfolio_certificates_dbacademy_unique_idx
  ON public.portfolio_certificates (portfolio_id, dbacademy_certificate_id)
  WHERE source = 'dbacademy' AND dbacademy_certificate_id IS NOT NULL;

-- ------------------------------ portfolio_asset_uploads ------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_asset_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID REFERENCES public.portfolio_profiles(id) ON DELETE SET NULL,
  uploaded_by_uid TEXT NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  uploaded_by_role TEXT NOT NULL DEFAULT 'user' CHECK (uploaded_by_role IN ('user', 'admin')),
  asset_type TEXT NOT NULL CHECK (asset_type IN ('profile_image', 'project_image', 'certificate_image', 'other')),
  storage_bucket TEXT NOT NULL DEFAULT 'portfolio-assets',
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portfolio_asset_uploads_portfolio_idx ON public.portfolio_asset_uploads (portfolio_id, created_at DESC);
CREATE INDEX IF NOT EXISTS portfolio_asset_uploads_user_idx ON public.portfolio_asset_uploads (uploaded_by_uid, created_at DESC);

-- ------------------------------ RLS ------------------------------
ALTER TABLE public.portfolio_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_asset_uploads ENABLE ROW LEVEL SECURITY;

-- Helper: portfolio is public
-- (usamos EXISTS inline en políticas para claridad)

-- Public read: perfil público activo
DROP POLICY IF EXISTS "portfolio_profiles_public_read" ON public.portfolio_profiles;
CREATE POLICY "portfolio_profiles_public_read" ON public.portfolio_profiles
  FOR SELECT TO public
  USING (is_public = true AND status = 'active');

-- Owner read/write
DROP POLICY IF EXISTS "portfolio_profiles_owner_read" ON public.portfolio_profiles;
CREATE POLICY "portfolio_profiles_owner_read" ON public.portfolio_profiles
  FOR SELECT TO authenticated
  USING (auth.uid()::text = user_uid);

DROP POLICY IF EXISTS "portfolio_profiles_owner_insert" ON public.portfolio_profiles;
CREATE POLICY "portfolio_profiles_owner_insert" ON public.portfolio_profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid()::text = user_uid);

DROP POLICY IF EXISTS "portfolio_profiles_owner_update" ON public.portfolio_profiles;
CREATE POLICY "portfolio_profiles_owner_update" ON public.portfolio_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid()::text = user_uid)
  WITH CHECK (auth.uid()::text = user_uid);

DROP POLICY IF EXISTS "portfolio_profiles_owner_delete" ON public.portfolio_profiles;
CREATE POLICY "portfolio_profiles_owner_delete" ON public.portfolio_profiles
  FOR DELETE TO authenticated
  USING (auth.uid()::text = user_uid);

-- Child tables: public read if parent portfolio public/active and row visible
DROP POLICY IF EXISTS "portfolio_social_links_public_read" ON public.portfolio_social_links;
CREATE POLICY "portfolio_social_links_public_read" ON public.portfolio_social_links
  FOR SELECT TO public
  USING (
    is_visible = true AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.is_public = true AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "portfolio_experience_public_read" ON public.portfolio_experience;
CREATE POLICY "portfolio_experience_public_read" ON public.portfolio_experience
  FOR SELECT TO public
  USING (
    is_visible = true AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.is_public = true AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "portfolio_projects_public_read" ON public.portfolio_projects;
CREATE POLICY "portfolio_projects_public_read" ON public.portfolio_projects
  FOR SELECT TO public
  USING (
    is_visible = true AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.is_public = true AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "portfolio_education_public_read" ON public.portfolio_education;
CREATE POLICY "portfolio_education_public_read" ON public.portfolio_education
  FOR SELECT TO public
  USING (
    is_visible = true AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.is_public = true AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "portfolio_skills_public_read" ON public.portfolio_skills;
CREATE POLICY "portfolio_skills_public_read" ON public.portfolio_skills
  FOR SELECT TO public
  USING (
    is_visible = true AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.is_public = true AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "portfolio_certificates_public_read" ON public.portfolio_certificates;
CREATE POLICY "portfolio_certificates_public_read" ON public.portfolio_certificates
  FOR SELECT TO public
  USING (
    is_visible = true AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.is_public = true AND p.status = 'active'
    )
  );

-- Owner CRUD for child tables
DROP POLICY IF EXISTS "portfolio_social_links_owner_all" ON public.portfolio_social_links;
CREATE POLICY "portfolio_social_links_owner_all" ON public.portfolio_social_links
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text));

DROP POLICY IF EXISTS "portfolio_experience_owner_all" ON public.portfolio_experience;
CREATE POLICY "portfolio_experience_owner_all" ON public.portfolio_experience
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text));

DROP POLICY IF EXISTS "portfolio_projects_owner_all" ON public.portfolio_projects;
CREATE POLICY "portfolio_projects_owner_all" ON public.portfolio_projects
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text));

DROP POLICY IF EXISTS "portfolio_education_owner_all" ON public.portfolio_education;
CREATE POLICY "portfolio_education_owner_all" ON public.portfolio_education
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text));

DROP POLICY IF EXISTS "portfolio_skills_owner_all" ON public.portfolio_skills;
CREATE POLICY "portfolio_skills_owner_all" ON public.portfolio_skills
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text));

DROP POLICY IF EXISTS "portfolio_certificates_owner_all" ON public.portfolio_certificates;
CREATE POLICY "portfolio_certificates_owner_all" ON public.portfolio_certificates
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM public.portfolio_profiles p WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text));

-- Asset uploads: owner read own, insert own profile image; admin via service_role
DROP POLICY IF EXISTS "portfolio_asset_uploads_owner_read" ON public.portfolio_asset_uploads;
CREATE POLICY "portfolio_asset_uploads_owner_read" ON public.portfolio_asset_uploads
  FOR SELECT TO authenticated
  USING (uploaded_by_uid = auth.uid()::text);

DROP POLICY IF EXISTS "portfolio_asset_uploads_owner_insert_profile" ON public.portfolio_asset_uploads;
CREATE POLICY "portfolio_asset_uploads_owner_insert_profile" ON public.portfolio_asset_uploads
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by_uid = auth.uid()::text
    AND uploaded_by_role = 'user'
    AND asset_type = 'profile_image'
    AND EXISTS (
      SELECT 1 FROM public.portfolio_profiles p
      WHERE p.id = portfolio_id AND p.user_uid = auth.uid()::text
    )
  );

-- service_role bypass for backend/admin operations
DROP POLICY IF EXISTS "portfolio_profiles_service_role_all" ON public.portfolio_profiles;
CREATE POLICY "portfolio_profiles_service_role_all" ON public.portfolio_profiles FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_social_links_service_role_all" ON public.portfolio_social_links;
CREATE POLICY "portfolio_social_links_service_role_all" ON public.portfolio_social_links FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_experience_service_role_all" ON public.portfolio_experience;
CREATE POLICY "portfolio_experience_service_role_all" ON public.portfolio_experience FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_projects_service_role_all" ON public.portfolio_projects;
CREATE POLICY "portfolio_projects_service_role_all" ON public.portfolio_projects FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_education_service_role_all" ON public.portfolio_education;
CREATE POLICY "portfolio_education_service_role_all" ON public.portfolio_education FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_skills_service_role_all" ON public.portfolio_skills;
CREATE POLICY "portfolio_skills_service_role_all" ON public.portfolio_skills FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_certificates_service_role_all" ON public.portfolio_certificates;
CREATE POLICY "portfolio_certificates_service_role_all" ON public.portfolio_certificates FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "portfolio_asset_uploads_service_role_all" ON public.portfolio_asset_uploads;
CREATE POLICY "portfolio_asset_uploads_service_role_all" ON public.portfolio_asset_uploads FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMENT ON TABLE public.portfolio_profiles IS 'Portafolio público/privado por usuario. 1:1 con users.uid';
COMMENT ON TABLE public.portfolio_certificates IS 'Certificados DB Academy (auto-vinculados) y externos (URL imagen, sin PDF)';
