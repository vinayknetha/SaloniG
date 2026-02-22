-- Migration 055: Add gst_skipped flag to receipts and service_history
-- Allows per-session GST skipping without changing global GST settings

ALTER TABLE receipts ADD COLUMN IF NOT EXISTS gst_skipped BOOLEAN DEFAULT FALSE;
ALTER TABLE service_history ADD COLUMN IF NOT EXISTS gst_skipped BOOLEAN DEFAULT FALSE;
