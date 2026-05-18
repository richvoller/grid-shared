-- Track individual DataForSEO task IDs so we can poll for results
CREATE TABLE scan_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    dataforseo_task_id TEXT NOT NULL,
    keyword TEXT NOT NULL,
    point_index INTEGER NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    result_count INTEGER,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_scan_tasks_scan_id ON scan_tasks(scan_id);
CREATE INDEX idx_scan_tasks_status ON scan_tasks(status);
CREATE INDEX idx_scan_tasks_dataforseo_id ON scan_tasks(dataforseo_task_id);

-- Job queue table for managing concurrent scan requests
CREATE TABLE job_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    grid_id UUID REFERENCES grids(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
    priority INTEGER NOT NULL DEFAULT 0,
    payload JSONB NOT NULL, -- { keywords, points, gridId }
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_job_queue_status ON job_queue(status);
CREATE INDEX idx_job_queue_created_at ON job_queue(created_at);

-- Add keyword column to scan_results so we can store results per keyword per point
ALTER TABLE scan_results ADD COLUMN IF NOT EXISTS keyword TEXT;

-- RLS policies
ALTER TABLE scan_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all access to scan_tasks" ON scan_tasks FOR ALL USING (true);
CREATE POLICY "Allow all access to job_queue" ON job_queue FOR ALL USING (true);
