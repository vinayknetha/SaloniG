-- ============================================================================
-- Migration 095: P&L Settings and Period Snapshots
-- ============================================================================

-- P&L calculation settings per business
CREATE TABLE IF NOT EXISTS pnl_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL UNIQUE,
  include_tips_in_revenue BOOLEAN NOT NULL DEFAULT true,
  include_service_discounts BOOLEAN NOT NULL DEFAULT true,
  include_product_discounts BOOLEAN NOT NULL DEFAULT true,
  include_advances_in_pnl BOOLEAN NOT NULL DEFAULT true,
  include_commissions_in_pnl BOOLEAN NOT NULL DEFAULT true,
  include_cogs_in_pnl BOOLEAN NOT NULL DEFAULT true,
  include_salary_accrual BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE pnl_settings IS 'Per-business P&L report configuration';
COMMENT ON COLUMN pnl_settings.include_tips_in_revenue IS 'Whether tips are included in Gross Revenue calculation';
COMMENT ON COLUMN pnl_settings.include_salary_accrual IS 'Whether accrued salary costs are included in Net Profit calculation';

-- P&L period snapshots (finalized/locked periods)
CREATE TABLE IF NOT EXISTS pnl_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  snapshot_data JSONB NOT NULL,
  finalized_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_by UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(business_id, period_start, period_end)
);

COMMENT ON TABLE pnl_snapshots IS 'Frozen P&L snapshots for finalized periods';
COMMENT ON COLUMN pnl_snapshots.snapshot_data IS 'Complete P&L data at time of finalization';
