-- Drop and recreate the UPDATE policy with proper WITH CHECK clause
DROP POLICY IF EXISTS "Usuários podem atualizar seus próprios projetos" ON public.projects;

CREATE POLICY "Usuários podem atualizar seus próprios projetos"
ON public.projects
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);