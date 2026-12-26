ALTER TABLE "site_content"
ADD COLUMN IF NOT EXISTS "additional_image_urls" jsonb NOT NULL DEFAULT '[]'::jsonb;