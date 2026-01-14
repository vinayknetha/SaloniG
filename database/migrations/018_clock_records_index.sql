-- Migration: Add index for active clock-in record lookup
-- Purpose: Optimize overnight shift queries by indexing frequently filtered columns

-- Index for finding active clock-in records (used by /api/clock/status/:staffId)
-- Covers: staff_id, status, clock_out_time, is_deleted, clock_in_time
CREATE INDEX IF NOT EXISTS idx_employee_clock_active_shifts
ON employee_clock_records (staff_id, status, clock_in_time DESC)
WHERE clock_out_time IS NULL AND is_deleted = false;

-- Index for finding clock records by store and date (used by store operations)
CREATE INDEX IF NOT EXISTS idx_employee_clock_store_date
ON employee_clock_records (store_id, clock_date)
WHERE is_deleted = false;
