-- Migration 0011: Day 3 Authentication Profile Foundation
-- Safely initializes public.profiles for new and existing auth.users.
-- Grants only narrowly scoped self-profile SELECT access; operational RLS remains Day 4.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_full_name TEXT;
  v_avatar_url TEXT;
BEGIN
  -- Copy only safe identity fields; never copy privileged roles from user metadata.
  v_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := COALESCE(NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''), 'RestroPilot User');
  END IF;

  v_avatar_url := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', '')), '');

  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (NEW.id, NEW.email, v_full_name, v_avatar_url)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Idempotent backfill for existing development auth.users
INSERT INTO public.profiles (id, email, full_name, avatar_url)
SELECT
  u.id,
  u.email,
  COALESCE(
    NULLIF(trim(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), ''),
    NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''),
    'RestroPilot User'
  ),
  NULLIF(trim(COALESCE(u.raw_user_meta_data ->> 'avatar_url', '')), '')
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

-- Narrowly scoped authenticated self-profile SELECT policy only
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
