-- ====================================================================
-- YUHQUIZ MIGRATION: 20261214_multi_school_scope.sql
-- 1. Chuẩn hóa danh mục Trường học (public.schools) thay cho free-text.
-- 2. Gắn school_id cho profiles, classrooms, exams (đồng bộ ngược cột school text).
-- 3. Mở rộng phạm vi đề thi (visibility: 'public' | 'school' | 'class')
--    cập nhật can_access_exam, check_exam_schedule, public_exams, leaderboard.
-- ====================================================================

-- 1. HÀM CHUẨN HÓA KHÓA TÊN TRƯỜNG ------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_school_key(p_name text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, extensions AS $$
  SELECT NULLIF(
    trim(
      regexp_replace(
        regexp_replace(
          replace(replace(lower(unaccent(coalesce(p_name, ''))), 'đ', 'd'), 'Đ', 'd'),
          '[^a-z0-9\s]+', ' ', 'g'
        ),
        '\s+', ' ', 'g'
      )
    ),
    ''
  );
$$;

-- 2. BẢNG DANH MỤC TRƯỜNG HỌC (public.schools) ------------------------------
CREATE TABLE IF NOT EXISTS public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  normalized_key text UNIQUE NOT NULL,
  short_name text,
  province text,
  is_verified boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE
  v_trgm_schema text;
BEGIN
  SELECT n.nspname INTO v_trgm_schema
  FROM pg_opclass oc
  JOIN pg_namespace n ON n.oid = oc.opcnamespace
  WHERE oc.opcname = 'gin_trgm_ops'
  LIMIT 1;

  IF v_trgm_schema IS NOT NULL THEN
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS idx_schools_norm_trgm ON public.schools USING gin (normalized_key %I.gin_trgm_ops)',
      v_trgm_schema
    );
  END IF;
END $$;

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS schools_select_all ON public.schools;
CREATE POLICY schools_select_all ON public.schools
  FOR SELECT TO anon, authenticated
  USING (true);

REVOKE INSERT, UPDATE, DELETE ON public.schools FROM anon, authenticated;

-- Seed danh mục trường phổ biến ban đầu (idempotent)
INSERT INTO public.schools (name, normalized_key, is_verified)
SELECT v.name, public.normalize_school_key(v.name), true
FROM (VALUES
  ('THPT Nguyễn Khuyến - Lê Thánh Tông'),
  ('THPT Tam Đảo 2'),
  ('THPT Kim Ngọc'),
  ('THPT Chuyên Tuyên Quang'),
  ('THPT Nguyễn Thị Minh Khai'),
  ('THPT Chu Văn An'),
  ('THPT Chuyên Hà Nội - Amsterdam'),
  ('THPT Lê Hồng Phong'),
  ('FPT University')
) AS v(name)
WHERE public.normalize_school_key(v.name) IS NOT NULL
ON CONFLICT (normalized_key) DO NOTHING;

-- RPC tra cứu hoặc chuẩn hóa/tạo trường an toàn
CREATE OR REPLACE FUNCTION public.resolve_or_create_school(p_name text)
RETURNS public.schools
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_clean text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_key text := public.normalize_school_key(v_clean);
  v_row public.schools;
BEGIN
  IF v_key IS NULL OR char_length(v_clean) < 2 THEN
    RAISE EXCEPTION 'Tên trường tối thiểu 2 ký tự';
  END IF;

  SELECT * INTO v_row FROM public.schools WHERE normalized_key = v_key;
  IF FOUND THEN
    RETURN v_row;
  END IF;

  INSERT INTO public.schools (name, normalized_key, is_verified, created_by)
  VALUES (left(v_clean, 120), v_key, false, auth.uid())
  ON CONFLICT (normalized_key) DO UPDATE SET name = public.schools.name
  RETURNING * INTO v_row;

  RETURN v_row;
END $$;

REVOKE ALL ON FUNCTION public.resolve_or_create_school(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_school(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_schools(p_query text DEFAULT '')
RETURNS TABLE (id uuid, name text, short_name text, province text, is_verified boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.name, s.short_name, s.province, s.is_verified
  FROM public.schools s
  WHERE coalesce(trim(p_query), '') = ''
     OR s.normalized_key LIKE '%' || coalesce(public.normalize_school_key(p_query), '') || '%'
  ORDER BY s.is_verified DESC, s.name ASC
  LIMIT 40;
$$;

REVOKE ALL ON FUNCTION public.list_schools(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_schools(text) TO anon, authenticated;

-- 3. BỔ SUNG school_id & visibility CHO profiles, classrooms, exams ---------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL;

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL;

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'exams_visibility_check' AND conrelid = 'public.exams'::regclass
  ) THEN
    ALTER TABLE public.exams
      ADD CONSTRAINT exams_visibility_check CHECK (visibility IN ('public', 'school', 'class'));
  END IF;
END $$;

-- Backfill trường học hiện có sang bảng schools & đồng bộ school_id
INSERT INTO public.schools (name, normalized_key, is_verified)
SELECT DISTINCT trim(regexp_replace(src.school, '\s+', ' ', 'g')),
       public.normalize_school_key(src.school),
       false
FROM (
  SELECT school FROM public.profiles WHERE nullif(trim(coalesce(school, '')), '') IS NOT NULL
  UNION
  SELECT school FROM public.classrooms WHERE nullif(trim(coalesce(school, '')), '') IS NOT NULL
) AS src
WHERE public.normalize_school_key(src.school) IS NOT NULL
ON CONFLICT (normalized_key) DO NOTHING;

UPDATE public.profiles p
SET school_id = s.id,
    school = s.name
FROM public.schools s
WHERE p.school_id IS NULL
  AND public.normalize_school_key(p.school) = s.normalized_key;

UPDATE public.classrooms c
SET school_id = s.id,
    school = s.name
FROM public.schools s
WHERE c.school_id IS NULL
  AND public.normalize_school_key(c.school) = s.normalized_key;

UPDATE public.exams e
SET visibility = CASE WHEN COALESCE(e.is_private, false) THEN 'class' ELSE COALESCE(NULLIF(e.visibility, ''), 'public') END
WHERE e.visibility IS NULL
   OR (COALESCE(e.is_private, false) AND e.visibility <> 'class');

-- Trigger đồng bộ school_id <-> school text trên profiles & classrooms
CREATE OR REPLACE FUNCTION public.sync_school_ref()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school public.schools;
BEGIN
  IF NEW.school_id IS NOT NULL THEN
    SELECT * INTO v_school FROM public.schools WHERE id = NEW.school_id;
    IF FOUND THEN
      NEW.school := v_school.name;
    END IF;
  ELSIF nullif(trim(coalesce(NEW.school, '')), '') IS NOT NULL THEN
    SELECT * INTO v_school FROM public.schools
    WHERE normalized_key = public.normalize_school_key(NEW.school);
    IF NOT FOUND THEN
      INSERT INTO public.schools (name, normalized_key, is_verified, created_by)
      VALUES (left(trim(regexp_replace(NEW.school, '\s+', ' ', 'g')), 120),
              public.normalize_school_key(NEW.school), false, auth.uid())
      ON CONFLICT (normalized_key) DO UPDATE SET name = public.schools.name
      RETURNING * INTO v_school;
    END IF;
    IF v_school.id IS NOT NULL THEN
      NEW.school_id := v_school.id;
      NEW.school := v_school.name;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_profiles_sync_school ON public.profiles;
CREATE TRIGGER trg_profiles_sync_school
  BEFORE INSERT OR UPDATE OF school, school_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_school_ref();

DROP TRIGGER IF EXISTS trg_classrooms_sync_school ON public.classrooms;
CREATE TRIGGER trg_classrooms_sync_school
  BEFORE INSERT OR UPDATE OF school, school_id ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.sync_school_ref();

-- Trigger đồng bộ visibility <-> is_private và tự gắn school_id cho exam phạm vi 'school'
CREATE OR REPLACE FUNCTION public.sync_exam_scope()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_author_school_id uuid;
BEGIN
  -- Tương thích ngược: caller cũ chỉ gửi is_private = true mà không gửi visibility
  IF NEW.is_private IS TRUE AND (TG_OP = 'INSERT' OR OLD.is_private IS DISTINCT FROM NEW.is_private)
     AND coalesce(NEW.visibility, 'public') = 'public' THEN
    NEW.visibility := 'class';
  END IF;

  NEW.visibility := coalesce(nullif(NEW.visibility, ''), CASE WHEN COALESCE(NEW.is_private, false) THEN 'class' ELSE 'public' END);
  NEW.is_private := (NEW.visibility = 'class');

  -- Nếu đề phạm vi trường/lớp chưa chỉ định school_id thì lấy theo trường công tác của tác giả
  IF NEW.school_id IS NULL AND NEW.visibility IN ('school', 'class') THEN
    SELECT school_id INTO v_author_school_id
    FROM public.profiles
    WHERE id = coalesce(NEW.author_id, NEW.created_by, auth.uid());
    NEW.school_id := v_author_school_id;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_exams_sync_scope ON public.exams;
CREATE TRIGGER trg_exams_sync_scope
  BEFORE INSERT OR UPDATE OF visibility, is_private, school_id ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.sync_exam_scope();

-- 4. CẬP NHẬT KIỂM TRA QUYỀN TRUY CẬP ĐỀ THI (3 PHẠM VI: public / school / class)
CREATE OR REPLACE FUNCTION public.user_in_school(p_school_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_school_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.school_id = p_school_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.class_memberships cm
      JOIN public.classrooms c ON c.id = cm.class_id
      WHERE cm.student_id = auth.uid() AND c.school_id = p_school_id
    )
  );
$$;

REVOKE ALL ON FUNCTION public.user_in_school(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_in_school(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_access_exam(p_exam_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exams e
    WHERE e.id = p_exam_id
      AND (
        public.owns_exam(e.id)
        OR (
          e.is_active = true
          AND (
            (e.visibility = 'public' AND NOT COALESCE(e.is_private, false))
            OR (e.visibility = 'school' AND public.user_in_school(e.school_id))
            OR (
              (e.visibility = 'class' OR COALESCE(e.is_private, false))
              AND EXISTS (
                SELECT 1
                FROM public.exam_assignments ea
                JOIN public.class_memberships cm ON cm.class_id = ea.class_id
                WHERE ea.exam_id = e.id
                  AND cm.student_id = auth.uid()
              )
            )
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_access_exam(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_exam(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.check_exam_schedule(
  p_exam_id uuid,
  p_grace interval DEFAULT interval '0 seconds'
) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_exam RECORD;
  v_now timestamptz := now();
BEGIN
  SELECT * INTO v_exam FROM public.exams WHERE id = p_exam_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kỳ thi không tồn tại hoặc đã đóng.';
  END IF;

  IF public.owns_exam(p_exam_id) THEN
    RETURN;
  END IF;

  IF v_exam.start_at IS NOT NULL AND v_now < v_exam.start_at THEN
    RAISE EXCEPTION 'Kỳ thi chưa đến giờ mở';
  END IF;
  IF v_exam.end_at IS NOT NULL AND v_now > (v_exam.end_at + p_grace) THEN
    RAISE EXCEPTION 'Kỳ thi đã kết thúc';
  END IF;

  IF v_exam.visibility = 'school' THEN
    IF NOT public.user_in_school(v_exam.school_id) THEN
      RAISE EXCEPTION 'Kỳ thi này chỉ dành cho học sinh thuộc trường được chỉ định';
    END IF;
  END IF;

  IF v_exam.visibility = 'class' OR COALESCE(v_exam.is_private, false) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.exam_assignments ea
      JOIN public.class_memberships cm ON cm.class_id = ea.class_id
      WHERE ea.exam_id = p_exam_id
        AND cm.student_id = auth.uid()
        AND (ea.start_at IS NULL OR v_now >= ea.start_at)
        AND (ea.end_at IS NULL OR v_now <= (ea.end_at + p_grace))
    ) THEN
      RAISE EXCEPTION 'Bạn không thuộc lớp được giao đề thi này hoặc ngoài khung giờ làm bài của lớp';
    END IF;
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.check_exam_schedule(uuid, interval) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_exam_schedule(uuid, interval) TO authenticated;

-- 5. CẬP NHẬT VIEW public_exams & LEADERBOARD DÙNG TÊN TRƯỜNG CHUẨN HÓA --------
DROP VIEW IF EXISTS public.public_exams;
CREATE VIEW public.public_exams AS
  SELECT e.id, e.short_id, e.author_id, e.created_by, e.title, e.subject, e.grade, e.duration_minutes,
         e.pdf_r2_url, e.pdf_url, e.status, e.allow_multiple_attempts, e.grading_config, e.config,
         e.teacher_name, e.start_at, e.end_at, e.is_private, e.is_active, e.created_at, e.updated_at,
         e.visibility, e.school_id,
         coalesce(sc.name, author_sc.name, author_p.school) AS school_name
  FROM public.exams e
  LEFT JOIN public.schools sc ON sc.id = e.school_id
  LEFT JOIN public.profiles author_p ON author_p.id = coalesce(e.author_id, e.created_by)
  LEFT JOIN public.schools author_sc ON author_sc.id = author_p.school_id
  WHERE e.is_active = true
    AND public.can_access_exam(e.id);

REVOKE ALL ON public.public_exams FROM anon, public;
GRANT SELECT ON public.public_exams TO authenticated;

CREATE OR REPLACE FUNCTION public.get_student_leaderboard(p_limit int DEFAULT 50)
RETURNS TABLE (full_name text, school text, exams_completed int, avg_score numeric, rank_score numeric, rank_tier text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.full_name, coalesce(sc.name, p.school) AS school, s.exams_completed, s.avg_score, s.rank_score, s.rank_tier
  FROM public.student_stats s
  JOIN public.profiles p ON p.id = s.student_id
  LEFT JOIN public.schools sc ON sc.id = p.school_id
  WHERE s.exams_completed > 0 AND s.season_tag = public.academic_year_tag()
  ORDER BY s.rank_score DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 200);
$$;

CREATE OR REPLACE FUNCTION public.get_teacher_leaderboard(p_limit int DEFAULT 50)
RETURNS TABLE (full_name text, school text, exams_count int, rank_tier text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.full_name, coalesce(sc.name, p.school) AS school, t.exams_count, t.rank_tier
  FROM public.teacher_stats t
  JOIN public.profiles p ON p.id = t.teacher_id
  LEFT JOIN public.schools sc ON sc.id = p.school_id
  WHERE t.exams_count > 0 AND t.season_tag = public.academic_year_tag()
  ORDER BY t.exams_count DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 200);
$$;

REVOKE ALL ON FUNCTION public.get_student_leaderboard(int), public.get_teacher_leaderboard(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_leaderboard(int), public.get_teacher_leaderboard(int) TO authenticated;
