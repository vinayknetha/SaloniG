-- Subscription Plan & Custom Pricing System
-- Allows per-tenant plan assignment and offer pricing

-- Add subscription plan columns to business_entities
ALTER TABLE business_entities
ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(50) DEFAULT 'starter',
ADD COLUMN IF NOT EXISTS custom_monthly_price INTEGER,
ADD COLUMN IF NOT EXISTS custom_price_reason TEXT,
ADD COLUMN IF NOT EXISTS custom_price_set_by UUID,
ADD COLUMN IF NOT EXISTS custom_price_expires_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS plan_changed_at TIMESTAMP;

-- Plan change history for audit trail
CREATE TABLE IF NOT EXISTS plan_change_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    old_plan VARCHAR(50),
    new_plan VARCHAR(50),
    old_price INTEGER,
    new_price INTEGER,
    custom_price INTEGER,
    changed_by UUID,
    changed_by_role VARCHAR(20) NOT NULL DEFAULT 'superadmin',
    reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_plan_change_history_business ON plan_change_history(business_id, created_at DESC);
