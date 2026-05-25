-- Create notifications table
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  related_id UUID,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own notifications"
  ON public.notifications
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON public.notifications
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "System can create notifications"
  ON public.notifications
  FOR INSERT
  WITH CHECK (true);

-- Create index for performance
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);

-- Function to create notification for new comment
CREATE OR REPLACE FUNCTION public.notify_new_comment()
RETURNS TRIGGER AS $$
DECLARE
  project_owner_id UUID;
  project_title TEXT;
BEGIN
  -- Get project owner
  SELECT p.user_id, p.title INTO project_owner_id, project_title
  FROM projects p
  JOIN project_images pi ON pi.project_id = p.id
  WHERE pi.id = NEW.project_image_id;

  -- Create notification for project owner
  INSERT INTO public.notifications (user_id, type, message, project_id, related_id)
  VALUES (
    project_owner_id,
    'new_comment',
    'Novo comentário em "' || project_title || '" por ' || NEW.author_name,
    (SELECT project_id FROM project_images WHERE id = NEW.project_image_id),
    NEW.id
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to create notification for image replacement
CREATE OR REPLACE FUNCTION public.notify_image_replaced()
RETURNS TRIGGER AS $$
DECLARE
  project_title TEXT;
BEGIN
  -- Only notify if image_url changed (meaning it was replaced)
  IF OLD.image_url IS DISTINCT FROM NEW.image_url THEN
    SELECT title INTO project_title FROM projects WHERE id = NEW.project_id;
    
    -- Create notification for project owner
    INSERT INTO public.notifications (user_id, type, message, project_id, related_id)
    VALUES (
      (SELECT user_id FROM projects WHERE id = NEW.project_id),
      'image_replaced',
      'Imagem substituída em "' || project_title || '"',
      NEW.project_id,
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to create notification for resolved comment
CREATE OR REPLACE FUNCTION public.notify_comment_resolved()
RETURNS TRIGGER AS $$
DECLARE
  project_owner_id UUID;
  project_title TEXT;
BEGIN
  -- Only notify if resolved status changed from false to true
  IF OLD.resolved = false AND NEW.resolved = true THEN
    SELECT p.user_id, p.title INTO project_owner_id, project_title
    FROM projects p
    JOIN project_images pi ON pi.project_id = p.id
    WHERE pi.id = NEW.project_image_id;

    -- Create notification for project owner
    INSERT INTO public.notifications (user_id, type, message, project_id, related_id)
    VALUES (
      project_owner_id,
      'comment_resolved',
      'Comentário resolvido em "' || project_title || '"',
      (SELECT project_id FROM project_images WHERE id = NEW.project_image_id),
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create triggers
CREATE TRIGGER on_new_comment
  AFTER INSERT ON public.annotations
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_comment();

CREATE TRIGGER on_image_replaced
  AFTER UPDATE ON public.project_images
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_image_replaced();

CREATE TRIGGER on_comment_resolved
  AFTER UPDATE ON public.annotations
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_comment_resolved();

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;