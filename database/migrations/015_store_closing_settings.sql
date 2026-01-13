-- Migration: 015_store_closing_settings.sql
-- Description: Add store closing reminder and auto-close functionality
-- Date: 2026

-- ================================================
-- Add opening/closing time to stores
-- ================================================
ALTER TABLE stores
    ADD COLUMN IF NOT EXISTS opening_time TIME DEFAULT '09:00:00',
    ADD COLUMN IF NOT EXISTS closing_time TIME DEFAULT '21:00:00';

COMMENT ON COLUMN stores.opening_time IS 'Daily store opening time';
COMMENT ON COLUMN stores.closing_time IS 'Daily store closing time';

-- ================================================
-- Add store closing notification settings
-- ================================================
ALTER TABLE business_notification_settings
    ADD COLUMN IF NOT EXISTS store_closing_reminder_enabled BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS store_closing_reminder_minutes INTEGER DEFAULT 15,
    ADD COLUMN IF NOT EXISTS owner_reminder_enabled BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS owner_reminder_interval_minutes INTEGER DEFAULT 15,
    ADD COLUMN IF NOT EXISTS auto_close_enabled BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS auto_close_after_minutes INTEGER DEFAULT 120;

COMMENT ON COLUMN business_notification_settings.store_closing_reminder_enabled IS 'Send reminder to staff before store closing';
COMMENT ON COLUMN business_notification_settings.store_closing_reminder_minutes IS 'Minutes before closing to send reminder (default 15)';
COMMENT ON COLUMN business_notification_settings.owner_reminder_enabled IS 'Send reminders to owner if store not closed on time';
COMMENT ON COLUMN business_notification_settings.owner_reminder_interval_minutes IS 'Interval between owner reminders (default 15 min)';
COMMENT ON COLUMN business_notification_settings.auto_close_enabled IS 'Automatically close store after timeout';
COMMENT ON COLUMN business_notification_settings.auto_close_after_minutes IS 'Minutes after closing time to auto-close (default 120)';

-- ================================================
-- Track reminder state in store_daily_operations
-- ================================================
ALTER TABLE store_daily_operations
    ADD COLUMN IF NOT EXISTS closing_reminder_sent_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS owner_reminders_sent INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_owner_reminder_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS auto_closed BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS auto_closed_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN store_daily_operations.closing_reminder_sent_at IS 'When staff closing reminder was sent';
COMMENT ON COLUMN store_daily_operations.owner_reminders_sent IS 'Count of owner reminders sent';
COMMENT ON COLUMN store_daily_operations.last_owner_reminder_at IS 'When last owner reminder was sent';
COMMENT ON COLUMN store_daily_operations.auto_closed IS 'Whether store was auto-closed by system';
COMMENT ON COLUMN store_daily_operations.auto_closed_at IS 'When store was auto-closed';

-- ================================================
-- Create store closing reminder logs table
-- ================================================
CREATE TABLE IF NOT EXISTS store_closing_reminder_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    operation_date DATE NOT NULL,
    reminder_type VARCHAR(50) NOT NULL CHECK (reminder_type IN ('staff_closing', 'owner_reminder', 'auto_close')),
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    recipient_type VARCHAR(20) CHECK (recipient_type IN ('staff', 'owner')),
    recipient_id UUID,
    recipient_phone VARCHAR(20),
    recipient_email VARCHAR(255),
    notification_result JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_closing_reminder_logs_store ON store_closing_reminder_logs(store_id, operation_date);
CREATE INDEX IF NOT EXISTS idx_closing_reminder_logs_type ON store_closing_reminder_logs(reminder_type, sent_at);

COMMENT ON TABLE store_closing_reminder_logs IS 'Logs for store closing reminders and auto-close actions';

-- ================================================
-- Notification templates for store closing
-- ================================================
INSERT INTO notification_templates (template_code, notification_type, template_name, body_template, variables, is_system)
VALUES
    ('store_closing_reminder', 'sms', 'Store Closing Reminder',
     'Reminder: {{storeName}} closes in {{minutesRemaining}} min. Please close store & clock-out. - SaloniG',
     '["storeName", "minutesRemaining", "closingTime"]'::jsonb, TRUE),

    ('owner_store_not_closed', 'sms', 'Store Not Closed Alert',
     'ALERT: {{storeName}} still open {{minutesPastClosing}} min after closing ({{closingTime}}). Please close or contact staff. - SaloniG',
     '["storeName", "closingTime", "minutesPastClosing"]'::jsonb, TRUE),

    ('store_auto_closed', 'sms', 'Store Auto-Closed',
     '{{storeName}} was auto-closed at {{autoCloseTime}} - was {{minutesPastClosing}} min past closing time ({{closingTime}}). Cash reconciliation pending. - SaloniG',
     '["storeName", "closingTime", "autoCloseTime", "minutesPastClosing"]'::jsonb, TRUE)
ON CONFLICT (business_id, template_code) DO NOTHING;
