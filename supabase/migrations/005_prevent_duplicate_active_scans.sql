-- Prevent two concurrent POST /api/scans calls from creating duplicate
-- in-flight scans for the same grid. The application-level check has a
-- TOCTOU race; this partial unique index makes the database the single
-- source of truth.
--
-- A grid may have at most ONE row in scans with status pending/processing
-- at any time. Completed/failed scans are unconstrained (history).

CREATE UNIQUE INDEX IF NOT EXISTS uniq_scans_active_per_grid
    ON scans (grid_id)
    WHERE status IN ('pending', 'processing');
