-- Add restrictive policies to prevent direct table operations
-- All operations should go through secure RPC functions with share token validation

-- ANNOTATIONS: No direct INSERT/DELETE allowed (must use RPC functions)
-- INSERT goes through add_annotation_with_share_token
-- DELETE goes through delete_annotation_with_token
CREATE POLICY "Deny direct annotation inserts" 
ON public.annotations 
FOR INSERT 
TO public
WITH CHECK (false);

CREATE POLICY "Deny direct annotation deletes" 
ON public.annotations 
FOR DELETE 
TO public
USING (false);

-- PROJECT_IMAGE_FAVORITES: No direct INSERT/UPDATE/DELETE allowed (must use toggle_favorite_with_share_token)
CREATE POLICY "Deny direct favorite inserts" 
ON public.project_image_favorites 
FOR INSERT 
TO public
WITH CHECK (false);

CREATE POLICY "Deny direct favorite updates" 
ON public.project_image_favorites 
FOR UPDATE 
TO public
USING (false);

CREATE POLICY "Deny direct favorite deletes" 
ON public.project_image_favorites 
FOR DELETE 
TO public
USING (false);

-- PROJECT_IMAGE_VERSIONS: Only trigger can insert, no direct modifications allowed
CREATE POLICY "Deny direct version inserts" 
ON public.project_image_versions 
FOR INSERT 
TO public
WITH CHECK (false);

CREATE POLICY "Deny direct version updates" 
ON public.project_image_versions 
FOR UPDATE 
TO public
USING (false);

CREATE POLICY "Deny direct version deletes" 
ON public.project_image_versions 
FOR DELETE 
TO public
USING (false);

-- NOTIFICATIONS: Only owner can delete their notifications
CREATE POLICY "Users can delete own notifications" 
ON public.notifications 
FOR DELETE 
TO authenticated
USING (auth.uid() = user_id);