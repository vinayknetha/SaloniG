-- ============================================================================
-- Migration 096: Configurable Fiscal Periods
-- ============================================================================

-- Extend salary_settings with fiscal period configuration
ALTER TABLE salary_settings
  ADD COLUMN IF NOT EXISTS fiscal_period_type VARCHAR(20) DEFAULT 'monthly_calendar',
  ADD COLUMN IF NOT EXISTS fiscal_period_start_day INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS fiscal_reference_date DATE DEFAULT NULL;

COMMENT ON COLUMN salary_settings.fiscal_period_type IS 'monthly_calendar | monthly_custom | weekly | biweekly';
COMMENT ON COLUMN salary_settings.fiscal_period_start_day IS 'Day of month when fiscal period starts (for monthly_custom). E.g., 8 means 8th-7th cycle';
COMMENT ON COLUMN salary_settings.fiscal_reference_date IS 'Reference start date for weekly/biweekly periods';
