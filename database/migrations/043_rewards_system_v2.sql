-- ============================================================================
-- REWARDS SYSTEM V2 - Enhanced Loyalty Settings
-- Migration: 043_rewards_system_v2.sql
-- Description: Add per-visit earning mode, reminder settings, and tracking
-- ============================================================================

-- ============================================================================
-- 1. EXTEND LOYALTY_SETTINGS TABLE
-- ============================================================================

ALTER TABLE loyalty_settings
    ADD COLUMN IF NOT EXISTS points_per_visit INTEGER DEFAULT 10,
    ADD COLUMN IF NOT EXISTS earn_mode VARCHAR(20) DEFAULT 'per_visit',
    ADD COLUMN IF NOT EXISTS reminder_interval_days INTEGER DEFAULT 25,
    ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS reminder_message_template TEXT;

-- Update default redemption_value for new rows (1 point = Rs 1)
ALTER TABLE loyalty_settings ALTER COLUMN redemption_value SET DEFAULT 1.0;

-- Update default min_redemption_points to 10
ALTER TABLE loyalty_settings ALTER COLUMN min_redemption_points SET DEFAULT 10;

-- ============================================================================
-- 2. EXTEND CLIENT_PROFILES TABLE
-- ============================================================================

ALTER TABLE client_profiles
    ADD COLUMN IF NOT EXISTS last_reminder_sent_at TIMESTAMP;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON COLUMN loyalty_settings.points_per_visit IS 'Flat points awarded per visit when earn_mode is per_visit';
COMMENT ON COLUMN loyalty_settings.earn_mode IS 'How points are earned: per_visit (flat) or per_rupee (bill-based)';
COMMENT ON COLUMN loyalty_settings.reminder_interval_days IS 'Days between recurring reward balance reminders';
COMMENT ON COLUMN loyalty_settings.reminder_enabled IS 'Whether to send recurring reward balance reminders';
COMMENT ON COLUMN loyalty_settings.reminder_message_template IS 'Custom SMS template for reward reminders';
COMMENT ON COLUMN client_profiles.last_reminder_sent_at IS 'When the last loyalty reminder was sent to this client';
