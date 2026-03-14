-- Migration: Session Parking - Allow multiple sessions per barber (active + parked)
-- Enables barbers to park a long session and serve a quick client

-- Add status column to track active vs parked sessions
ALTER TABLE active_sessions ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';

-- Drop the unique constraint that limits one session per staff
ALTER TABLE active_sessions DROP CONSTRAINT IF EXISTS uq_active_session_staff;

-- Add partial unique index: only ONE active session per staff (unlimited parked)
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_session_staff_active
  ON active_sessions (staff_id) WHERE status = 'active';

-- Add index for efficient staff+status lookups
CREATE INDEX IF NOT EXISTS idx_active_sessions_staff_status
  ON active_sessions (staff_id, status);
