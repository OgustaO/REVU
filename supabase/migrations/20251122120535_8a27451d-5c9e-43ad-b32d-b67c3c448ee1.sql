-- Add approved field to project_images table
ALTER TABLE project_images 
ADD COLUMN approved boolean NOT NULL DEFAULT false;

-- Add approved_at timestamp
ALTER TABLE project_images 
ADD COLUMN approved_at timestamp with time zone;

-- Allow anyone to update approval status on shared projects
CREATE POLICY "Qualquer um pode aprovar imagens de projetos compartilhados"
ON project_images
FOR UPDATE
USING (true)
WITH CHECK (true);