-- Migration: 070_vendor_directory
-- Description: Create vendors table, product_orders table, add vendor_id to products

-- 1. Vendors table
CREATE TABLE IF NOT EXISTS vendors (
  vendor_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES business_entities(business_id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  contact_name VARCHAR(255),
  phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(100),
  pincode VARCHAR(20),
  gst_number VARCHAR(30),
  payment_terms VARCHAR(100),
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  is_deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  created_by UUID REFERENCES staff(staff_id)
);

CREATE INDEX IF NOT EXISTS idx_vendors_business_id ON vendors(business_id);
CREATE INDEX IF NOT EXISTS idx_vendors_is_active ON vendors(is_active);
CREATE INDEX IF NOT EXISTS idx_vendors_business_name ON vendors(business_id, name);

-- 2. Product orders table (simple order history log)
CREATE TABLE IF NOT EXISTS product_orders (
  order_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES business_entities(business_id) ON DELETE CASCADE,
  vendor_id UUID REFERENCES vendors(vendor_id),
  product_id UUID REFERENCES products(product_id),
  store_id UUID REFERENCES stores(store_id),
  order_date DATE DEFAULT CURRENT_DATE,
  quantity DECIMAL(10,2) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  total_amount DECIMAL(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  notes TEXT,
  created_by UUID REFERENCES staff(staff_id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_orders_business_id ON product_orders(business_id);
CREATE INDEX IF NOT EXISTS idx_product_orders_vendor_id ON product_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_product_orders_product_id ON product_orders(product_id);
CREATE INDEX IF NOT EXISTS idx_product_orders_order_date ON product_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_product_orders_store_id ON product_orders(store_id);

-- 3. Add vendor_id to products table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'vendor_id'
  ) THEN
    ALTER TABLE products ADD COLUMN vendor_id UUID REFERENCES vendors(vendor_id);
    CREATE INDEX idx_products_vendor_id ON products(vendor_id);
  END IF;
END $$;
