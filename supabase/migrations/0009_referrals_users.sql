-- Referrals: codigo de referido y atribución en users + course_id opcional en referrals
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS referred_by TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_idx
  ON public.users (referral_code)
  WHERE referral_code IS NOT NULL;

ALTER TABLE public.referrals
  ADD COLUMN IF NOT EXISTS course_id TEXT;
