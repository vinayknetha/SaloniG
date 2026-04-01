-- ============================================================================
-- Migration 097: Salary Disbursements
-- ============================================================================

CREATE TABLE IF NOT EXISTS salary_disbursements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  store_id UUID NOT NULL,
  staff_id UUID NOT NULL,
  staff_name VARCHAR(200),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  gross_salary DECIMAL(12,2) DEFAULT 0,
  total_advances DECIMAL(12,2) DEFAULT 0,
  leave_deductions DECIMAL(12,2) DEFAULT 0,
  commissions DECIMAL(12,2) DEFAULT 0,
  net_payout DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(20) DEFAULT 'CASH',
  disbursed_at TIMESTAMPTZ DEFAULT NOW(),
  disbursed_by UUID,
  notes TEXT,
  is_deleted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_salary_disbursements_store ON salary_disbursements(store_id, period_start);
CREATE INDEX IF NOT EXISTS idx_salary_disbursements_staff ON salary_disbursements(staff_id, period_start);
CREATE INDEX IF NOT EXISTS idx_salary_disbursements_business ON salary_disbursements(business_id, period_start, period_end);

COMMENT ON TABLE salary_disbursements IS 'Records of actual salary payouts — separate from galla daily transactions';
