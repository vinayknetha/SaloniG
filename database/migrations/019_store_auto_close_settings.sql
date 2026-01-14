-- Migration: Add per-store auto-close settings
-- Each store can have its own auto-close configuration

-- Add auto-close settings to stores table
ALTER TABLE stores
    ADD COLUMN IF NOT EXISTS auto_close_enabled BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS auto_close_after_minutes INTEGER DEFAULT 120;

-- Add comments for documentation
COMMENT ON COLUMN stores.auto_close_enabled IS 'Whether auto-close is enabled for this store';
COMMENT ON COLUMN stores.auto_close_after_minutes IS 'Minutes after closing time to auto-close the store';
