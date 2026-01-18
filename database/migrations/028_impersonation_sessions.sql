-- ============================================================================
-- IMPERSONATION SESSIONS
-- Track and audit Super Admin impersonation of users
-- ============================================================================

CREATE TABLE IF NOT EXISTS impersonation_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    super_admin_user_id UUID NOT NULL REFERENCES users(user_id),
    impersonated_user_id UUID NOT NULL REFERENCES users(user_id),
    impersonated_business_id UUID REFERENCES business_entities(business_id),
    mode VARCHAR(20) NOT NULL DEFAULT 'view_only' CHECK (mode IN ('view_only', 'full_access')),
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    end_reason VARCHAR(50),
    ip_address VARCHAR(45),
    user_agent TEXT,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'ended', 'expired')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_super_admin ON impersonation_sessions(super_admin_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_impersonated ON impersonation_sessions(impersonated_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_status ON impersonation_sessions(status);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_started_at ON impersonation_sessions(started_at);

-- Function to auto-expire sessions after 1 hour
CREATE OR REPLACE FUNCTION expire_old_impersonation_sessions()
RETURNS void AS $$
BEGIN
    UPDATE impersonation_sessions
    SET status = 'expired',
        ended_at = CURRENT_TIMESTAMP,
        end_reason = 'auto_expired',
        updated_at = CURRENT_TIMESTAMP
    WHERE status = 'active'
    AND started_at < CURRENT_TIMESTAMP - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE impersonation_sessions IS 'Tracks Super Admin impersonation sessions for audit and security purposes';
COMMENT ON COLUMN impersonation_sessions.mode IS 'view_only = read-only access, full_access = can perform actions';
COMMENT ON COLUMN impersonation_sessions.end_reason IS 'manual = user ended, auto_expired = timeout, logout = user logged out';
