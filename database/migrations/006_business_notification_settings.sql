-- Migration: 006_business_notification_settings.sql
-- Description: Add business-level notification settings for owners
-- Date: 2026

-- ================================================
-- Business Notification Settings Table
-- ================================================
CREATE TABLE IF NOT EXISTS business_notification_settings (
    setting_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID,

    -- Global notification toggles
    notifications_enabled BOOLEAN DEFAULT TRUE,

    -- Customer notification settings
    customer_sms_enabled BOOLEAN DEFAULT TRUE,
    customer_email_enabled BOOLEAN DEFAULT TRUE,
    customer_appointment_confirmation BOOLEAN DEFAULT TRUE,
    customer_reminder_1day BOOLEAN DEFAULT TRUE,
    customer_reminder_1hour BOOLEAN DEFAULT TRUE,
    customer_noshow_followup BOOLEAN DEFAULT TRUE,
    customer_promotional BOOLEAN DEFAULT FALSE,

    -- Staff/Employee notification settings
    staff_sms_enabled BOOLEAN DEFAULT TRUE,
    staff_email_enabled BOOLEAN DEFAULT TRUE,
    staff_schedule_updates BOOLEAN DEFAULT TRUE,
    staff_appointment_alerts BOOLEAN DEFAULT TRUE,

    -- Timing settings
    reminder_1day_time TIME DEFAULT '09:00:00',  -- When to send 1-day reminders
    reminder_1hour_enabled_hours JSONB DEFAULT '{"start": 9, "end": 21}'::jsonb,  -- Only send during these hours

    -- Rate limits
    max_sms_per_customer_day INTEGER DEFAULT 3,
    max_email_per_customer_day INTEGER DEFAULT 5,

    -- Quiet hours (don't send notifications during these times)
    quiet_hours_enabled BOOLEAN DEFAULT TRUE,
    quiet_hours_start TIME DEFAULT '21:00:00',
    quiet_hours_end TIME DEFAULT '08:00:00',

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID
);

-- ================================================
-- Indexes
-- ================================================
CREATE INDEX IF NOT EXISTS idx_business_notification_settings_business
    ON business_notification_settings(business_id);

-- ================================================
-- Trigger for updated_at
-- ================================================
CREATE OR REPLACE FUNCTION update_business_notification_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_business_notification_settings_updated
    ON business_notification_settings;
CREATE TRIGGER trigger_business_notification_settings_updated
    BEFORE UPDATE ON business_notification_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_business_notification_settings_timestamp();

-- ================================================
-- Insert default settings for existing businesses
-- ================================================
INSERT INTO business_notification_settings (business_id)
SELECT business_id FROM business_entities
WHERE business_id NOT IN (
    SELECT business_id FROM business_notification_settings WHERE business_id IS NOT NULL
)
ON CONFLICT DO NOTHING;

-- ================================================
-- Comments
-- ================================================
COMMENT ON TABLE business_notification_settings IS 'Business-level notification settings controlled by owner';
COMMENT ON COLUMN business_notification_settings.notifications_enabled IS 'Master toggle for all notifications';
COMMENT ON COLUMN business_notification_settings.customer_sms_enabled IS 'Enable SMS notifications for customers';
COMMENT ON COLUMN business_notification_settings.customer_email_enabled IS 'Enable email notifications for customers';
COMMENT ON COLUMN business_notification_settings.staff_sms_enabled IS 'Enable SMS notifications for staff';
COMMENT ON COLUMN business_notification_settings.staff_email_enabled IS 'Enable email notifications for staff';
COMMENT ON COLUMN business_notification_settings.quiet_hours_enabled IS 'Prevent notifications during quiet hours';
