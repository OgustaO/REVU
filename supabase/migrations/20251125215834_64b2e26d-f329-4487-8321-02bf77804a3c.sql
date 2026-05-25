-- Drop the existing check constraint
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_status_check;

-- Add updated check constraint that includes 'closed' status
ALTER TABLE public.projects ADD CONSTRAINT projects_status_check 
CHECK (status = ANY (ARRAY['active'::text, 'archived'::text, 'completed'::text, 'closed'::text]));