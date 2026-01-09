-- Commission System Schema
-- Creates tables for commission tracking, entries, and payouts

-- Commission entries ledger (tracks individual commission earnings)
CREATE TABLE IF NOT EXISTS commission_entries (
    entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    source_type VARCHAR(50) NOT NULL CHECK (source_type IN ('service_history', 'manual_adjustment', 'bonus', 'deduction')),
    source_id VARCHAR(100), -- Reference to service_history.id or other source
    service_amount DECIMAL(12, 2) DEFAULT 0,
    tip_amount DECIMAL(10, 2) DEFAULT 0,
    commission_type VARCHAR(20) NOT NULL CHECK (commission_type IN ('percentage', 'flat', 'tiered', 'hybrid')),
    commission_rate DECIMAL(5, 2), -- Percentage or flat rate applied
    commission_amount DECIMAL(10, 2) NOT NULL,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'cancelled')),
    approved_by UUID REFERENCES staff(staff_id),
    approved_at TIMESTAMP WITH TIME ZONE,
    payout_id UUID, -- References commission_payouts when included in a payout
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE
);

-- Commission payouts (batch payments to staff)
CREATE TABLE IF NOT EXISTS commission_payouts (
    payout_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID REFERENCES stores(store_id),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    total_services DECIMAL(12, 2) DEFAULT 0,
    total_commission DECIMAL(12, 2) DEFAULT 0,
    total_tips DECIMAL(10, 2) DEFAULT 0,
    deductions DECIMAL(10, 2) DEFAULT 0,
    bonuses DECIMAL(10, 2) DEFAULT 0,
    net_amount DECIMAL(12, 2) NOT NULL,
    payment_method VARCHAR(20) CHECK (payment_method IN ('cash', 'bank_transfer', 'upi', 'cheque')),
    payment_reference VARCHAR(100), -- Transaction ID, cheque number, etc.
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'paid', 'cancelled')),
    approved_by UUID REFERENCES staff(staff_id),
    approved_at TIMESTAMP WITH TIME ZONE,
    paid_at TIMESTAMP WITH TIME ZONE,
    paid_by UUID REFERENCES staff(staff_id),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE
);

-- Commission rules (configurable commission structures per staff or role)
CREATE TABLE IF NOT EXISTS commission_rules (
    rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID REFERENCES staff(staff_id), -- NULL means applies to all
    store_id UUID REFERENCES stores(store_id), -- NULL means applies to all stores
    rule_name VARCHAR(100) NOT NULL,
    commission_type VARCHAR(20) NOT NULL CHECK (commission_type IN ('percentage', 'flat', 'tiered', 'hybrid')),
    base_percentage DECIMAL(5, 2), -- Base commission percentage
    flat_amount DECIMAL(10, 2), -- Flat commission per service
    min_service_amount DECIMAL(12, 2), -- Minimum service amount to qualify
    tier_structure JSONB, -- For tiered commissions: [{min: 0, max: 10000, rate: 10}, {min: 10001, max: 25000, rate: 15}]
    tip_share_percentage DECIMAL(5, 2) DEFAULT 100, -- How much of tips staff keeps
    is_active BOOLEAN DEFAULT TRUE,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to DATE, -- NULL means indefinite
    priority INTEGER DEFAULT 0, -- Higher priority rules override lower
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_commission_entries_staff ON commission_entries(staff_id);
CREATE INDEX IF NOT EXISTS idx_commission_entries_store ON commission_entries(store_id);
CREATE INDEX IF NOT EXISTS idx_commission_entries_date ON commission_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_commission_entries_status ON commission_entries(status);
CREATE INDEX IF NOT EXISTS idx_commission_entries_source ON commission_entries(source_type, source_id);

CREATE INDEX IF NOT EXISTS idx_commission_payouts_staff ON commission_payouts(staff_id);
CREATE INDEX IF NOT EXISTS idx_commission_payouts_period ON commission_payouts(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_commission_payouts_status ON commission_payouts(status);

CREATE INDEX IF NOT EXISTS idx_commission_rules_staff ON commission_rules(staff_id);
CREATE INDEX IF NOT EXISTS idx_commission_rules_active ON commission_rules(is_active, effective_from, effective_to);

-- Add foreign key to commission_entries for payout reference
ALTER TABLE commission_entries
ADD CONSTRAINT fk_commission_entries_payout
FOREIGN KEY (payout_id) REFERENCES commission_payouts(payout_id)
ON DELETE SET NULL;

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_commission_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_commission_entries_updated
    BEFORE UPDATE ON commission_entries
    FOR EACH ROW EXECUTE FUNCTION update_commission_updated_at();

CREATE TRIGGER tr_commission_payouts_updated
    BEFORE UPDATE ON commission_payouts
    FOR EACH ROW EXECUTE FUNCTION update_commission_updated_at();

CREATE TRIGGER tr_commission_rules_updated
    BEFORE UPDATE ON commission_rules
    FOR EACH ROW EXECUTE FUNCTION update_commission_updated_at();

-- Comments for documentation
COMMENT ON TABLE commission_entries IS 'Individual commission earning records for staff';
COMMENT ON TABLE commission_payouts IS 'Batch payout records for commission disbursement';
COMMENT ON TABLE commission_rules IS 'Configurable commission calculation rules';
