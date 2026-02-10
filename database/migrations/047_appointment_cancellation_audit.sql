-- Add canceller metadata for appointments and support left-without-service tracking
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS cancelled_by UUID;

CREATE INDEX IF NOT EXISTS idx_appointments_cancelled_by ON appointments(cancelled_by);
