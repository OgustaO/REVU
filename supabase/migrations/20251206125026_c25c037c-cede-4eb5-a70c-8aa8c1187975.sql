-- Fix 1: Remove overly permissive policies for projects
DROP POLICY IF EXISTS "Anonymous users can view projects" ON projects;

-- Fix 2: Remove overly permissive policies for annotations
DROP POLICY IF EXISTS "Anonymous users can view annotations" ON annotations;
DROP POLICY IF EXISTS "Users can update their own annotations by token" ON annotations;
DROP POLICY IF EXISTS "Users can delete their own annotations by token" ON annotations;

-- Fix 3: Remove overly permissive policies for project_images
DROP POLICY IF EXISTS "Anonymous users can view project images" ON project_images;
DROP POLICY IF EXISTS "Anonymous users can approve images" ON project_images;

-- Fix 4: Remove overly permissive policy for project_image_versions
DROP POLICY IF EXISTS "Anonymous users can view image versions" ON project_image_versions;

-- Create secure RPC function to get project by share token
CREATE OR REPLACE FUNCTION public.get_project_by_share_token(p_share_token text)
RETURNS SETOF projects
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM projects WHERE share_token = p_share_token;
$$;

-- Create secure RPC function to get project images by share token
CREATE OR REPLACE FUNCTION public.get_project_images_by_share_token(p_share_token text)
RETURNS SETOF project_images
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pi.* FROM project_images pi
  JOIN projects p ON p.id = pi.project_id
  WHERE p.share_token = p_share_token
  ORDER BY pi.order_index;
$$;

-- Create secure RPC function to get annotations by share token
CREATE OR REPLACE FUNCTION public.get_annotations_by_share_token(p_share_token text, p_project_image_id uuid)
RETURNS SETOF annotations
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.* FROM annotations a
  JOIN project_images pi ON pi.id = a.project_image_id
  JOIN projects p ON p.id = pi.project_id
  WHERE p.share_token = p_share_token AND a.project_image_id = p_project_image_id;
$$;

-- Create secure RPC function to get image versions by share token
CREATE OR REPLACE FUNCTION public.get_image_versions_by_share_token(p_share_token text, p_project_image_id uuid)
RETURNS SETOF project_image_versions
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT piv.* FROM project_image_versions piv
  JOIN project_images pi ON pi.id = piv.project_image_id
  JOIN projects p ON p.id = pi.project_id
  WHERE p.share_token = p_share_token AND piv.project_image_id = p_project_image_id
  ORDER BY piv.replaced_at DESC;
$$;

-- Create secure RPC function to add annotation with share token validation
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
SET search_path = public
AS $$
DECLARE
  v_result annotations;
BEGIN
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

-- Create secure RPC function to update annotation with author token validation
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
SET search_path = public
AS $$
DECLARE
  v_result annotations;
BEGIN
  -- Update with author_token validation
  UPDATE annotations
  SET 
    content = COALESCE(p_content, content),
    resolved = COALESCE(p_resolved, resolved),
    reply = CASE WHEN p_reply IS NOT NULL THEN p_reply ELSE reply END,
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

-- Create secure RPC function to delete annotation with author token validation
CREATE OR REPLACE FUNCTION public.delete_annotation_with_token(
  p_annotation_id uuid,
  p_author_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted boolean;
BEGIN
  DELETE FROM annotations
  WHERE id = p_annotation_id AND author_token = p_author_token;
  
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  
  IF NOT v_deleted THEN
    RAISE EXCEPTION 'Annotation not found or unauthorized';
  END IF;

  RETURN true;
END;
$$;

-- Create secure RPC function to approve image with share token validation
CREATE OR REPLACE FUNCTION public.approve_image_with_share_token(
  p_share_token text,
  p_image_id uuid,
  p_approved boolean
)
RETURNS project_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result project_images;
BEGIN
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

-- Create secure RPC function to replace image with share token validation
CREATE OR REPLACE FUNCTION public.replace_image_with_share_token(
  p_share_token text,
  p_image_id uuid,
  p_new_image_url text,
  p_new_image_name text
)
RETURNS project_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result project_images;
BEGIN
  -- Validate share token and update
  UPDATE project_images pi
  SET 
    image_url = p_new_image_url,
    image_name = p_new_image_name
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