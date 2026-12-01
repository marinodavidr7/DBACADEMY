-- CNCS/quiz exam attempts (interactive exam UI)
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid text NOT NULL,
  course_id text NOT NULL,
  lesson_id text NOT NULL,
  exam_key text NOT NULL,
  score integer NOT NULL CHECK (score >= 0),
  total integer NOT NULL CHECK (total > 0),
  passed boolean NOT NULL DEFAULT false,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  marked jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NOT NULL DEFAULT now(),
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quiz_attempts_user_exam_idx ON public.quiz_attempts (user_uid, exam_key, created_at DESC);
CREATE INDEX IF NOT EXISTS quiz_attempts_course_idx ON public.quiz_attempts (course_id, lesson_id);

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

-- Student can read own attempts
DROP POLICY IF EXISTS "quiz_attempts_owner_read" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_owner_read" ON public.quiz_attempts
  FOR SELECT TO authenticated
  USING (user_uid = auth.uid()::text);

-- Student can insert own attempts
DROP POLICY IF EXISTS "quiz_attempts_owner_insert" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_owner_insert" ON public.quiz_attempts
  FOR INSERT TO authenticated
  WITH CHECK (user_uid = auth.uid()::text);

-- Service role full access (backend/admin)
DROP POLICY IF EXISTS "quiz_attempts_service_role_all" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_service_role_all" ON public.quiz_attempts
  FOR ALL TO service_role USING (true) WITH CHECK (true);
