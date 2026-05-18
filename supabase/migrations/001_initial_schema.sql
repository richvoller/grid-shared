-- Create tables for Grid Management System

-- 1. Grids Table
CREATE TABLE grids (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    keywords TEXT[] NOT NULL,
    radius_meters INTEGER NOT NULL,
    grid_size INTEGER NOT NULL, -- e.g., 5 for 5x5, 7 for 7x7
    center_lat DOUBLE PRECISION NOT NULL,
    center_lng DOUBLE PRECISION NOT NULL,
    points JSONB NOT NULL, -- Array of {lat, lng, label, active}
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 2. Scans Table
CREATE TABLE scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grid_id UUID REFERENCES grids(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMP WITH TIME ZONE,
    visibility_score DOUBLE PRECISION,
    error_message TEXT
);

-- 3. Scan Results Table
CREATE TABLE scan_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    point_index INTEGER NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    rankings JSONB NOT NULL, -- Array of {position, business_name, review_score, review_count, category, url, place_id}
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Indexes for performance
CREATE INDEX idx_scans_grid_id ON scans(grid_id);
CREATE INDEX idx_scan_results_scan_id ON scan_results(scan_id);

-- Row Level Security (RLS)
ALTER TABLE grids ENABLE ROW LEVEL SECURITY;
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_results ENABLE ROW LEVEL SECURITY;

-- Note: In a real app with users, we would add user_id to grids and restrict access.
-- For now, we'll allow all access for development purposes.
CREATE POLICY "Allow all access to grids" ON grids FOR ALL USING (true);
CREATE POLICY "Allow all access to scans" ON scans FOR ALL USING (true);
CREATE POLICY "Allow all access to scan_results" ON scan_results FOR ALL USING (true);
