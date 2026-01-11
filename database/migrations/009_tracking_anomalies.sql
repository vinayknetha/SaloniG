-- Migration: Tracking Anomalies System
-- Description: Logs employee location deviations when they leave geofence without taking a break

-- Tracking Anomalies - logs when employee declines break while outside geofence
CREATE TABLE IF NOT EXISTS tracking_anomalies (
    anomaly_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Foreign Keys
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    tracking_session_id UUID REFERENCES employee_tracking_sessions(session_id),
    clock_record_id UUID REFERENCES employee_clock_records(clock_id),

    -- Anomaly Details
    anomaly_type VARCHAR(50) NOT NULL DEFAULT 'geofence_exit_no_break',
    -- Types: 'geofence_exit_no_break', 'extended_absence', 'suspicious_location', 'mock_location_detected'

    -- Timestamps
    detected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    duration_minutes INTEGER,

    -- Location at detection
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    distance_from_store_meters DECIMAL(10, 2),

    -- Employee Response
    break_offered BOOLEAN DEFAULT TRUE,
    break_declined BOOLEAN DEFAULT FALSE,
    employee_response VARCHAR(20), -- 'declined_break', 'took_break', 'no_response'

    -- Device Info at time of anomaly
    device_id VARCHAR(255),
    device_type VARCHAR(50),
    battery_level INTEGER,

    -- Manager Review
    reviewed BOOLEAN DEFAULT FALSE,
    reviewed_at TIMESTAMP,
    reviewed_by UUID REFERENCES staff(staff_id),
    review_notes TEXT,
    action_taken VARCHAR(50), -- 'warning_issued', 'documented', 'excused', 'disciplinary_action', 'none'

    -- Severity
    severity VARCHAR(20) DEFAULT 'low', -- 'low', 'medium', 'high', 'critical'

    -- Status
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'resolved', 'reviewed', 'escalated'

    -- Audit
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_tracking_anomalies_staff ON tracking_anomalies(staff_id);
CREATE INDEX IF NOT EXISTS idx_tracking_anomalies_store ON tracking_anomalies(store_id);
CREATE INDEX IF NOT EXISTS idx_tracking_anomalies_date ON tracking_anomalies(detected_at);
CREATE INDEX IF NOT EXISTS idx_tracking_anomalies_status ON tracking_anomalies(status);
CREATE INDEX IF NOT EXISTS idx_tracking_anomalies_unreviewed ON tracking_anomalies(store_id, reviewed) WHERE reviewed = FALSE;
CREATE INDEX IF NOT EXISTS idx_tracking_anomalies_staff_date ON tracking_anomalies(staff_id, detected_at DESC);

-- Add comment for documentation
COMMENT ON TABLE tracking_anomalies IS 'Logs employee location deviations when they are outside store geofence during work hours without being on break';
