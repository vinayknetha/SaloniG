-- Salary settings per business
CREATE TABLE IF NOT EXISTS salary_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES business_entities(business_id),
  allowed_leaves_per_month INT DEFAULT 1,
  leave_calculation_basis INT DEFAULT 30,
  salary_pay_day INT DEFAULT 8,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(business_id)
);

COMMENT ON TABLE salary_settings IS 'Per-business salary configuration for leave deductions';
COMMENT ON COLUMN salary_settings.allowed_leaves_per_month IS 'Free leaves per month (no salary cut)';
COMMENT ON COLUMN salary_settings.leave_calculation_basis IS 'Days used to calculate per-day salary (default 30)';
COMMENT ON COLUMN salary_settings.salary_pay_day IS 'Day of month when salary is paid (default 8th)';
