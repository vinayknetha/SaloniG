-- Quick Passcode Login with Device Recognition
-- Migration 027

-- User passcodes table
CREATE TABLE IF NOT EXISTS user_passcodes (
    passcode_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    passcode_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    failed_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_passcode UNIQUE (user_id)
);

-- Trusted devices table
CREATE TABLE IF NOT EXISTS trusted_devices (
    device_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    device_fingerprint VARCHAR(64) NOT NULL,
    device_name VARCHAR(255),
    browser_family VARCHAR(100),
    os_family VARCHAR(100),
    last_ip_address VARCHAR(45),
    last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_device_fingerprint UNIQUE (user_id, device_fingerprint)
);

-- Passcode attempts audit log
CREATE TABLE IF NOT EXISTS passcode_attempts (
    attempt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(user_id),
    device_fingerprint VARCHAR(64),
    ip_address VARCHAR(45),
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_trusted_devices_fingerprint ON trusted_devices(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_trusted_devices_user_id ON trusted_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_user_passcodes_user_id ON user_passcodes(user_id);
CREATE INDEX IF NOT EXISTS idx_passcode_attempts_user_id ON passcode_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_passcode_attempts_created_at ON passcode_attempts(created_at);

-- Update trigger for user_passcodes
CREATE OR REPLACE FUNCTION update_passcode_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_passcode_updated_at ON user_passcodes;
CREATE TRIGGER trigger_update_passcode_updated_at
    BEFORE UPDATE ON user_passcodes
    FOR EACH ROW
    EXECUTE FUNCTION update_passcode_updated_at();
