-- Enable realtime for project_images table
ALTER TABLE project_images REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE project_images;