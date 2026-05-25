-- Função para notificar quando imagem é aprovada
CREATE OR REPLACE FUNCTION public.notify_image_approved()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  project_owner_id UUID;
  project_title TEXT;
BEGIN
  -- Só notifica se aprovação mudou de false para true
  IF OLD.approved = false AND NEW.approved = true THEN
    SELECT p.user_id, p.title INTO project_owner_id, project_title
    FROM projects p
    WHERE p.id = NEW.project_id;

    -- Criar notificação para o dono do projeto
    INSERT INTO public.notifications (user_id, type, message, project_id, related_id)
    VALUES (
      project_owner_id,
      'image_approved',
      'Imagem "' || NEW.image_name || '" aprovada em "' || project_title || '"',
      NEW.project_id,
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- Criar trigger para notificações de aprovação
DROP TRIGGER IF EXISTS on_image_approved ON public.project_images;
CREATE TRIGGER on_image_approved
  AFTER UPDATE ON public.project_images
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_image_approved();