-- ============================================================================
-- FIX: Change receipts.appointment_id from UUID to TEXT
-- Service history sessions use IDs like 'sess_1770771263083' which are not UUIDs.
-- The FK to appointments table must be dropped to allow non-UUID values.
-- ============================================================================

-- Drop the foreign key constraint
ALTER TABLE receipts DROP CONSTRAINT IF EXISTS receipts_appointment_id_fkey;

-- Change column type from UUID to TEXT
ALTER TABLE receipts ALTER COLUMN appointment_id TYPE TEXT USING appointment_id::TEXT;
