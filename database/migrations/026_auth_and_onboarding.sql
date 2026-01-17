-- ============================================================================
-- AUTH AND ONBOARDING TABLES
-- Migration for tenant onboarding, staff invitations, and proper authentication
-- ============================================================================

-- Add auth columns to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS email_verification_token VARCHAR(255),
ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS password_reset_token VARCHAR(255),
ADD COLUMN IF NOT EXISTS password_reset_expires_at TIMESTAMP;

-- Add owner reference to business_entities
ALTER TABLE business_entities
ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(user_id);

-- Create index for owner lookup
CREATE INDEX IF NOT EXISTS idx_business_entities_owner ON business_entities(owner_user_id);

-- ============================================================================
-- STAFF INVITATIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff_invitations (
    invitation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    store_id UUID REFERENCES stores(store_id),
    email VARCHAR(255) NOT NULL,
    invitation_token VARCHAR(255) NOT NULL UNIQUE,
    designation VARCHAR(100),
    department VARCHAR(50) DEFAULT 'hair',
    employment_type VARCHAR(50) DEFAULT 'full_time',
    status VARCHAR(50) DEFAULT 'pending', -- pending, accepted, expired, cancelled
    expires_at TIMESTAMP NOT NULL,
    invited_by UUID REFERENCES users(user_id),
    invited_by_name VARCHAR(200),
    invitation_message TEXT,
    accepted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_staff_invitations_business ON staff_invitations(business_id);
CREATE INDEX IF NOT EXISTS idx_staff_invitations_email ON staff_invitations(email);
CREATE INDEX IF NOT EXISTS idx_staff_invitations_token ON staff_invitations(invitation_token);
CREATE INDEX IF NOT EXISTS idx_staff_invitations_status ON staff_invitations(status);

-- ============================================================================
-- PASSWORD RESET TOKENS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id),
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_hash ON password_reset_tokens(token_hash);

-- ============================================================================
-- AUTH EVENTS AUDIT LOG
-- ============================================================================
CREATE TABLE IF NOT EXISTS auth_events (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(user_id),
    event_type VARCHAR(50) NOT NULL, -- login, logout, password_change, password_reset, failed_login, etc.
    ip_address VARCHAR(45),
    user_agent TEXT,
    success BOOLEAN DEFAULT TRUE,
    failure_reason VARCHAR(255),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_events_user ON auth_events(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_events_type ON auth_events(event_type);
CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth_events(created_at);

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
