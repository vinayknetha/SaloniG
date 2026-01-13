-- Migration: Add break_start_time to employee_clock_records
-- Description: Tracks when an employee starts their break so it persists across login/logout

-- Add break_start_time column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'employee_clock_records' AND column_name = 'break_start_time') THEN
        ALTER TABLE employee_clock_records ADD COLUMN break_start_time TIMESTAMP;
    END IF;
END $$;

-- Add index for querying active breaks
CREATE INDEX IF NOT EXISTS idx_clock_records_break_start ON employee_clock_records(staff_id, break_start_time) WHERE break_start_time IS NOT NULL;
