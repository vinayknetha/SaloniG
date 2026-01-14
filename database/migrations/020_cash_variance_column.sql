-- Migration: Add missing cash columns to store_daily_operations
-- Fixes: column sdo.cash_variance does not exist

-- Add missing columns for cash tracking
ALTER TABLE store_daily_operations
    ADD COLUMN IF NOT EXISTS actual_closing_balance DECIMAL(12, 2),
    ADD COLUMN IF NOT EXISTS expected_closing_balance DECIMAL(12, 2),
    ADD COLUMN IF NOT EXISTS cash_variance DECIMAL(12, 2);

-- Add comments for documentation
COMMENT ON COLUMN store_daily_operations.actual_closing_balance IS 'Actual cash counted at closing';
COMMENT ON COLUMN store_daily_operations.expected_closing_balance IS 'Expected cash based on transactions';
COMMENT ON COLUMN store_daily_operations.cash_variance IS 'Difference between actual and expected closing balance';

-- Create index for variance tracking
CREATE INDEX IF NOT EXISTS idx_store_operations_variance ON store_daily_operations(cash_variance)
WHERE cash_variance IS NOT NULL AND cash_variance != 0;
