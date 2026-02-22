-- Migration 054: Add lifetime starting cash to stores table
-- This makes "Set Cash" a one-time setting per store

ALTER TABLE stores ADD COLUMN IF NOT EXISTS starting_cash DECIMAL(12,2);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS starting_cash_set_by UUID;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS starting_cash_set_at TIMESTAMPTZ;
