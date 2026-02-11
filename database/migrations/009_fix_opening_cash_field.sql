-- Migration: Fix opening_cash field for existing records
-- The store opening endpoint was incorrectly saving opening balance to total_cash_collected
-- This migration copies the value to the correct opening_cash column for today's open stores

UPDATE store_daily_operations
SET opening_cash = total_cash_collected
WHERE operation_date = CURRENT_DATE
  AND status = 'opened'
  AND opened_at IS NOT NULL
  AND closed_at IS NULL
  AND opening_cash = 0
  AND total_cash_collected > 0;
