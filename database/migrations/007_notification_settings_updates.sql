-- Migration: 007_notification_settings_updates.sql
-- Description: Add recipient_type to scheduled_notifications and blocked status to logs
-- Date: 2026

-- Add recipient_type column to scheduled_notifications
ALTER TABLE scheduled_notifications
    ADD COLUMN IF NOT EXISTS recipient_type VARCHAR(20) DEFAULT 'customer'
    CHECK (recipient_type IN ('customer', 'staff'));

-- Update notification_logs status constraint to include 'blocked'
-- First drop the old constraint and add the new one
ALTER TABLE notification_logs DROP CONSTRAINT IF EXISTS notification_logs_status_check;
ALTER TABLE notification_logs ADD CONSTRAINT notification_logs_status_check
    CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'failed', 'cancelled', 'blocked'));

-- Add index for business notification settings lookup
CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_business
    ON scheduled_notifications(business_id);

-- Comments
COMMENT ON COLUMN scheduled_notifications.recipient_type IS 'Type of recipient: customer or staff';
