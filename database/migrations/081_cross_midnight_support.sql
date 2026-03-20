-- Migration 081: Cross-Midnight Store Operations Support
-- Adds columns to support stores that operate past midnight
-- All columns have defaults — zero breaking changes for existing stores

-- 1.1 Add close_day_offset to stores (0 = same day, 1 = closes next calendar day)
ALTER TABLE stores ADD COLUMN IF NOT EXISTS close_day_offset INTEGER DEFAULT 0;

-- 1.2 Add business_date to service_history (for correct revenue attribution)
ALTER TABLE service_history ADD COLUMN IF NOT EXISTS business_date DATE;

-- 1.3 Add session_operation_date to employee_clock_records (links clock to store session)
ALTER TABLE employee_clock_records ADD COLUMN IF NOT EXISTS session_operation_date DATE;

-- 1.4 Add scheduled_close_at to store_daily_operations (UTC time when session should close)
ALTER TABLE store_daily_operations ADD COLUMN IF NOT EXISTS scheduled_close_at TIMESTAMPTZ;

-- 1.5 Add closes_next_day flag to store_daily_operations
ALTER TABLE store_daily_operations ADD COLUMN IF NOT EXISTS closes_next_day BOOLEAN DEFAULT FALSE;

-- 1.6 Backfill business_date on existing service_history
-- Step 1: Use store session's operation_date where possible (cross-midnight aware)
UPDATE service_history sh
SET business_date = sdo.operation_date
FROM store_daily_operations sdo
WHERE sh.store_id = sdo.store_id
  AND sh.business_date IS NULL
  AND sh.end_time IS NOT NULL
  AND sdo.opened_at IS NOT NULL
  AND sh.end_time >= sdo.opened_at
  AND (sdo.closed_at IS NULL OR sh.end_time <= sdo.closed_at);

-- Step 2: Fallback for records with no matching session (use end_time date)
UPDATE service_history
SET business_date = DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')
WHERE business_date IS NULL AND end_time IS NOT NULL;

-- 1.6b Backfill session_operation_date on existing clock records from clock_date
UPDATE employee_clock_records
SET session_operation_date = clock_date
WHERE session_operation_date IS NULL AND clock_date IS NOT NULL;

-- Index for business_date queries
CREATE INDEX IF NOT EXISTS idx_service_history_business_date ON service_history(business_date);
CREATE INDEX IF NOT EXISTS idx_clock_records_session_op_date ON employee_clock_records(session_operation_date);
