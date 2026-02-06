-- Tenant Approval Workflow
-- Adds pending_approval status for new tenant registrations

-- Add comment explaining valid status values
COMMENT ON COLUMN business_entities.status IS 'Valid values: pending_approval, active, inactive, suspended, rejected';

-- Add approval tracking columns to business_entities
ALTER TABLE business_entities
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(user_id),
ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES users(user_id);

-- Index for filtering pending approvals
CREATE INDEX IF NOT EXISTS idx_business_entities_pending ON business_entities(status) WHERE status = 'pending_approval';
