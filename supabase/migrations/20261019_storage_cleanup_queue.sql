-- ============================================================================
-- YUHQUIZ MIGRATION: 20261019_storage_cleanup_queue.sql
-- Khắc phục lỗi Supabase Storage:
--   "Direct deletion from storage tables is not allowed. Use the Storage API instead."
--
-- Thay vì chạy DELETE FROM storage.objects trực tiếp trong trigger/RPC SQL,
-- các thao tác xóa/sửa chỉ đẩy đường dẫn tệp mồ côi vào bảng hàng đợi
-- public.storage_cleanup_queue. Backend (/api/storage/cleanup dùng service_role)
-- sẽ rút batch đã xác minh lại từ hàng đợi và xóa qua Storage API (.remove()).
-- ============================================================================

-- 1. Bảng hàng đợi dọn tệp Storage (đóng kín với client; chỉ service_role / SECURITY DEFINER truy cập)
CREATE TABLE IF NOT EXISTS public.storage_cleanup_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bucket_id text NOT NULL CHECK (bucket_id IN ('question-images', 'exam-pdfs')),
  object_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  UNIQUE (bucket_id, object_path)
);

ALTER TABLE public.storage_cleanup_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.storage_cleanup_queue FROM PUBLIC, anon, authenticated;

-- 2. Kiểm tra tệp PDF đề thi còn được đề nào khác tham chiếu không
CREATE OR REPLACE FUNCTION public.exam_pdf_in_use(p text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.exams
     WHERE position(p in COALESCE(pdf_url, '') || ' ' || COALESCE(pdf_r2_url, '')) > 0
  );
$$;
REVOKE ALL ON FUNCTION public.exam_pdf_in_use(text) FROM PUBLIC, anon, authenticated;

-- 3. Cập nhật release_storage_paths: đẩy vào hàng đợi thay vì DELETE FROM storage.objects
CREATE OR REPLACE FUNCTION public.release_storage_paths(p_paths text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p text;
BEGIN
  FOREACH p IN ARRAY COALESCE(p_paths, '{}') LOOP
    CONTINUE WHEN p IS NULL OR p !~ '^[0-9a-f-]{36}/(sol/)?[0-9a-f]{24,64}\.(webp|png|jpg|jpeg|pdf)$';
    IF NOT public.storage_path_in_use(p) THEN
      INSERT INTO public.storage_cleanup_queue (bucket_id, object_path)
      VALUES ('question-images', p)
      ON CONFLICT (bucket_id, object_path) DO NOTHING;
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.release_storage_paths(text[]) FROM PUBLIC, anon, authenticated;

-- 4. Cập nhật release_exam_pdf_paths: đẩy vào hàng đợi thay vì DELETE FROM storage.objects
CREATE OR REPLACE FUNCTION public.release_exam_pdf_paths(p_paths text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p text;
BEGIN
  FOREACH p IN ARRAY COALESCE(p_paths, '{}') LOOP
    CONTINUE WHEN p IS NULL OR p !~ '^exams/([0-9a-f]{64}|[0-9]+_[0-9a-z]+)\.[A-Za-z0-9]+$';
    IF NOT public.exam_pdf_in_use(p) THEN
      INSERT INTO public.storage_cleanup_queue (bucket_id, object_path)
      VALUES ('exam-pdfs', p)
      ON CONFLICT (bucket_id, object_path) DO NOTHING;
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.release_exam_pdf_paths(text[]) FROM PUBLIC, anon, authenticated;

-- 5. Cập nhật delete_my_account: không DELETE FROM storage.objects trực tiếp
CREATE OR REPLACE FUNCTION public.delete_my_account(p_confirm text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); code text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Chưa đăng nhập' USING ERRCODE = '28000'; END IF;
  SELECT user_code INTO code FROM public.profiles WHERE id = uid;
  IF code IS NULL OR upper(trim(COALESCE(p_confirm, ''))) <> code THEN
    RAISE EXCEPTION 'Mã xác nhận không đúng' USING ERRCODE = '22023';
  END IF;

  -- Xóa đề thi và câu hỏi (trigger sẽ tự đẩy tệp đính kèm không còn dùng vào storage_cleanup_queue)
  DELETE FROM public.exams WHERE author_id = uid OR created_by = uid;
  DELETE FROM public.question_bank WHERE author_id = uid;

  -- Đẩy toàn bộ tệp còn lại trong thư mục của user (ảnh cắt nháp chưa kịp lưu...) vào hàng đợi
  INSERT INTO public.storage_cleanup_queue (bucket_id, object_path)
  SELECT 'question-images', o.name
    FROM storage.objects o
   WHERE o.bucket_id = 'question-images'
     AND (storage.foldername(o.name))[1] = uid::text
     AND NOT public.storage_path_in_use(o.name)
  ON CONFLICT (bucket_id, object_path) DO NOTHING;

  DELETE FROM auth.users WHERE id = uid;
END $$;
REVOKE ALL ON FUNCTION public.delete_my_account(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account(text) TO authenticated;

-- 6. RPC nội bộ (chỉ service_role) để rút batch đã xác minh lại và xác nhận sau khi xóa qua Storage API
CREATE OR REPLACE FUNCTION public.pop_storage_cleanup_batch(p_limit int DEFAULT 100)
RETURNS TABLE (id bigint, bucket_id text, object_path text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_limit int := GREATEST(1, LEAST(COALESCE(p_limit, 100), 500));
  v_ids bigint[];
BEGIN
  SELECT array_agg(q.id) INTO v_ids
    FROM (
      SELECT s.id
        FROM public.storage_cleanup_queue s
       ORDER BY s.attempts ASC, s.created_at ASC, s.id ASC
       LIMIT v_limit
       FOR UPDATE SKIP LOCKED
    ) q;

  IF v_ids IS NULL OR array_length(v_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  -- Tránh race-condition dedup: nếu có đề/câu hỏi mới vừa tái sử dụng cùng SHA-256 hash thì giữ lại tệp
  DELETE FROM public.storage_cleanup_queue q
   WHERE q.id = ANY(v_ids)
     AND (
       (q.bucket_id = 'question-images' AND public.storage_path_in_use(q.object_path))
       OR (q.bucket_id = 'exam-pdfs' AND public.exam_pdf_in_use(q.object_path))
     );

  RETURN QUERY
  SELECT q.id, q.bucket_id, q.object_path
    FROM public.storage_cleanup_queue q
   WHERE q.id = ANY(v_ids)
   ORDER BY q.id ASC;
END $$;
REVOKE ALL ON FUNCTION public.pop_storage_cleanup_batch(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pop_storage_cleanup_batch(int) TO service_role;

CREATE OR REPLACE FUNCTION public.ack_storage_cleanup(
  p_done_ids bigint[] DEFAULT '{}',
  p_failed jsonb DEFAULT '[]'::jsonb
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(array_length(p_done_ids, 1), 0) > 0 THEN
    DELETE FROM public.storage_cleanup_queue
     WHERE id = ANY(p_done_ids);
  END IF;

  IF jsonb_typeof(p_failed) = 'array' AND jsonb_array_length(p_failed) > 0 THEN
    UPDATE public.storage_cleanup_queue q
       SET attempts = q.attempts + 1,
           last_error = LEFT(COALESCE(f->>'error', 'Unknown error'), 500)
      FROM jsonb_array_elements(p_failed) AS f
     WHERE (f->>'id') ~ '^[0-9]+$'
       AND q.id = (f->>'id')::bigint;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.ack_storage_cleanup(bigint[], jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ack_storage_cleanup(bigint[], jsonb) TO service_role;

-- 7. Quét 1 lần các tệp mồ côi cũ (tạo > 24h trước và không còn nơi nào tham chiếu)
DO $$
DECLARE
  has_created_at boolean;
  age_cond text;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'storage' AND table_name = 'objects' AND column_name = 'created_at'
  ) INTO has_created_at;

  age_cond := CASE
    WHEN has_created_at THEN 'o.created_at < now() - interval ''24 hours'''
    ELSE 'true'
  END;

  EXECUTE format($q$
    INSERT INTO public.storage_cleanup_queue (bucket_id, object_path)
    SELECT 'question-images', o.name
      FROM storage.objects o
     WHERE o.bucket_id = 'question-images'
       AND o.name ~ '^[0-9a-f-]{36}/(sol/)?[0-9a-f]{24,64}\.(webp|png|jpg|jpeg|pdf)$'
       AND %s
       AND NOT public.storage_path_in_use(o.name)
    ON CONFLICT (bucket_id, object_path) DO NOTHING
  $q$, age_cond);

  EXECUTE format($q$
    INSERT INTO public.storage_cleanup_queue (bucket_id, object_path)
    SELECT 'exam-pdfs', o.name
      FROM storage.objects o
     WHERE o.bucket_id = 'exam-pdfs'
       AND o.name ~ '^exams/([0-9a-f]{64}|[0-9]+_[0-9a-z]+)\.[A-Za-z0-9]+$'
       AND %s
       AND NOT public.exam_pdf_in_use(o.name)
    ON CONFLICT (bucket_id, object_path) DO NOTHING
  $q$, age_cond);
END $$;
