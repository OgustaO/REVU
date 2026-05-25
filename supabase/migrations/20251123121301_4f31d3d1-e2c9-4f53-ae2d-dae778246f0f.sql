-- Add reply fields to annotations table
ALTER TABLE public.annotations 
ADD COLUMN reply TEXT,
ADD COLUMN reply_at TIMESTAMP WITH TIME ZONE;

-- Add comment to explain the fields
COMMENT ON COLUMN public.annotations.reply IS 'Service provider response to client comment';
COMMENT ON COLUMN public.annotations.reply_at IS 'Timestamp when service provider replied';