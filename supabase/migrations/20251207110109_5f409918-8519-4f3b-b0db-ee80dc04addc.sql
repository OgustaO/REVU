-- Function to restore a previous image version (for project owners)
CREATE OR REPLACE FUNCTION public.restore_image_version(
  p_image_id uuid,
  p_version_id uuid
)
RETURNS project_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result project_images;
  v_version project_image_versions;
BEGIN
  -- Get the version to restore
  SELECT * INTO v_version FROM project_image_versions WHERE id = p_version_id;
  
  IF v_version IS NULL THEN
    RAISE EXCEPTION 'Version not found';
  END IF;

  -- Update the image with the old version's URL (this will trigger save_image_version to save current as history)
  UPDATE project_images
  SET 
    image_url = v_version.image_url,
    image_name = v_version.image_name
  WHERE id = p_image_id 
    AND id = v_version.project_image_id
    AND EXISTS (
      SELECT 1 FROM projects WHERE id = project_images.project_id AND user_id = auth.uid()
    )
  RETURNING * INTO v_result;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Image not found or unauthorized';
  END IF;

  RETURN v_result;
END;
$$;

-- Function to restore a previous image version via share token (for clients)
CREATE OR REPLACE FUNCTION public.restore_image_version_with_share_token(
  p_share_token text,
  p_image_id uuid,
  p_version_id uuid
)
RETURNS project_images
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result project_images;
  v_version project_image_versions;
BEGIN
  -- Get the version to restore
  SELECT * INTO v_version FROM project_image_versions WHERE id = p_version_id;
  
  IF v_version IS NULL THEN
    RAISE EXCEPTION 'Version not found';
  END IF;

  -- Validate share token and update
  UPDATE project_images pi
  SET 
    image_url = v_version.image_url,
    image_name = v_version.image_name
  FROM projects p
  WHERE pi.id = p_image_id 
    AND pi.id = v_version.project_image_id
    AND p.id = pi.project_id 
    AND p.share_token = p_share_token
  RETURNING pi.* INTO v_result;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Invalid share token or image not found';
  END IF;

  RETURN v_result;
END;
$$;