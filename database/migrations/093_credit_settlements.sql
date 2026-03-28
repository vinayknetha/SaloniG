-- Credit settlements: track when credit transactions are settled
CREATE TABLE IF NOT EXISTS credit_settlements (
  settlement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id VARCHAR(100) NOT NULL,  -- references service_history.id
  business_id UUID NOT NULL REFERENCES business_entities(business_id),
  store_id UUID NOT NULL REFERENCES stores(store_id),
  customer_name VARCHAR(200),
  customer_phone VARCHAR(20),
  credit_amount DECIMAL(12,2) NOT NULL,
  settlement_amount DECIMAL(12,2) NOT NULL,
  settlement_method VARCHAR(50) DEFAULT 'CASH',  -- CASH, UPI, CARD, ONLINE
  settled_by UUID,  -- staff_id who settled
  settled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  settlement_date DATE NOT NULL,  -- business date of settlement
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credit_settlements_session ON credit_settlements(session_id);
CREATE INDEX IF NOT EXISTS idx_credit_settlements_business ON credit_settlements(business_id);
CREATE INDEX IF NOT EXISTS idx_credit_settlements_store ON credit_settlements(store_id);

-- Credit limit setting per business (default 1000)
ALTER TABLE business_notification_settings
  ADD COLUMN IF NOT EXISTS credit_limit DECIMAL(12,2) DEFAULT 1000;

COMMENT ON TABLE credit_settlements IS 'Tracks when credit (unpaid) service sessions are settled/paid';
COMMENT ON COLUMN credit_settlements.session_id IS 'The original service_history session that was on credit';
COMMENT ON COLUMN credit_settlements.settlement_date IS 'Business date when settlement happened (for Galla)';
