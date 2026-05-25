-- Create private bucket for original images
INSERT INTO storage.buckets (id, name, public)
VALUES ('project-images-private', 'project-images-private', false)
ON CONFLICT (id) DO NOTHING;

-- Policy: Only authenticated users can upload to private bucket
CREATE POLICY "Authenticated users can upload to private bucket"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-images-private'
    AND auth.role() = 'authenticated'
  );

-- Policy: Only project owners can view their private images
CREATE POLICY "Project owners can view their private images"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'project-images-private'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.projects WHERE user_id = auth.uid()
    )
  );

-- Policy: Only project owners can delete their private images
CREATE POLICY "Project owners can delete their private images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'project-images-private'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.projects WHERE user_id = auth.uid()
    )
  );

-- Add column to track private storage path
ALTER TABLE public.project_images 
ADD COLUMN IF NOT EXISTS private_storage_path TEXT;