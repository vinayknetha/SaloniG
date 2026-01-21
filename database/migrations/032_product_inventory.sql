-- ============================================================================
-- PRODUCT INVENTORY & SALES MODULE
-- Migration: 032_product_inventory.sql
-- Description: Complete product management, inventory tracking, and sales
-- ============================================================================

-- ============================================================================
-- 1. PRODUCT MASTER TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS products (
    product_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100), -- e.g., 'shampoo', 'oil', 'cream', 'tools', 'accessories'
    brand VARCHAR(100),
    sku VARCHAR(100),
    unit VARCHAR(50) DEFAULT 'piece', -- piece, ml, gram, packet
    mrp DECIMAL(10,2) NOT NULL,
    selling_price DECIMAL(10,2) NOT NULL,
    cost_price DECIMAL(10,2),
    hsn_code VARCHAR(20),
    gst_rate DECIMAL(5,2) DEFAULT 18.00,
    barcode VARCHAR(100),
    image_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES staff(staff_id),
    CONSTRAINT uq_product_sku_business UNIQUE (business_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_products_business_id ON products(business_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON products(is_active);

-- ============================================================================
-- 2. PRODUCT INVENTORY (Stock per Store)
-- ============================================================================

CREATE TABLE IF NOT EXISTS product_inventory (
    inventory_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    current_stock DECIMAL(10,2) DEFAULT 0,
    reorder_level DECIMAL(10,2) DEFAULT 5,
    max_stock_level DECIMAL(10,2),
    last_restocked_at TIMESTAMP,
    last_sold_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_store_inventory UNIQUE (product_id, store_id)
);

CREATE INDEX IF NOT EXISTS idx_product_inventory_product ON product_inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_product_inventory_store ON product_inventory(store_id);
CREATE INDEX IF NOT EXISTS idx_product_inventory_low_stock ON product_inventory(current_stock, reorder_level);

-- ============================================================================
-- 3. STOCK MOVEMENTS (Audit Trail)
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_movements (
    movement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(product_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL,
    movement_type VARCHAR(50) NOT NULL, -- 'purchase', 'sale', 'adjustment', 'transfer_in', 'transfer_out', 'return', 'damage', 'expired'
    quantity DECIMAL(10,2) NOT NULL, -- Positive for in, negative for out
    unit_price DECIMAL(10,2),
    total_value DECIMAL(12,2),
    reference_type VARCHAR(50), -- 'product_sale', 'purchase_order', 'manual', 'transfer', 'service_usage'
    reference_id UUID,
    stock_before DECIMAL(10,2),
    stock_after DECIMAL(10,2),
    notes TEXT,
    created_by UUID REFERENCES staff(staff_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_store ON stock_movements(store_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type ON stock_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_stock_movements_date ON stock_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_reference ON stock_movements(reference_type, reference_id);

-- ============================================================================
-- 4. PRODUCT SALES
-- ============================================================================

CREATE TABLE IF NOT EXISTS product_sales (
    sale_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    sale_number VARCHAR(50), -- Auto-generated sale number
    sale_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    customer_name VARCHAR(255),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(255),
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(10,2) DEFAULT 0,
    discount_reason TEXT,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    payment_method VARCHAR(50) NOT NULL, -- 'CASH', 'UPI', 'CARD', 'SPLIT'
    split_payments JSONB, -- For split payments
    linked_session_id VARCHAR(100), -- Optional link to service_history
    status VARCHAR(50) DEFAULT 'completed', -- 'completed', 'returned', 'partially_returned', 'voided'
    notes TEXT,
    sold_by UUID REFERENCES staff(staff_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_sales_business ON product_sales(business_id);
CREATE INDEX IF NOT EXISTS idx_product_sales_store ON product_sales(store_id);
CREATE INDEX IF NOT EXISTS idx_product_sales_date ON product_sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_product_sales_customer ON product_sales(customer_phone);
CREATE INDEX IF NOT EXISTS idx_product_sales_linked_session ON product_sales(linked_session_id);

-- ============================================================================
-- 5. PRODUCT SALE ITEMS (Line items for each sale)
-- ============================================================================

CREATE TABLE IF NOT EXISTS product_sale_items (
    item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES product_sales(sale_id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(product_id),
    product_name VARCHAR(255) NOT NULL, -- Snapshot at time of sale
    quantity DECIMAL(10,2) NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL, -- Price at time of sale
    discount DECIMAL(10,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL,
    returned_quantity DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_sale_items_sale ON product_sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_product_sale_items_product ON product_sale_items(product_id);

-- ============================================================================
-- 6. PURCHASE ORDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS purchase_orders (
    po_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    po_number VARCHAR(100),
    supplier_name VARCHAR(255),
    supplier_contact VARCHAR(100),
    supplier_email VARCHAR(255),
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_date DATE,
    received_date DATE,
    status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'ordered', 'partial', 'received', 'cancelled'
    subtotal DECIMAL(12,2) DEFAULT 0,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    shipping_cost DECIMAL(10,2) DEFAULT 0,
    total_amount DECIMAL(12,2) DEFAULT 0,
    payment_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'partial', 'paid'
    notes TEXT,
    created_by UUID REFERENCES staff(staff_id),
    approved_by UUID REFERENCES staff(staff_id),
    approved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_business ON purchase_orders(business_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_store ON purchase_orders(store_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_date ON purchase_orders(order_date);

-- ============================================================================
-- 7. PURCHASE ORDER ITEMS
-- ============================================================================

CREATE TABLE IF NOT EXISTS purchase_order_items (
    item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id UUID NOT NULL REFERENCES purchase_orders(po_id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(product_id),
    product_name VARCHAR(255) NOT NULL,
    quantity_ordered DECIMAL(10,2) NOT NULL,
    quantity_received DECIMAL(10,2) DEFAULT 0,
    unit_cost DECIMAL(10,2) NOT NULL,
    total_cost DECIMAL(12,2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_purchase_order_items_po ON purchase_order_items(po_id);
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_product ON purchase_order_items(product_id);

-- ============================================================================
-- 8. STOCK TRANSFERS (Between Stores)
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_transfers (
    transfer_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    from_store_id UUID NOT NULL REFERENCES stores(store_id),
    to_store_id UUID NOT NULL REFERENCES stores(store_id),
    transfer_number VARCHAR(100),
    transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'in_transit', 'received', 'cancelled'
    notes TEXT,
    initiated_by UUID REFERENCES staff(staff_id),
    received_by UUID REFERENCES staff(staff_id),
    received_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stock_transfers_business ON stock_transfers(business_id);
CREATE INDEX IF NOT EXISTS idx_stock_transfers_from_store ON stock_transfers(from_store_id);
CREATE INDEX IF NOT EXISTS idx_stock_transfers_to_store ON stock_transfers(to_store_id);
CREATE INDEX IF NOT EXISTS idx_stock_transfers_status ON stock_transfers(status);

-- ============================================================================
-- 9. STOCK TRANSFER ITEMS
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_transfer_items (
    item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL REFERENCES stock_transfers(transfer_id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(product_id),
    quantity DECIMAL(10,2) NOT NULL,
    received_quantity DECIMAL(10,2) DEFAULT 0,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_stock_transfer_items_transfer ON stock_transfer_items(transfer_id);
CREATE INDEX IF NOT EXISTS idx_stock_transfer_items_product ON stock_transfer_items(product_id);

-- ============================================================================
-- 10. LOW STOCK ALERTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS low_stock_alerts (
    alert_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(product_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL,
    current_stock DECIMAL(10,2) NOT NULL,
    reorder_level DECIMAL(10,2) NOT NULL,
    alert_type VARCHAR(50) DEFAULT 'low_stock', -- 'low_stock', 'out_of_stock', 'expiring'
    is_acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_by UUID REFERENCES staff(staff_id),
    acknowledged_at TIMESTAMP,
    resolved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_low_stock_alerts_product ON low_stock_alerts(product_id);
CREATE INDEX IF NOT EXISTS idx_low_stock_alerts_store ON low_stock_alerts(store_id);
CREATE INDEX IF NOT EXISTS idx_low_stock_alerts_acknowledged ON low_stock_alerts(is_acknowledged);

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE products IS 'Master product catalog for the business';
COMMENT ON TABLE product_inventory IS 'Current stock levels per store';
COMMENT ON TABLE stock_movements IS 'Audit trail of all inventory changes';
COMMENT ON TABLE product_sales IS 'Product sales transactions at counter';
COMMENT ON TABLE product_sale_items IS 'Line items for each product sale';
COMMENT ON TABLE purchase_orders IS 'Purchase orders for restocking inventory';
COMMENT ON TABLE stock_transfers IS 'Inter-store stock transfers';
COMMENT ON TABLE low_stock_alerts IS 'Automated alerts for low stock levels';

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Function to update inventory on sale
CREATE OR REPLACE FUNCTION update_inventory_on_sale()
RETURNS TRIGGER AS $$
BEGIN
    -- Decrease inventory
    UPDATE product_inventory
    SET
        current_stock = current_stock - NEW.quantity,
        last_sold_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    WHERE product_id = NEW.product_id
    AND store_id = (SELECT store_id FROM product_sales WHERE sale_id = NEW.sale_id);

    -- Create stock movement record
    INSERT INTO stock_movements (product_id, store_id, business_id, movement_type, quantity, unit_price, reference_type, reference_id, created_at)
    SELECT NEW.product_id, ps.store_id, ps.business_id, 'sale', -NEW.quantity, NEW.unit_price, 'product_sale', NEW.sale_id, CURRENT_TIMESTAMP
    FROM product_sales ps WHERE ps.sale_id = NEW.sale_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS trg_update_inventory_on_sale ON product_sale_items;
CREATE TRIGGER trg_update_inventory_on_sale
    AFTER INSERT ON product_sale_items
    FOR EACH ROW
    EXECUTE FUNCTION update_inventory_on_sale();

-- Function to check and create low stock alerts
CREATE OR REPLACE FUNCTION check_low_stock_alert()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if stock is below reorder level and alert doesn't exist
    IF NEW.current_stock <= NEW.reorder_level THEN
        INSERT INTO low_stock_alerts (product_id, store_id, business_id, current_stock, reorder_level, alert_type)
        SELECT
            NEW.product_id,
            NEW.store_id,
            p.business_id,
            NEW.current_stock,
            NEW.reorder_level,
            CASE WHEN NEW.current_stock <= 0 THEN 'out_of_stock' ELSE 'low_stock' END
        FROM products p WHERE p.product_id = NEW.product_id
        ON CONFLICT DO NOTHING; -- Prevent duplicate alerts
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_low_stock ON product_inventory;
CREATE TRIGGER trg_check_low_stock
    AFTER UPDATE OF current_stock ON product_inventory
    FOR EACH ROW
    EXECUTE FUNCTION check_low_stock_alert();
