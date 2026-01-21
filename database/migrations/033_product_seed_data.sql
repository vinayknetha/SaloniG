-- ============================================================================
-- PRODUCT SEED DATA
-- Migration: 033_product_seed_data.sql
-- Description: Sample product data for salon/barber shop inventory
-- ============================================================================

-- Insert products for the first business entity found
-- Uses INSERT ... ON CONFLICT to be idempotent (safe to run multiple times)

DO $$
DECLARE
    v_business_id UUID;
BEGIN
    -- Get the first business entity
    SELECT business_id INTO v_business_id FROM business_entities LIMIT 1;
    
    IF v_business_id IS NULL THEN
        RAISE NOTICE 'No business entity found. Skipping product seed data.';
        RETURN;
    END IF;

    -- Hair Care Products
    INSERT INTO products (business_id, name, description, category, brand, sku, unit, mrp, selling_price, cost_price, gst_rate, is_active)
    VALUES 
        (v_business_id, 'Gatsby Hair Wax', 'Strong hold styling wax for men', 'styling', 'Gatsby', 'GATSBY-WAX-75', 'piece', 250.00, 225.00, 150.00, 18.00, TRUE),
        (v_business_id, 'Set Wet Hair Gel', 'Wet look styling gel', 'styling', 'Set Wet', 'SETWET-GEL-100', 'piece', 150.00, 135.00, 90.00, 18.00, TRUE),
        (v_business_id, 'Beardo Hair Serum', 'Anti-frizz hair serum', 'hair-care', 'Beardo', 'BEARDO-SERUM-50', 'piece', 450.00, 399.00, 280.00, 18.00, TRUE),
        (v_business_id, 'Livon Hair Serum', 'Silky smooth hair serum', 'hair-care', 'Livon', 'LIVON-SERUM-100', 'piece', 280.00, 250.00, 175.00, 18.00, TRUE),
        (v_business_id, 'Tresemme Shampoo', 'Keratin smooth shampoo', 'shampoo', 'Tresemme', 'TRES-SHAMP-580', 'piece', 520.00, 475.00, 350.00, 18.00, TRUE),
        (v_business_id, 'Head & Shoulders', 'Anti-dandruff shampoo', 'shampoo', 'Head & Shoulders', 'HNS-SHAMP-340', 'piece', 320.00, 290.00, 210.00, 18.00, TRUE),
        (v_business_id, 'Dove Shampoo', 'Intensive repair shampoo', 'shampoo', 'Dove', 'DOVE-SHAMP-340', 'piece', 280.00, 255.00, 180.00, 18.00, TRUE)
    ON CONFLICT (business_id, sku) DO NOTHING;

    -- Beard & Grooming Products
    INSERT INTO products (business_id, name, description, category, brand, sku, unit, mrp, selling_price, cost_price, gst_rate, is_active)
    VALUES 
        (v_business_id, 'Beardo Beard Oil', 'Natural beard oil with argan', 'beard-care', 'Beardo', 'BEARDO-OIL-50', 'piece', 550.00, 495.00, 350.00, 18.00, TRUE),
        (v_business_id, 'Ustraa Beard Oil', 'Mooch & beard oil', 'beard-care', 'Ustraa', 'USTRAA-OIL-35', 'piece', 350.00, 315.00, 220.00, 18.00, TRUE),
        (v_business_id, 'Bombay Shaving Beard Wash', 'Charcoal beard wash', 'beard-care', 'Bombay Shaving', 'BSC-WASH-100', 'piece', 399.00, 359.00, 250.00, 18.00, TRUE),
        (v_business_id, 'The Man Company Beard Wax', 'Styling beard wax', 'beard-care', 'The Man Company', 'TMC-WAX-50', 'piece', 499.00, 449.00, 320.00, 18.00, TRUE)
    ON CONFLICT (business_id, sku) DO NOTHING;

    -- Skin Care Products
    INSERT INTO products (business_id, name, description, category, brand, sku, unit, mrp, selling_price, cost_price, gst_rate, is_active)
    VALUES 
        (v_business_id, 'Nivea Men Face Wash', 'Deep cleaning face wash', 'skin-care', 'Nivea', 'NIVEA-FW-100', 'piece', 220.00, 199.00, 140.00, 18.00, TRUE),
        (v_business_id, 'Garnier Men Face Wash', 'Oil clear face wash', 'skin-care', 'Garnier', 'GARNIER-FW-100', 'piece', 199.00, 179.00, 125.00, 18.00, TRUE),
        (v_business_id, 'Pond''s White Beauty Cream', 'Fairness cream for men', 'skin-care', 'Pond''s', 'PONDS-CREAM-50', 'piece', 180.00, 165.00, 115.00, 18.00, TRUE),
        (v_business_id, 'Old Spice After Shave', 'Classic after shave lotion', 'after-shave', 'Old Spice', 'OLDSPICE-AS-100', 'piece', 275.00, 249.00, 175.00, 18.00, TRUE),
        (v_business_id, 'Park Avenue After Shave', 'Cooling after shave', 'after-shave', 'Park Avenue', 'PARKAVE-AS-50', 'piece', 150.00, 135.00, 95.00, 18.00, TRUE)
    ON CONFLICT (business_id, sku) DO NOTHING;

    -- Hair Color & Treatment
    INSERT INTO products (business_id, name, description, category, brand, sku, unit, mrp, selling_price, cost_price, gst_rate, is_active)
    VALUES 
        (v_business_id, 'Godrej Expert Hair Color', 'Natural black hair color', 'hair-color', 'Godrej', 'GODREJ-BLK-40', 'piece', 75.00, 65.00, 45.00, 18.00, TRUE),
        (v_business_id, 'Garnier Color Naturals', 'Ammonia-free hair color', 'hair-color', 'Garnier', 'GARNIER-CLR-60', 'piece', 175.00, 155.00, 110.00, 18.00, TRUE),
        (v_business_id, 'L''Oreal Paris Excellence', 'Triple protection hair color', 'hair-color', 'L''Oreal', 'LOREAL-EXC-72', 'piece', 550.00, 495.00, 350.00, 18.00, TRUE),
        (v_business_id, 'Streax Hair Serum', 'Walnut oil hair serum', 'treatment', 'Streax', 'STREAX-SER-100', 'piece', 225.00, 199.00, 140.00, 18.00, TRUE)
    ON CONFLICT (business_id, sku) DO NOTHING;

    -- Accessories & Tools
    INSERT INTO products (business_id, name, description, category, brand, sku, unit, mrp, selling_price, cost_price, gst_rate, is_active)
    VALUES 
        (v_business_id, 'Wooden Hair Comb', 'Anti-static wooden comb', 'accessories', 'Generic', 'COMB-WOOD-01', 'piece', 150.00, 120.00, 60.00, 18.00, TRUE),
        (v_business_id, 'Hair Brush Round', 'Round styling brush', 'accessories', 'Generic', 'BRUSH-RND-01', 'piece', 250.00, 199.00, 100.00, 18.00, TRUE),
        (v_business_id, 'Disposable Razor Pack', 'Pack of 5 disposable razors', 'tools', 'Gillette', 'GILL-DISP-5', 'pack', 120.00, 99.00, 65.00, 18.00, TRUE),
        (v_business_id, 'Shaving Brush', 'Premium shaving brush', 'tools', 'Generic', 'SHAVE-BRUSH-01', 'piece', 180.00, 150.00, 75.00, 18.00, TRUE),
        (v_business_id, 'Hair Clips Set', 'Salon hair clips - 12 pcs', 'accessories', 'Generic', 'CLIPS-SET-12', 'set', 80.00, 65.00, 35.00, 18.00, TRUE),
        (v_business_id, 'Cape Cloth', 'Salon cutting cape', 'accessories', 'Generic', 'CAPE-BLK-01', 'piece', 350.00, 299.00, 180.00, 18.00, TRUE)
    ON CONFLICT (business_id, sku) DO NOTHING;

    RAISE NOTICE 'Product seed data inserted successfully for business_id: %', v_business_id;
END $$;
