-- Migration: Add break reason/purpose tracking
-- Allows distinguishing official vs personal breaks

ALTER TABLE employee_clock_records
  ADD COLUMN IF NOT EXISTS break_reason VARCHAR(50);

COMMENT ON COLUMN employee_clock_records.break_reason IS 'Break purpose: official_work, official_meeting, personal_lunch, personal_prayer, personal_errand, other';
