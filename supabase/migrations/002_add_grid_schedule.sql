-- Add columns to support the new scheduling and Google Places features

ALTER TABLE grids
ADD COLUMN IF NOT EXISTS place_id TEXT,
ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '{}'::jsonb;
