-- Create table for image favorites
CREATE TABLE public.project_image_favorites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_image_id UUID NOT NULL REFERENCES public.project_images(id) ON DELETE CASCADE,
  author_token TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_image_id, author_token)
);

-- Enable RLS
ALTER TABLE public.project_image_favorites ENABLE ROW LEVEL SECURITY;

-- Policy for project owners to view favorites
CREATE POLICY "Usuários podem ver favoritos de seus projetos"
ON public.project_image_favorites
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM project_images pi
    JOIN projects p ON p.id = pi.project_id
    WHERE pi.id = project_image_favorites.project_image_id
    AND p.user_id = auth.uid()
  )
);

-- Policy to allow inserts (validated via RPC)
CREATE POLICY "Permitir inserção de favoritos"
ON public.project_image_favorites
FOR INSERT
WITH CHECK (true);

-- Policy to allow deletes (validated via RPC)
CREATE POLICY "Permitir remoção de favoritos"
ON public.project_image_favorites
FOR DELETE
USING (true);

-- RPC function to toggle favorite with share token validation
CREATE OR REPLACE FUNCTION public.toggle_favorite_with_share_token(
  p_share_token TEXT,
  p_project_image_id UUID,
  p_author_token TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_is_favorite BOOLEAN;
BEGIN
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

-- RPC function to get favorites by share token
CREATE OR REPLACE FUNCTION public.get_favorites_by_share_token(
  p_share_token TEXT,
  p_author_token TEXT
)
RETURNS SETOF project_image_favorites
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT pif.* FROM project_image_favorites pif
  JOIN project_images pi ON pi.id = pif.project_image_id
  JOIN projects p ON p.id = pi.project_id
  WHERE p.share_token = p_share_token AND pif.author_token = p_author_token;
$$;