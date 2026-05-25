-- Fix: Remove permissive INSERT policy on annotations table
-- This forces all annotation creation through the secure add_annotation_with_share_token RPC function
-- which properly validates share tokens before allowing inserts

DROP POLICY IF EXISTS "Qualquer um pode criar anotações em projetos compartilhados" ON public.annotations;