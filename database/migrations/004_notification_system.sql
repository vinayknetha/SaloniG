-- Notification System Schema
-- Creates tables for notification templates, logs, and scheduled notifications

-- Notification templates (customizable per business)
CREATE TABLE IF NOT EXISTS notification_templates (
    template_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    template_code VARCHAR(50) NOT NULL, -- 'appointment_confirmation', 'reminder_1day', etc.
    notification_type VARCHAR(20) NOT NULL CHECK (notification_type IN ('sms', 'email', 'both')),
    template_name VARCHAR(100) NOT NULL,
    subject VARCHAR(255), -- For email
    body_template TEXT NOT NULL, -- Template with {{variables}}
    msg91_template_id VARCHAR(100), -- MSG91 DLT template ID for SMS
    variables JSONB, -- List of available variables: ['customerName', 'date', 'time', etc.]
    is_active BOOLEAN DEFAULT TRUE,
    is_system BOOLEAN DEFAULT FALSE, -- System templates can't be deleted
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(business_id, template_code)
);

-- Notification logs (audit trail)
CREATE TABLE IF NOT EXISTS notification_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    entity_type VARCHAR(50) NOT NULL, -- 'appointment', 'session', 'payout', etc.
    entity_id VARCHAR(100), -- Reference to the entity
    notification_type VARCHAR(20) NOT NULL CHECK (notification_type IN ('sms', 'email')),
    template_code VARCHAR(50),
    recipient_name VARCHAR(200),
    recipient_phone VARCHAR(20),
    recipient_email VARCHAR(255),
    subject VARCHAR(255),
    message_body TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'failed', 'cancelled')),
    provider VARCHAR(50), -- 'msg91', 'smtp', etc.
    provider_message_id VARCHAR(100), -- External message ID
    provider_response JSONB, -- Full response from provider
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Scheduled notifications (for reminders)
CREATE TABLE IF NOT EXISTS scheduled_notifications (
    schedule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    notification_type VARCHAR(20) NOT NULL CHECK (notification_type IN ('sms', 'email', 'both')),
    template_code VARCHAR(50) NOT NULL,
    recipient_phone VARCHAR(20),
    recipient_email VARCHAR(255),
    variables JSONB, -- Variables to fill in template
    scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'cancelled')),
    attempts INTEGER DEFAULT 0,
    last_attempt_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Notification preferences (per customer or staff)
CREATE TABLE IF NOT EXISTS notification_preferences (
    preference_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('customer', 'staff')),
    entity_id VARCHAR(100) NOT NULL, -- customer phone or staff_id
    sms_enabled BOOLEAN DEFAULT TRUE,
    email_enabled BOOLEAN DEFAULT TRUE,
    reminder_1day BOOLEAN DEFAULT TRUE,
    reminder_1hour BOOLEAN DEFAULT TRUE,
    promotional BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(entity_type, entity_id)
);

-- Add notification tracking columns to appointments
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS confirmation_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS reminder_1day_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS reminder_1hour_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS noshow_followup_sent_at TIMESTAMP WITH TIME ZONE;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_notification_templates_code ON notification_templates(template_code);
CREATE INDEX IF NOT EXISTS idx_notification_templates_business ON notification_templates(business_id);

CREATE INDEX IF NOT EXISTS idx_notification_logs_entity ON notification_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_status ON notification_logs(status);
CREATE INDEX IF NOT EXISTS idx_notification_logs_created ON notification_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_notification_logs_recipient ON notification_logs(recipient_phone, recipient_email);

CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_status ON scheduled_notifications(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_entity ON scheduled_notifications(entity_type, entity_id);

-- Insert default system templates
INSERT INTO notification_templates (template_code, notification_type, template_name, subject, body_template, variables, is_system)
VALUES
    ('appointment_confirmation', 'sms', 'Appointment Confirmation', NULL,
     'Hi {{customerName}}, your appointment at {{storeName}} is confirmed for {{date}} at {{time}}. See you soon!',
     '["customerName", "storeName", "date", "time", "appointmentNumber"]', TRUE),

    ('appointment_confirmation_email', 'email', 'Appointment Confirmation Email', 'Your Appointment is Confirmed - {{storeName}}',
     'Dear {{customerName}},\n\nYour appointment has been confirmed.\n\nDetails:\n- Date: {{date}}\n- Time: {{time}}\n- Location: {{storeName}}, {{storeAddress}}\n- Appointment #: {{appointmentNumber}}\n\nWe look forward to seeing you!\n\nBest regards,\n{{storeName}} Team',
     '["customerName", "storeName", "storeAddress", "date", "time", "appointmentNumber"]', TRUE),

    ('reminder_1day', 'sms', '1-Day Reminder', NULL,
     'Reminder: Your appointment at {{storeName}} is tomorrow at {{time}}. Reply CANCEL to cancel.',
     '["customerName", "storeName", "date", "time"]', TRUE),

    ('reminder_1hour', 'sms', '1-Hour Reminder', NULL,
     'Your appointment at {{storeName}} is in 1 hour at {{time}}. We look forward to seeing you!',
     '["customerName", "storeName", "time"]', TRUE),

    ('noshow_followup', 'sms', 'No-Show Follow-up', NULL,
     'We missed you today at {{storeName}}. Would you like to reschedule? Call us at {{storePhone}} or book online.',
     '["customerName", "storeName", "storePhone"]', TRUE),

    ('appointment_cancelled', 'sms', 'Appointment Cancelled', NULL,
     'Your appointment at {{storeName}} on {{date}} at {{time}} has been cancelled. To reschedule, visit us or call {{storePhone}}.',
     '["customerName", "storeName", "date", "time", "storePhone"]', TRUE),

    ('appointment_rescheduled', 'sms', 'Appointment Rescheduled', NULL,
     'Your appointment at {{storeName}} has been rescheduled to {{date}} at {{time}}. See you then!',
     '["customerName", "storeName", "date", "time", "appointmentNumber"]', TRUE)
ON CONFLICT (business_id, template_code) DO NOTHING;

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_notification_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_notification_templates_updated
    BEFORE UPDATE ON notification_templates
    FOR EACH ROW EXECUTE FUNCTION update_notification_updated_at();

CREATE TRIGGER tr_scheduled_notifications_updated
    BEFORE UPDATE ON scheduled_notifications
    FOR EACH ROW EXECUTE FUNCTION update_notification_updated_at();

CREATE TRIGGER tr_notification_preferences_updated
    BEFORE UPDATE ON notification_preferences
    FOR EACH ROW EXECUTE FUNCTION update_notification_updated_at();

-- Comments
COMMENT ON TABLE notification_templates IS 'Customizable notification message templates';
COMMENT ON TABLE notification_logs IS 'Audit log for all sent notifications';
COMMENT ON TABLE scheduled_notifications IS 'Queue for scheduled/pending notifications';
COMMENT ON TABLE notification_preferences IS 'User preferences for notification opt-in/opt-out';
