-- Fix 1: Drop and recreate get_annotations_by_share_token to exclude author_email (INFO_LEAKAGE)
DROP FUNCTION IF EXISTS public.get_annotations_by_share_token(text, uuid);

CREATE FUNCTION public.get_annotations_by_share_token(p_share_token text, p_project_image_id uuid)
 RETURNS TABLE (
   id uuid,
   project_image_id uuid,
   position_x double precision,
   position_y double precision,
   resolved boolean,
   created_at timestamp with time zone,
   updated_at timestamp with time zone,
   reply text,
   reply_at timestamp with time zone,
   author_token text,
   author_name text,
   content text
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  SELECT a.id, a.project_image_id, a.position_x, a.position_y, a.resolved, 
         a.created_at, a.updated_at, a.reply, a.reply_at, a.author_token, 
         a.author_name, a.content
  FROM annotations a
  JOIN project_images pi ON pi.id = a.project_image_id
  JOIN projects p ON p.id = pi.project_id
  WHERE p.share_token = p_share_token AND a.project_image_id = p_project_image_id;
$$;

-- Fix 2: Fix storage DELETE policy (STORAGE_EXPOSURE)
DROP POLICY IF EXISTS "Usuários podem deletar suas próprias imagens" ON storage.objects;

CREATE POLICY "Users can delete images from their projects"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'project-images'
    AND auth.role() = 'authenticated'
    AND (
      (storage.foldername(name))[1] IN (
        SELECT id::text FROM public.projects WHERE user_id = auth.uid()
      )
    )
  );

-- Fix 3: Add rate limiting table and function (OPEN_ENDPOINTS)
CREATE TABLE IF NOT EXISTS public.rate_limit_tracking (
  identifier TEXT PRIMARY KEY,
  request_count INTEGER DEFAULT 0,
  window_start TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on rate_limit_tracking
ALTER TABLE public.rate_limit_tracking ENABLE ROW LEVEL SECURITY;

-- No direct access to rate_limit_tracking - only via functions
CREATE POLICY "Deny direct access to rate_limit_tracking"
  ON public.rate_limit_tracking FOR ALL
  USING (false);

-- Rate limit check function
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_identifier TEXT,
  p_max_requests INTEGER,
  p_window_seconds INTEGER
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count INTEGER;
  v_start TIMESTAMPTZ;
BEGIN
  SELECT request_count, window_start INTO v_count, v_start
  FROM rate_limit_tracking WHERE identifier = p_identifier;
  
  IF NOT FOUND OR (NOW() - v_start) > (p_window_seconds || ' seconds')::INTERVAL THEN
    INSERT INTO rate_limit_tracking (identifier, request_count, window_start)
    VALUES (p_identifier, 1, NOW())
    ON CONFLICT (identifier) DO UPDATE
    SET request_count = 1, window_start = NOW();
    RETURN TRUE;
  END IF;
  
  IF v_count >= p_max_requests THEN
    RETURN FALSE;
  END IF;
  
  UPDATE rate_limit_tracking
  SET request_count = request_count + 1
  WHERE identifier = p_identifier;
  
  RETURN TRUE;
END;
$$;

-- Update add_annotation_with_share_token with rate limiting
CREATE OR REPLACE FUNCTION public.add_annotation_with_share_token(p_share_token text, p_project_image_id uuid, p_author_name text, p_author_email text, p_author_token text, p_content text, p_position_x double precision, p_position_y double precision)
 RETURNS annotations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_result annotations;
BEGIN
  -- Rate limit: 20 annotations per minute per author token
  IF NOT check_rate_limit('annotation:' || p_author_token, 20, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before adding more comments.';
  END IF;

  -- Validate share token
  IF NOT EXISTS (
    SELECT 1 FROM project_images pi
    JOIN projects p ON p.id = pi.project_id
    WHERE pi.id = p_project_image_id AND p.share_token = p_share_token
  ) THEN
    RAISE EXCEPTION 'Invalid share token or project image';
  END IF;

  -- Insert the annotation
  INSERT INTO annotations (
    project_image_id, author_name, author_email, author_token, 
    content, position_x, position_y
  ) VALUES (
    p_project_image_id, p_author_name, p_author_email, p_author_token,
    p_content, p_position_x, p_position_y
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

-- Update toggle_favorite_with_share_token with rate limiting
CREATE OR REPLACE FUNCTION public.toggle_favorite_with_share_token(p_share_token text, p_project_image_id uuid, p_author_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_is_favorite BOOLEAN;
BEGIN
  -- Rate limit: 30 toggles per minute per author token
  IF NOT check_rate_limit('favorite:' || p_author_token, 30, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before toggling favorites.';
  END IF;

  -- Validate share token
  IF NOT EXISTS (
    SELECT 1 FROM project_images pi
    JOIN projects p ON p.id = pi.project_id
    WHERE pi.id = p_project_image_id AND p.share_token = p_share_token
  ) THEN
    RAISE EXCEPTION 'Invalid share token or project image';
  END IF;

  -- Check if already favorited
  IF EXISTS (
    SELECT 1 FROM project_image_favorites
    WHERE project_image_id = p_project_image_id AND author_token = p_author_token
  ) THEN
    -- Remove favorite
    DELETE FROM project_image_favorites
    WHERE project_image_id = p_project_image_id AND author_token = p_author_token;
    v_is_favorite := false;
  ELSE
    -- Add favorite
    INSERT INTO project_image_favorites (project_image_id, author_token)
    VALUES (p_project_image_id, p_author_token);
    v_is_favorite := true;
  END IF;

  RETURN v_is_favorite;
END;
$$;

-- Update approve_image_with_share_token with rate limiting
CREATE OR REPLACE FUNCTION public.approve_image_with_share_token(p_share_token text, p_image_id uuid, p_approved boolean)
 RETURNS project_images
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_result project_images;
BEGIN
  -- Rate limit: 30 approvals per minute per share token
  IF NOT check_rate_limit('approve:' || p_share_token || ':' || p_image_id, 30, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before changing approval status.';
  END IF;

  -- Validate share token and update
  UPDATE project_images pi
  SET 
    approved = p_approved,
    approved_at = CASE WHEN p_approved THEN now() ELSE NULL END
  FROM projects p
  WHERE pi.id = p_image_id 
    AND p.id = pi.project_id 
    AND p.share_token = p_share_token
  RETURNING pi.* INTO v_result;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Invalid share token or image not found';
  END IF;

  RETURN v_result;
END;
$$;