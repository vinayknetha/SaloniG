-- ============================================================================
-- CLOSING CONFIRMATION WORKFLOW
-- Migration: 031_closing_confirmation.sql
-- Description: Add physical cash count and variance approval for store closing
-- ============================================================================

-- Add closing confirmation columns to galla_daily_records
ALTER TABLE galla_daily_records
    ADD COLUMN IF NOT EXISTS physical_cash_count DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS expected_balance DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS cash_variance DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS closing_confirmed_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS closing_confirmed_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS variance_auto_approved BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS variance_approved_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS variance_approved_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS variance_approval_notes TEXT;

-- Add closing confirmation columns to store_daily_operations
ALTER TABLE store_daily_operations
    ADD COLUMN IF NOT EXISTS physical_cash_count DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS expected_balance DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS cash_variance DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS closing_confirmed_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS closing_confirmed_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS variance_auto_approved BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS variance_approved_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS variance_approved_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS variance_approval_notes TEXT,
    ADD COLUMN IF NOT EXISTS confirmation_required BOOLEAN DEFAULT TRUE;

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_galla_closing_confirmed_by ON galla_daily_records(closing_confirmed_by);
CREATE INDEX IF NOT EXISTS idx_galla_variance_auto_approved ON galla_daily_records(variance_auto_approved);
CREATE INDEX IF NOT EXISTS idx_store_ops_closing_confirmed ON store_daily_operations(closing_confirmed_by);

-- ============================================================================
-- CASH VARIANCE LOG
-- Track all cash variances for auditing and reporting
-- ============================================================================

CREATE TABLE IF NOT EXISTS cash_variance_log (
    variance_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    operation_date DATE NOT NULL,
    expected_balance DECIMAL(12,2) NOT NULL,
    physical_count DECIMAL(12,2) NOT NULL,
    variance DECIMAL(12,2) NOT NULL,
    variance_percentage DECIMAL(5,2),
    is_auto_approved BOOLEAN DEFAULT FALSE,
    approval_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'escalated', 'resolved'
    approved_by UUID REFERENCES staff(staff_id),
    approved_at TIMESTAMP,
    resolution_notes TEXT,
    category VARCHAR(50), -- 'rounding', 'counting_error', 'theft', 'system_error', 'unknown'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cash_variance_log_store ON cash_variance_log(store_id);
CREATE INDEX IF NOT EXISTS idx_cash_variance_log_date ON cash_variance_log(operation_date);
CREATE INDEX IF NOT EXISTS idx_cash_variance_log_status ON cash_variance_log(approval_status);
CREATE INDEX IF NOT EXISTS idx_cash_variance_log_business ON cash_variance_log(business_id);

-- ============================================================================
-- STORE CLOSING SETTINGS
-- Per-business settings for closing workflow
-- ============================================================================

CREATE TABLE IF NOT EXISTS store_closing_settings (
    setting_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL UNIQUE REFERENCES business_entities(business_id),
    auto_approve_threshold DECIMAL(10,2) DEFAULT 20.00, -- Auto-approve variance up to this amount
    require_physical_count BOOLEAN DEFAULT TRUE,
    require_closing_confirmation BOOLEAN DEFAULT TRUE,
    allow_variance_without_approval BOOLEAN DEFAULT FALSE,
    escalation_threshold DECIMAL(10,2) DEFAULT 500.00, -- Escalate to owner if variance exceeds this
    notify_on_variance BOOLEAN DEFAULT TRUE,
    notify_on_large_variance BOOLEAN DEFAULT TRUE,
    large_variance_threshold DECIMAL(10,2) DEFAULT 100.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON COLUMN galla_daily_records.physical_cash_count IS 'Actual cash counted in drawer at closing';
COMMENT ON COLUMN galla_daily_records.expected_balance IS 'System-calculated expected cash based on transactions';
COMMENT ON COLUMN galla_daily_records.cash_variance IS 'Difference between physical count and expected (physical - expected)';
COMMENT ON COLUMN galla_daily_records.variance_auto_approved IS 'Whether variance was auto-approved (within threshold)';
COMMENT ON COLUMN store_daily_operations.confirmation_required IS 'Whether closing confirmation is required for this store';
COMMENT ON TABLE cash_variance_log IS 'Audit log of all cash variances during store closings';
COMMENT ON TABLE store_closing_settings IS 'Business-level settings for store closing workflow';
