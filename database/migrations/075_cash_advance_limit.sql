-- Migration 075: Add per-employee cash advance limit
ALTER TABLE staff ADD COLUMN IF NOT EXISTS cash_advance_limit DECIMAL(10,2) DEFAULT 2000.00;

COMMENT ON COLUMN staff.cash_advance_limit IS 'Maximum cash advance amount this employee can request (INR)';

-- Set 2000 for all existing active employees
UPDATE staff SET cash_advance_limit = 2000.00 WHERE is_deleted = false;
