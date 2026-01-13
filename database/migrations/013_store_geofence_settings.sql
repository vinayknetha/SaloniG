-- Migration: 013_store_geofence_settings.sql
-- Description: Add geofence settings for store operations
-- Date: 2026

-- ================================================
-- Add geofence settings to business_notification_settings
-- ================================================
ALTER TABLE business_notification_settings
ADD COLUMN IF NOT EXISTS geofence_required_for_store_open BOOLEAN DEFAULT TRUE;

ALTER TABLE business_notification_settings
ADD COLUMN IF NOT EXISTS geofence_required_for_clock_in BOOLEAN DEFAULT TRUE;

-- ================================================
-- Comments
-- ================================================
COMMENT ON COLUMN business_notification_settings.geofence_required_for_store_open IS 'Require location verification to open store';
COMMENT ON COLUMN business_notification_settings.geofence_required_for_clock_in IS 'Require location verification for employee clock in';
