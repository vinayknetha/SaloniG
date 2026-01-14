-- Migration: Add active_sessions table for persisting in-progress sessions
-- Fixes: Walk-in sessions lost on logout/page refresh

CREATE TABLE IF NOT EXISTS active_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    client_id UUID, -- No FK constraint as clients may be walk-ins or stored elsewhere
    client_name VARCHAR(255),
    client_phone VARCHAR(50),
    client_email VARCHAR(255),
    client_gender VARCHAR(20),
    session_type VARCHAR(50) DEFAULT 'WALK_IN', -- WALK_IN, APPOINTMENT, ONLINE
    services JSONB DEFAULT '[]', -- Array of service objects with status
    start_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(12, 2) DEFAULT 0,
    tip_amount DECIMAL(12, 2) DEFAULT 0,
    split_payments JSONB, -- Payment breakdown by method
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_active_session_staff UNIQUE (staff_id) -- One active session per staff
);

CREATE INDEX IF NOT EXISTS idx_active_sessions_staff ON active_sessions(staff_id);
CREATE INDEX IF NOT EXISTS idx_active_sessions_store ON active_sessions(store_id);

COMMENT ON TABLE active_sessions IS 'Stores in-progress sessions that persist across logouts';
COMMENT ON COLUMN active_sessions.services IS 'JSON array of services with id, name, price, status, startedAt, completedAt';
