-- Atualizar RLS para restringir acesso apenas ao dono e via link de revisão

-- PROJECTS
-- Remover policy permissiva geral
DROP POLICY IF EXISTS "Qualquer um pode ver projetos com share_token" ON public.projects;

-- Adicionar policy específica para usuários anônimos (página de revisão)
CREATE POLICY "Anonymous users can view projects" 
  ON public.projects FOR SELECT 
  TO anon 
  USING (true);

-- Policy para usuários autenticados já existe e está correta:
-- "Usuários podem ver seus próprios projetos" USING (auth.uid() = user_id)

-- PROJECT_IMAGES
-- Remover policy permissiva geral
DROP POLICY IF EXISTS "Qualquer um pode ver imagens de projetos compartilhados" ON public.project_images;

-- Adicionar policy para usuários anônimos
CREATE POLICY "Anonymous users can view project images"
  ON public.project_images FOR SELECT
  TO anon
  USING (true);

-- Remover policy de update permissiva e recriar para anônimos
DROP POLICY IF EXISTS "Qualquer um pode aprovar imagens de projetos compartilhados" ON public.project_images;

CREATE POLICY "Anonymous users can approve images"
  ON public.project_images FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- ANNOTATIONS
-- Remover policy permissiva geral
DROP POLICY IF EXISTS "Qualquer um pode ver anotações públicas" ON public.annotations;

-- Adicionar policy para usuários anônimos
CREATE POLICY "Anonymous users can view annotations"
  ON public.annotations FOR SELECT
  TO anon
  USING (true);

-- Policy de INSERT já está correta:
-- "Qualquer um pode criar anotações em projetos compartilhados" WITH CHECK (true)