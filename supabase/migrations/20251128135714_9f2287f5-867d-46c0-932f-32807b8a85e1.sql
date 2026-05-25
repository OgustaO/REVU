-- Create table to store image version history
CREATE TABLE public.project_image_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_image_id UUID NOT NULL REFERENCES public.project_images(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_name TEXT NOT NULL,
  replaced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  replaced_by TEXT -- Nome de quem substituiu, se disponível
);

-- Enable RLS
ALTER TABLE public.project_image_versions ENABLE ROW LEVEL SECURITY;

-- Policies for project_image_versions
CREATE POLICY "Usuários podem ver histórico de imagens de seus projetos"
ON public.project_image_versions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM project_images pi
    JOIN projects p ON p.id = pi.project_id
    WHERE pi.id = project_image_versions.project_image_id
    AND p.user_id = auth.uid()
  )
);

CREATE POLICY "Anonymous users can view image versions"
ON public.project_image_versions
FOR SELECT
USING (true);

-- Function to save old image before update
CREATE OR REPLACE FUNCTION public.save_image_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only save if image_url actually changed
  IF OLD.image_url IS DISTINCT FROM NEW.image_url THEN
    INSERT INTO public.project_image_versions (project_image_id, image_url, image_name)
    VALUES (OLD.id, OLD.image_url, OLD.image_name);
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger to automatically save version before image is replaced
CREATE TRIGGER save_image_version_before_update
BEFORE UPDATE ON public.project_images
FOR EACH ROW
EXECUTE FUNCTION public.save_image_version();