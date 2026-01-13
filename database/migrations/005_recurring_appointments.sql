-- Migration: 005_recurring_appointments.sql
-- Description: Add recurring appointments support
-- Date: 2025

-- ================================================
-- Recurring Series Master Table
-- ================================================
CREATE TABLE IF NOT EXISTS recurring_series (
    series_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(20),
    customer_email VARCHAR(255),
    preferred_staff_id UUID,

    -- Recurrence pattern
    recurrence_type VARCHAR(20) NOT NULL CHECK (recurrence_type IN ('weekly', 'biweekly', 'monthly', 'custom')),
    recurrence_interval INTEGER NOT NULL DEFAULT 1, -- e.g., every 2 weeks
    recurrence_days_of_week JSONB, -- ['monday', 'thursday'] for weekly/custom
    day_of_month INTEGER, -- For monthly recurrence (1-31)

    -- Timing
    start_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,

    -- End conditions
    end_type VARCHAR(20) NOT NULL DEFAULT 'never' CHECK (end_type IN ('never', 'after_occurrences', 'on_date')),
    end_date DATE,
    max_occurrences INTEGER,
    occurrences_created INTEGER NOT NULL DEFAULT 0,

    -- Services
    services JSONB, -- Array of service objects
    estimated_amount DECIMAL(10, 2),

    -- Settings
    auto_create_days_ahead INTEGER NOT NULL DEFAULT 30, -- Auto-generate this many days ahead
    last_generated_date DATE, -- Track when we last generated occurrences

    -- Status
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled', 'completed')),
    cancellation_reason TEXT,

    -- Notes
    notes TEXT,

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by UUID
);

-- ================================================
-- Add Recurring Fields to Appointments Table
-- ================================================
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT FALSE;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS series_id UUID REFERENCES recurring_series(series_id) ON DELETE SET NULL;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS occurrence_number INTEGER;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS is_exception BOOLEAN DEFAULT FALSE; -- Modified from series pattern
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS exception_reason TEXT;

-- ================================================
-- Recurring Appointment Exceptions Table
-- Tracks skipped or modified occurrences
-- ================================================
CREATE TABLE IF NOT EXISTS recurring_exceptions (
    exception_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    series_id UUID NOT NULL REFERENCES recurring_series(series_id) ON DELETE CASCADE,
    exception_date DATE NOT NULL,
    exception_type VARCHAR(20) NOT NULL CHECK (exception_type IN ('skip', 'modify', 'cancel')),

    -- If modified, store the changes
    new_date DATE,
    new_time TIME,
    new_staff_id UUID,
    new_duration INTEGER,

    -- Linked appointment (if rescheduled)
    linked_appointment_id UUID,

    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by UUID
);

-- ================================================
-- Indexes for Performance
-- ================================================
CREATE INDEX IF NOT EXISTS idx_recurring_series_store_id ON recurring_series(store_id);
CREATE INDEX IF NOT EXISTS idx_recurring_series_status ON recurring_series(status);
CREATE INDEX IF NOT EXISTS idx_recurring_series_start_date ON recurring_series(start_date);
CREATE INDEX IF NOT EXISTS idx_recurring_series_staff ON recurring_series(preferred_staff_id);
CREATE INDEX IF NOT EXISTS idx_recurring_series_auto_generate ON recurring_series(status, last_generated_date) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_appointments_series_id ON appointments(series_id);
CREATE INDEX IF NOT EXISTS idx_appointments_is_recurring ON appointments(is_recurring) WHERE is_recurring = TRUE;

CREATE INDEX IF NOT EXISTS idx_recurring_exceptions_series ON recurring_exceptions(series_id, exception_date);

-- ================================================
-- Trigger for updated_at
-- ================================================
CREATE OR REPLACE FUNCTION update_recurring_series_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_recurring_series_updated ON recurring_series;
CREATE TRIGGER trigger_recurring_series_updated
    BEFORE UPDATE ON recurring_series
    FOR EACH ROW
    EXECUTE FUNCTION update_recurring_series_timestamp();

-- ================================================
-- View: Active Recurring Series with Next Occurrence
-- ================================================
CREATE OR REPLACE VIEW recurring_series_summary AS
SELECT
    rs.*,
    (
        SELECT MIN(appointment_date)
        FROM appointments a
        WHERE a.series_id = rs.series_id
          AND a.appointment_date >= CURRENT_DATE
          AND a.status NOT IN ('cancelled_by_customer', 'cancelled_by_store', 'completed', 'no_show')
    ) as next_occurrence_date,
    (
        SELECT COUNT(*)
        FROM appointments a
        WHERE a.series_id = rs.series_id
    ) as total_appointments,
    (
        SELECT COUNT(*)
        FROM appointments a
        WHERE a.series_id = rs.series_id
          AND a.status IN ('completed')
    ) as completed_appointments
FROM recurring_series rs;

-- ================================================
-- Comments
-- ================================================
COMMENT ON TABLE recurring_series IS 'Master table for recurring appointment patterns';
COMMENT ON TABLE recurring_exceptions IS 'Exceptions to recurring patterns (skips, modifications)';
COMMENT ON COLUMN recurring_series.recurrence_days_of_week IS 'JSON array of day names for weekly/custom patterns, e.g., ["monday", "thursday"]';
COMMENT ON COLUMN recurring_series.auto_create_days_ahead IS 'Number of days ahead to auto-generate appointments';
COMMENT ON COLUMN appointments.is_exception IS 'True if this occurrence was modified from the series pattern';
