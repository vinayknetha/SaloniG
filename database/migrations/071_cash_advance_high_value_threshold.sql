-- Migration: 071_cash_advance_high_value_threshold.sql
-- Add configurable high-value advance threshold to cash settings
-- Previously hardcoded at 5000 in the frontend

ALTER TABLE store_closing_settings
  ADD COLUMN IF NOT EXISTS high_value_advance_threshold DECIMAL(10,2) DEFAULT 5000.00;

COMMENT ON COLUMN store_closing_settings.high_value_advance_threshold
  IS 'Cash advance requests above this amount require Owner approval (not Manager)';
