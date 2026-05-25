-- Fix: Remove permissive INSERT and DELETE policies on project_image_favorites table
-- This forces all favorite operations through the secure toggle_favorite_with_share_token RPC function
-- which properly validates share tokens before allowing inserts/deletes

DROP POLICY IF EXISTS "Permitir inserção de favoritos" ON public.project_image_favorites;
DROP POLICY IF EXISTS "Permitir remoção de favoritos" ON public.project_image_favorites;