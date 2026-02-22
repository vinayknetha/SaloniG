-- Migration 056: Discount Module
-- Adds discount settings, store/employee permissions, and checkout discount columns

-- Discount settings per business
CREATE TABLE IF NOT EXISTS discount_settings (
  setting_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID UNIQUE,
  is_enabled BOOLEAN DEFAULT FALSE,
  allowed_percentages JSONB DEFAULT '[5,10,15,20,25,30,40,50]'::jsonb,
  permission_scope VARCHAR(20) DEFAULT 'all_stores' CHECK (permission_scope IN ('all_stores', 'specific_stores', 'per_employee')),
  require_reason BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Which stores can give discounts (when scope = 'specific_stores')
CREATE TABLE IF NOT EXISTS discount_store_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  store_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(business_id, store_id)
);

-- Which employees can give discounts (when scope = 'per_employee')
CREATE TABLE IF NOT EXISTS discount_employee_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  staff_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(business_id, staff_id)
);

-- Add pre-checkout discount columns to service_history (distinct from post-lock discount in migration 030)
ALTER TABLE service_history ADD COLUMN IF NOT EXISTS discount_percentage DECIMAL(5,2) DEFAULT 0;
ALTER TABLE service_history ADD COLUMN IF NOT EXISTS discount_amount_checkout DECIMAL(10,2) DEFAULT 0;
ALTER TABLE service_history ADD COLUMN IF NOT EXISTS discount_reason_checkout TEXT;
ALTER TABLE service_history ADD COLUMN IF NOT EXISTS discount_applied_by UUID;

-- Add discount columns to receipts
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS discount_percentage DECIMAL(5,2) DEFAULT 0;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) DEFAULT 0;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS discount_reason TEXT;
