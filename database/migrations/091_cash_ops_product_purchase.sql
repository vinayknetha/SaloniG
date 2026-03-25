-- ============================================================================
-- Migration 091: Add product purchase fields to cash_ops
-- ============================================================================

ALTER TABLE cash_ops ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES products(product_id);
ALTER TABLE cash_ops ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES vendors(vendor_id);
ALTER TABLE cash_ops ADD COLUMN IF NOT EXISTS quantity DECIMAL(10,2);
