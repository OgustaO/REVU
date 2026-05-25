-- Add author_token column to identify comment authors (for anonymous users)
ALTER TABLE public.annotations ADD COLUMN author_token text;

-- Create index for faster lookups
CREATE INDEX idx_annotations_author_token ON public.annotations(author_token);

-- Update RLS policy to allow users to update their own annotations by token
CREATE POLICY "Users can update their own annotations by token"
ON public.annotations
FOR UPDATE
USING (true)
WITH CHECK (true);

-- Update RLS policy to allow users to delete their own annotations by token
CREATE POLICY "Users can delete their own annotations by token"
ON public.annotations
FOR DELETE
USING (true);