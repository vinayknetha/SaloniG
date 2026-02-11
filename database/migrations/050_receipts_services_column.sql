-- ============================================================================
-- Add services JSONB column to receipts table
-- Stores individual service details with start/end times for receipt display
-- ============================================================================

ALTER TABLE receipts ADD COLUMN IF NOT EXISTS services JSONB;
