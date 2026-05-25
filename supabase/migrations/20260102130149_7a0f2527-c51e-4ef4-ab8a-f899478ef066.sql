-- Add input validation to RPC functions

-- Recreate add_annotation_with_share_token with validation
CREATE OR REPLACE FUNCTION public.add_annotation_with_share_token(
  p_share_token text, 
  p_project_image_id uuid, 
  p_author_name text, 
  p_author_email text, 
  p_author_token text, 
  p_content text, 
  p_position_x double precision, 
  p_position_y double precision
)
RETURNS annotations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result annotations;
BEGIN
  -- Validate share token format (32 hex chars)
  IF p_share_token IS NULL OR p_share_token !~ '^[a-f0-9]{32}$' THEN
    RAISE EXCEPTION 'Invalid share token format';
  END IF;

  -- Validate author_name length
  IF p_author_name IS NULL OR LENGTH(TRIM(p_author_name)) = 0 THEN
    RAISE EXCEPTION 'Author name is required';
  END IF;
  IF LENGTH(p_author_name) > 100 THEN
    RAISE EXCEPTION 'Author name too long (max 100 characters)';
  END IF;

  -- Validate author_email format if provided
  IF p_author_email IS NOT NULL AND p_author_email != '' THEN
    IF LENGTH(p_author_email) > 255 THEN
      RAISE EXCEPTION 'Email too long (max 255 characters)';
    END IF;
    IF p_author_email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
      RAISE EXCEPTION 'Invalid email format';
    END IF;
  END IF;

  -- Validate author_token format (UUID)
  IF p_author_token IS NULL OR p_author_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN
    RAISE EXCEPTION 'Invalid author token format';
  END IF;

  -- Validate content
  IF p_content IS NULL OR LENGTH(TRIM(p_content)) = 0 THEN
    RAISE EXCEPTION 'Content is required';
  END IF;
  IF LENGTH(p_content) > 2000 THEN
    RAISE EXCEPTION 'Content too long (max 2000 characters)';
  END IF;

  -- Validate position values
  IF p_position_x < 0 OR p_position_x > 100 OR p_position_y < 0 OR p_position_y > 100 THEN
    RAISE EXCEPTION 'Position values must be between 0 and 100';
  END IF;

  -- Rate limit: 20 annotations per minute per author token
  IF NOT check_rate_limit('annotation:' || p_author_token, 20, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait before adding more comments.';
  END IF;

  -- Validate share token exists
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
    p_project_image_id, TRIM(p_author_name), NULLIF(TRIM(p_author_email), ''), p_author_token,
    TRIM(p_content), p_position_x, p_position_y
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

-- Recreate update_annotation_with_token with validation
CREATE OR REPLACE FUNCTION public.update_annotation_with_token(
  p_annotation_id uuid, 
  p_author_token text, 
  p_content text DEFAULT NULL, 
  p_resolved boolean DEFAULT NULL, 
  p_reply text DEFAULT NULL
)
RETURNS annotations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result annotations;
BEGIN
  -- Validate author_token format (UUID)
  IF p_author_token IS NULL OR p_author_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN
    RAISE EXCEPTION 'Invalid author token format';
  END IF;

  -- Validate content if provided
  IF p_content IS NOT NULL THEN
    IF LENGTH(TRIM(p_content)) = 0 THEN
      RAISE EXCEPTION 'Content cannot be empty';
    END IF;
    IF LENGTH(p_content) > 2000 THEN
      RAISE EXCEPTION 'Content too long (max 2000 characters)';
    END IF;
  END IF;

  -- Validate reply if provided
  IF p_reply IS NOT NULL AND LENGTH(p_reply) > 2000 THEN
    RAISE EXCEPTION 'Reply too long (max 2000 characters)';
  END IF;

  -- Update with author_token validation
  UPDATE annotations
  SET 
    content = COALESCE(TRIM(p_content), content),
    resolved = COALESCE(p_resolved, resolved),
    reply = CASE WHEN p_reply IS NOT NULL THEN TRIM(p_reply) ELSE reply END,
    reply_at = CASE WHEN p_reply IS NOT NULL THEN now() ELSE reply_at END,
    updated_at = now()
  WHERE id = p_annotation_id AND author_token = p_author_token
  RETURNING * INTO v_result;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Annotation not found or unauthorized';
  END IF;

  RETURN v_result;
END;
$$;

-- Recreate approve_image_with_share_token with validation
CREATE OR REPLACE FUNCTION public.approve_image_with_share_token(
  p_share_token text, 
  p_image_id uuid, 
  p_approved boolean
)
RETURNS project_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result project_images;
BEGIN
  -- Validate share token format (32 hex chars)
  IF p_share_token IS NULL OR p_share_token !~ '^[a-f0-9]{32}$' THEN
    RAISE EXCEPTION 'Invalid share token format';
  END IF;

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

-- Recreate replace_image_with_share_token with validation
CREATE OR REPLACE FUNCTION public.replace_image_with_share_token(
  p_share_token text, 
  p_image_id uuid, 
  p_new_image_url text, 
  p_new_image_name text
)
RETURNS project_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result project_images;
BEGIN
  -- Validate share token format (32 hex chars)
  IF p_share_token IS NULL OR p_share_token !~ '^[a-f0-9]{32}$' THEN
    RAISE EXCEPTION 'Invalid share token format';
  END IF;

  -- Validate image URL
  IF p_new_image_url IS NULL OR LENGTH(TRIM(p_new_image_url)) = 0 THEN
    RAISE EXCEPTION 'Image URL is required';
  END IF;
  IF LENGTH(p_new_image_url) > 2048 THEN
    RAISE EXCEPTION 'Image URL too long (max 2048 characters)';
  END IF;
  -- Basic URL validation
  IF p_new_image_url !~ '^https?://' THEN
    RAISE EXCEPTION 'Invalid image URL format';
  END IF;

  -- Validate image name
  IF p_new_image_name IS NULL OR LENGTH(TRIM(p_new_image_name)) = 0 THEN
    RAISE EXCEPTION 'Image name is required';
  END IF;
  IF LENGTH(p_new_image_name) > 255 THEN
    RAISE EXCEPTION 'Image name too long (max 255 characters)';
  END IF;

  -- Validate share token and update
  UPDATE project_images pi
  SET 
    image_url = TRIM(p_new_image_url),
    image_name = TRIM(p_new_image_name)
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

-- Recreate toggle_favorite_with_share_token with validation
CREATE OR REPLACE FUNCTION public.toggle_favorite_with_share_token(
  p_share_token text, 
  p_project_image_id uuid, 
  p_author_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_is_favorite BOOLEAN;
BEGIN
  -- Validate share token format (32 hex chars)
  IF p_share_token IS NULL OR p_share_token !~ '^[a-f0-9]{32}$' THEN
    RAISE EXCEPTION 'Invalid share token format';
  END IF;

  -- Validate author_token format (UUID)
  IF p_author_token IS NULL OR p_author_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN
    RAISE EXCEPTION 'Invalid author token format';
  END IF;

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

-- Recreate delete_annotation_with_token with validation
CREATE OR REPLACE FUNCTION public.delete_annotation_with_token(
  p_annotation_id uuid, 
  p_author_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_deleted boolean;
BEGIN
  -- Validate author_token format (UUID)
  IF p_author_token IS NULL OR p_author_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN
    RAISE EXCEPTION 'Invalid author token format';
  END IF;

  DELETE FROM annotations
  WHERE id = p_annotation_id AND author_token = p_author_token;
  
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  
  IF NOT v_deleted THEN
    RAISE EXCEPTION 'Annotation not found or unauthorized';
  END IF;

  RETURN true;
END;
$$;