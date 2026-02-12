-- Migration: 052_billing_tax_settings.sql
-- Description: Add GST/tax billing settings to business_notification_settings table
-- This allows each business to configure their tax rate for billing

-- Add billing/tax columns to business_notification_settings
ALTER TABLE business_notification_settings
  ADD COLUMN IF NOT EXISTS gst_enabled BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS gst_rate DECIMAL(5,2) DEFAULT 18.00,
  ADD COLUMN IF NOT EXISTS gstin VARCHAR(15) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tax_label VARCHAR(50) DEFAULT 'GST';

COMMENT ON COLUMN business_notification_settings.gst_enabled IS 'Whether GST/tax is enabled for billing';
COMMENT ON COLUMN business_notification_settings.gst_rate IS 'GST tax rate percentage (e.g. 18.00 for 18%)';
COMMENT ON COLUMN business_notification_settings.gstin IS 'GST Identification Number for the business';
COMMENT ON COLUMN business_notification_settings.tax_label IS 'Label for the tax (e.g. GST, VAT, Sales Tax)';
