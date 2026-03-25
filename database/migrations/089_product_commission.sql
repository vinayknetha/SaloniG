-- Migration 089: Add product commission percentage to staff table
-- Allows separate commission rates for services vs products

ALTER TABLE staff ADD COLUMN IF NOT EXISTS product_commission_percentage DECIMAL(5,2) DEFAULT 0;

COMMENT ON COLUMN staff.product_commission_percentage IS 'Commission percentage for product sales (0 = disabled)';
