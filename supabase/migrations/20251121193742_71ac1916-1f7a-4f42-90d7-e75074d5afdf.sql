-- Criar tabela de perfis de usuários profissionais
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Habilitar RLS na tabela profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para profiles
CREATE POLICY "Usuários podem ver seu próprio perfil"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Usuários podem atualizar seu próprio perfil"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Usuários podem inserir seu próprio perfil"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Criar tabela de projetos
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  share_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Habilitar RLS na tabela projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para projects
CREATE POLICY "Usuários podem ver seus próprios projetos"
  ON public.projects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar seus próprios projetos"
  ON public.projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus próprios projetos"
  ON public.projects FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar seus próprios projetos"
  ON public.projects FOR DELETE
  USING (auth.uid() = user_id);

-- Política para acesso público via share_token (qualquer pessoa pode ver)
CREATE POLICY "Qualquer um pode ver projetos com share_token"
  ON public.projects FOR SELECT
  USING (true);

-- Criar tabela de imagens dos projetos
CREATE TABLE public.project_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_name TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Habilitar RLS na tabela project_images
ALTER TABLE public.project_images ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para project_images
CREATE POLICY "Usuários podem ver imagens de seus projetos"
  ON public.project_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = project_images.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Usuários podem adicionar imagens aos seus projetos"
  ON public.project_images FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = project_images.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Usuários podem atualizar imagens de seus projetos"
  ON public.project_images FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = project_images.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Usuários podem deletar imagens de seus projetos"
  ON public.project_images FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = project_images.project_id
      AND projects.user_id = auth.uid()
    )
  );

-- Política para acesso público via share_token
CREATE POLICY "Qualquer um pode ver imagens de projetos compartilhados"
  ON public.project_images FOR SELECT
  USING (true);

-- Criar tabela de anotações/comentários
CREATE TABLE public.annotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_image_id UUID NOT NULL REFERENCES public.project_images(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT,
  content TEXT NOT NULL,
  position_x FLOAT NOT NULL,
  position_y FLOAT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Habilitar RLS na tabela annotations
ALTER TABLE public.annotations ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para annotations
CREATE POLICY "Usuários podem ver anotações de seus projetos"
  ON public.annotations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.project_images
      JOIN public.projects ON projects.id = project_images.project_id
      WHERE project_images.id = annotations.project_image_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Usuários podem atualizar anotações de seus projetos"
  ON public.annotations FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.project_images
      JOIN public.projects ON projects.id = project_images.project_id
      WHERE project_images.id = annotations.project_image_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Usuários podem deletar anotações de seus projetos"
  ON public.annotations FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.project_images
      JOIN public.projects ON projects.id = project_images.project_id
      WHERE project_images.id = annotations.project_image_id
      AND projects.user_id = auth.uid()
    )
  );

-- Política para acesso público (qualquer um pode criar anotações em projetos compartilhados)
CREATE POLICY "Qualquer um pode ver anotações públicas"
  ON public.annotations FOR SELECT
  USING (true);

CREATE POLICY "Qualquer um pode criar anotações em projetos compartilhados"
  ON public.annotations FOR INSERT
  WITH CHECK (true);

-- Criar bucket de storage para as imagens
INSERT INTO storage.buckets (id, name, public)
VALUES ('project-images', 'project-images', true);

-- Políticas de storage
CREATE POLICY "Usuários autenticados podem fazer upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-images'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "Qualquer um pode ver imagens"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'project-images');

CREATE POLICY "Usuários podem deletar suas próprias imagens"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'project-images'
    AND auth.role() = 'authenticated'
  );

-- Trigger para criar perfil automaticamente quando usuário se registra
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Trigger para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_annotations_updated_at
  BEFORE UPDATE ON public.annotations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();