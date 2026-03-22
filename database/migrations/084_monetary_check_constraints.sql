-- Add CHECK constraints on monetary columns to prevent negative values
-- These are safe to add: existing data should already be non-negative,
-- and the application never intentionally writes negative amounts.

-- service_history
ALTER TABLE service_history ADD CONSTRAINT chk_sh_total_amount CHECK (total_amount >= 0);
ALTER TABLE service_history ADD CONSTRAINT chk_sh_tip_amount CHECK (tip_amount >= 0);

-- store_daily_operations
ALTER TABLE store_daily_operations ADD CONSTRAINT chk_sdo_opening_cash CHECK (opening_cash >= 0);
ALTER TABLE store_daily_operations ADD CONSTRAINT chk_sdo_total_sales_cash CHECK (total_sales_cash >= 0);
ALTER TABLE store_daily_operations ADD CONSTRAINT chk_sdo_total_sales_card CHECK (total_sales_card >= 0);
ALTER TABLE store_daily_operations ADD CONSTRAINT chk_sdo_total_sales_upi CHECK (total_sales_upi >= 0);
ALTER TABLE store_daily_operations ADD CONSTRAINT chk_sdo_total_tips_cash CHECK (total_tips_cash >= 0);
ALTER TABLE store_daily_operations ADD CONSTRAINT chk_sdo_total_expenses CHECK (total_expenses >= 0);

-- galla_daily_records
ALTER TABLE galla_daily_records ADD CONSTRAINT chk_gdr_opening_cash CHECK (opening_cash >= 0);
ALTER TABLE galla_daily_records ADD CONSTRAINT chk_gdr_total_sales_cash CHECK (total_sales_cash >= 0);
ALTER TABLE galla_daily_records ADD CONSTRAINT chk_gdr_total_sales_card CHECK (total_sales_card >= 0);
ALTER TABLE galla_daily_records ADD CONSTRAINT chk_gdr_total_sales_upi CHECK (total_sales_upi >= 0);
ALTER TABLE galla_daily_records ADD CONSTRAINT chk_gdr_total_tips_cash CHECK (total_tips_cash >= 0);
ALTER TABLE galla_daily_records ADD CONSTRAINT chk_gdr_total_expenses CHECK (total_expenses >= 0);

-- payments
ALTER TABLE payments ADD CONSTRAINT chk_payments_amount CHECK (amount >= 0);

-- services (base pricing)
ALTER TABLE services ADD CONSTRAINT chk_services_base_price CHECK (base_price >= 0);

-- products
ALTER TABLE products ADD CONSTRAINT chk_products_mrp CHECK (mrp >= 0);
ALTER TABLE products ADD CONSTRAINT chk_products_selling_price CHECK (selling_price >= 0);

-- employee_advances (cash_requests)
ALTER TABLE cash_requests ADD CONSTRAINT chk_cr_amount CHECK (amount >= 0);

-- galla_entries
ALTER TABLE galla_entries ADD CONSTRAINT chk_ge_amount CHECK (amount >= 0);

-- cash_ops
ALTER TABLE cash_ops ADD CONSTRAINT chk_co_amount CHECK (amount >= 0);

-- rating constraint on service_history
ALTER TABLE service_history ADD CONSTRAINT chk_sh_rating CHECK (rating BETWEEN 1 AND 5);

-- loyalty_settings
ALTER TABLE loyalty_settings ADD CONSTRAINT chk_ls_points_per_visit CHECK (points_per_visit >= 0);
ALTER TABLE loyalty_settings ADD CONSTRAINT chk_ls_points_per_rupee CHECK (points_per_rupee >= 0);
ALTER TABLE loyalty_settings ADD CONSTRAINT chk_ls_redemption_value CHECK (redemption_value >= 0);
ALTER TABLE loyalty_settings ADD CONSTRAINT chk_ls_min_redemption CHECK (min_redemption_points >= 0);

-- client_profiles loyalty points
ALTER TABLE client_profiles ADD CONSTRAINT chk_cp_loyalty_points CHECK (loyalty_points >= 0);
ALTER TABLE client_profiles ADD CONSTRAINT chk_cp_lifetime_points CHECK (lifetime_points >= 0);
