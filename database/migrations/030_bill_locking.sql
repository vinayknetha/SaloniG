-- ============================================================================
-- BILL LOCKING SYSTEM
-- Migration: 030_bill_locking.sql
-- Description: Add bill locking and discount adjustment capabilities
-- ============================================================================

-- Add locking columns to service_history
ALTER TABLE service_history
    ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS locked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS unlock_requested_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS unlock_requested_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS unlock_approved_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS unlock_approved_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS discount_adjustment DECIMAL(10,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS discount_reason TEXT,
    ADD COLUMN IF NOT EXISTS discount_approved_by UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS discount_approved_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS original_amount DECIMAL(12,2);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_service_history_is_locked ON service_history(is_locked);
CREATE INDEX IF NOT EXISTS idx_service_history_locked_at ON service_history(locked_at);

-- Update existing records: mark all existing bills as locked with current timestamp
UPDATE service_history
SET
    is_locked = TRUE,
    locked_at = COALESCE(end_time, CURRENT_TIMESTAMP),
    original_amount = total_amount
WHERE is_locked IS NULL;

-- ============================================================================
-- BILL AUDIT LOG
-- Track all changes to bills including discount adjustments
-- ============================================================================

CREATE TABLE IF NOT EXISTS bill_audit_log (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id VARCHAR(100) NOT NULL,
    business_id UUID NOT NULL,
    store_id UUID REFERENCES stores(store_id),
    action_type VARCHAR(50) NOT NULL, -- 'created', 'locked', 'unlock_requested', 'unlock_approved', 'discount_applied', 'edited'
    action_by UUID REFERENCES staff(staff_id),
    action_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    previous_value JSONB, -- Previous state
    new_value JSONB, -- New state
    reason TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bill_audit_log_bill_id ON bill_audit_log(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_audit_log_business_id ON bill_audit_log(business_id);
CREATE INDEX IF NOT EXISTS idx_bill_audit_log_action_type ON bill_audit_log(action_type);
CREATE INDEX IF NOT EXISTS idx_bill_audit_log_action_at ON bill_audit_log(action_at);

-- ============================================================================
-- UNLOCK REQUESTS TABLE
-- For workflow where staff can request bill unlock and managers approve
-- ============================================================================

CREATE TABLE IF NOT EXISTS bill_unlock_requests (
    request_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id VARCHAR(100) NOT NULL,
    business_id UUID NOT NULL,
    store_id UUID REFERENCES stores(store_id),
    requested_by UUID NOT NULL REFERENCES staff(staff_id),
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reason TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'expired'
    reviewed_by UUID REFERENCES staff(staff_id),
    reviewed_at TIMESTAMP,
    review_notes TEXT,
    expires_at TIMESTAMP, -- Auto-expire pending requests after X hours
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bill_unlock_requests_bill_id ON bill_unlock_requests(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_unlock_requests_status ON bill_unlock_requests(status);
CREATE INDEX IF NOT EXISTS idx_bill_unlock_requests_business_id ON bill_unlock_requests(business_id);

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON COLUMN service_history.is_locked IS 'Bill is locked immediately after creation and cannot be edited';
COMMENT ON COLUMN service_history.locked_at IS 'Timestamp when the bill was locked';
COMMENT ON COLUMN service_history.discount_adjustment IS 'Post-lock discount applied by Owner/Manager';
COMMENT ON COLUMN service_history.discount_reason IS 'Reason for the discount adjustment';
COMMENT ON COLUMN service_history.original_amount IS 'Original bill amount before any discounts';
COMMENT ON TABLE bill_audit_log IS 'Audit trail for all bill modifications';
COMMENT ON TABLE bill_unlock_requests IS 'Workflow table for unlock request approval';
