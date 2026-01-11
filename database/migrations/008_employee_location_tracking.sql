-- Migration: Employee Location Tracking System
-- Description: Tracks employee locations during work shifts with geofencing

-- Employee Location Logs - stores periodic location updates
CREATE TABLE IF NOT EXISTS employee_location_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign Keys
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    clock_record_id UUID REFERENCES employee_clock_records(clock_id),
    
    -- Location Data
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    accuracy_meters DECIMAL(10, 2),
    altitude DECIMAL(10, 2),
    heading DECIMAL(5, 2),
    speed DECIMAL(8, 2),
    
    -- Geofence Status
    is_within_geofence BOOLEAN NOT NULL DEFAULT FALSE,
    distance_from_store_meters DECIMAL(10, 2),
    
    -- Device Info
    device_id VARCHAR(255),
    device_type VARCHAR(50), -- 'android', 'ios', 'web'
    battery_level INTEGER,
    is_mock_location BOOLEAN DEFAULT FALSE,
    
    -- Timestamp
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    server_received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Indexes for efficient querying
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tracking Sessions - tracks when location tracking is active
CREATE TABLE IF NOT EXISTS employee_tracking_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign Keys
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    clock_record_id UUID REFERENCES employee_clock_records(clock_id),
    
    -- Session Details
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    tracking_reason VARCHAR(50) NOT NULL, -- 'clock_in', 'store_opening_duty', 'manual'
    
    -- Pre-shift tracking (for store opening duties)
    is_pre_shift BOOLEAN DEFAULT FALSE,
    scheduled_shift_start TIMESTAMP,
    
    -- Statistics
    total_locations_logged INTEGER DEFAULT 0,
    time_within_geofence_minutes INTEGER DEFAULT 0,
    time_outside_geofence_minutes INTEGER DEFAULT 0,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'paused', 'ended'
    end_reason VARCHAR(50), -- 'clock_out', 'store_closed', 'manual', 'shift_ended'
    
    -- Audit
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Geofence Violations - logs when employee leaves geofence during active tracking
CREATE TABLE IF NOT EXISTS geofence_violations (
    violation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign Keys
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    tracking_session_id UUID REFERENCES employee_tracking_sessions(session_id),
    
    -- Violation Details
    started_at TIMESTAMP NOT NULL,
    ended_at TIMESTAMP,
    duration_minutes INTEGER,
    
    -- Location at violation start
    exit_latitude DECIMAL(10, 8),
    exit_longitude DECIMAL(11, 8),
    exit_distance_meters DECIMAL(10, 2),
    
    -- Location at return (if returned)
    return_latitude DECIMAL(10, 8),
    return_longitude DECIMAL(11, 8),
    
    -- Acknowledgment
    acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_at TIMESTAMP,
    acknowledged_by UUID,
    explanation TEXT,
    
    -- Status
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'resolved', 'excused'
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Store Opening Duties - tracks which employees are responsible for store opening
CREATE TABLE IF NOT EXISTS store_opening_duties (
    duty_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign Keys
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    
    -- Schedule
    day_of_week INTEGER NOT NULL, -- 0=Sunday, 1=Monday, etc.
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_until DATE,
    
    -- Pre-shift tracking config
    pre_shift_tracking_minutes INTEGER DEFAULT 60, -- Start tracking 60 mins before shift
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    -- Audit
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Unique constraint: one employee per store per day
    CONSTRAINT uq_store_opening_duty UNIQUE (staff_id, store_id, day_of_week, effective_from)
);

-- Location Tracking Configuration - store-level settings
CREATE TABLE IF NOT EXISTS location_tracking_config (
    config_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Foreign Key (store-specific or business-wide if store_id is null)
    store_id UUID REFERENCES stores(store_id) ON DELETE CASCADE,
    business_id UUID REFERENCES business_entities(business_id),
    
    -- Geofence Settings
    geofence_radius_meters INTEGER DEFAULT 100,
    geofence_buffer_meters INTEGER DEFAULT 20, -- Buffer to prevent flapping at boundary
    
    -- Tracking Intervals
    location_update_interval_seconds INTEGER DEFAULT 300, -- 5 minutes
    high_accuracy_mode BOOLEAN DEFAULT FALSE,
    
    -- Pre-shift Settings
    pre_shift_tracking_enabled BOOLEAN DEFAULT TRUE,
    pre_shift_tracking_minutes INTEGER DEFAULT 60,
    
    -- Post-shift Behavior
    stop_tracking_on_clock_out BOOLEAN DEFAULT TRUE,
    stop_tracking_on_store_close BOOLEAN DEFAULT TRUE,
    grace_period_after_shift_minutes INTEGER DEFAULT 15,
    
    -- Violation Settings
    notify_on_geofence_exit BOOLEAN DEFAULT TRUE,
    violation_threshold_minutes INTEGER DEFAULT 5, -- Min time outside before violation
    max_violations_per_day INTEGER DEFAULT 3,
    
    -- Privacy
    track_only_during_work_hours BOOLEAN DEFAULT TRUE,
    allow_employee_to_pause BOOLEAN DEFAULT FALSE,
    
    -- Status
    is_enabled BOOLEAN DEFAULT TRUE,
    
    -- Audit
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Ensure either store_id or business_id is set
    CONSTRAINT chk_config_scope CHECK (store_id IS NOT NULL OR business_id IS NOT NULL)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_location_logs_staff_id ON employee_location_logs(staff_id);
CREATE INDEX IF NOT EXISTS idx_location_logs_store_id ON employee_location_logs(store_id);
CREATE INDEX IF NOT EXISTS idx_location_logs_recorded_at ON employee_location_logs(recorded_at);
CREATE INDEX IF NOT EXISTS idx_location_logs_staff_date ON employee_location_logs(staff_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_location_logs_geofence ON employee_location_logs(staff_id, is_within_geofence);

CREATE INDEX IF NOT EXISTS idx_tracking_sessions_staff ON employee_tracking_sessions(staff_id);
CREATE INDEX IF NOT EXISTS idx_tracking_sessions_active ON employee_tracking_sessions(staff_id, status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_tracking_sessions_store ON employee_tracking_sessions(store_id);

CREATE INDEX IF NOT EXISTS idx_geofence_violations_staff ON geofence_violations(staff_id);
CREATE INDEX IF NOT EXISTS idx_geofence_violations_active ON geofence_violations(staff_id, status) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_opening_duties_store ON store_opening_duties(store_id, day_of_week) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_opening_duties_staff ON store_opening_duties(staff_id) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_tracking_config_store ON location_tracking_config(store_id);
CREATE INDEX IF NOT EXISTS idx_tracking_config_business ON location_tracking_config(business_id);

-- Add geofence columns to stores if not exists (may already exist from schema)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'stores' AND column_name = 'geofence_radius_meters') THEN
        ALTER TABLE stores ADD COLUMN geofence_radius_meters INTEGER DEFAULT 100;
    END IF;
END $$;

-- Add store opening responsibility flag to staff
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'can_open_store') THEN
        ALTER TABLE staff ADD COLUMN can_open_store BOOLEAN DEFAULT FALSE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'can_close_store') THEN
        ALTER TABLE staff ADD COLUMN can_close_store BOOLEAN DEFAULT FALSE;
    END IF;
END $$;
