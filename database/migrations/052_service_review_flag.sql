-- Migration 052: Add is_reviewed flag to services table
-- Services uploaded via bulk or created manually start as unreviewed (FALSE).
-- Only reviewed/approved services appear in barber-facing session views.

ALTER TABLE services ADD COLUMN IF NOT EXISTS is_reviewed BOOLEAN DEFAULT TRUE;

-- Mark all existing services as reviewed (they were already live)
UPDATE services SET is_reviewed = TRUE WHERE is_reviewed IS NULL;

-- Index for fast filtering of unreviewed services
CREATE INDEX IF NOT EXISTS idx_services_is_reviewed ON services (business_id, is_reviewed) WHERE is_reviewed = FALSE;
