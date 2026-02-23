-- Migration 057: Add custom rupee amount discount support
-- Allows staff to enter flat rupee amounts as discounts, capped at a max percentage

ALTER TABLE discount_settings ADD COLUMN IF NOT EXISTS allow_custom_amount BOOLEAN DEFAULT FALSE;
ALTER TABLE discount_settings ADD COLUMN IF NOT EXISTS max_discount_percentage DECIMAL(5,2) DEFAULT 30;
