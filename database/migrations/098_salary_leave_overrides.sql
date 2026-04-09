-- ============================================================================
-- Migration 098: Salary Leave Overrides
-- Owner can override deductible leave days per staff per month
-- ============================================================================

CREATE TABLE IF NOT EXISTS salary_leave_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  staff_id UUID NOT NULL,
  store_id UUID NOT NULL,
  period_month VARCHAR(7) NOT NULL, -- YYYY-MM format
  original_deductible_days INT NOT NULL DEFAULT 0,
  overridden_days INT NOT NULL DEFAULT 0,
  overridden_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_salary_leave_override UNIQUE (business_id, staff_id, store_id, period_month)
);

CREATE INDEX IF NOT EXISTS idx_salary_leave_overrides_biz_month ON salary_leave_overrides(business_id, period_month);
CREATE INDEX IF NOT EXISTS idx_salary_leave_overrides_staff ON salary_leave_overrides(staff_id, period_month);

COMMENT ON TABLE salary_leave_overrides IS 'Owner overrides for deductible leave days in salary calculation';
