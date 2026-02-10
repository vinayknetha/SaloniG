-- ============================================================================
-- RECEIPTS TABLE
-- Stores generated payment receipts for audit trail and reprint functionality
-- ============================================================================

CREATE TABLE IF NOT EXISTS receipts (
    receipt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments(appointment_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    customer_id UUID REFERENCES users(user_id),
    customer_name VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20),
    staff_id UUID REFERENCES staff(staff_id),
    staff_name VARCHAR(255),
    receipt_number VARCHAR(50) NOT NULL,
    receipt_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    service_description TEXT,
    amount DECIMAL(10, 2) NOT NULL,
    payment_method VARCHAR(50),
    rewards_points INTEGER DEFAULT 0,
    notes TEXT,
    is_printed BOOLEAN DEFAULT FALSE,
    printed_at TIMESTAMP,
    printed_by UUID REFERENCES users(user_id),
    is_downloaded BOOLEAN DEFAULT FALSE,
    downloaded_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for fast querying
CREATE INDEX IF NOT EXISTS idx_receipts_appointment_id ON receipts(appointment_id);
CREATE INDEX IF NOT EXISTS idx_receipts_store_id ON receipts(store_id);
CREATE INDEX IF NOT EXISTS idx_receipts_customer_id ON receipts(customer_id);
CREATE INDEX IF NOT EXISTS idx_receipts_staff_id ON receipts(staff_id);
CREATE INDEX IF NOT EXISTS idx_receipts_receipt_number ON receipts(receipt_number);
CREATE INDEX IF NOT EXISTS idx_receipts_receipt_date ON receipts(receipt_date);
CREATE INDEX IF NOT EXISTS idx_receipts_is_printed ON receipts(is_printed);
CREATE INDEX IF NOT EXISTS idx_receipts_store_date ON receipts(store_id, receipt_date DESC);

