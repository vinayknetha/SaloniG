-- Update pricing to 4-tier system: Start, Grow, Expand, Enterprise
-- Rename comparison columns to match new plan names

-- Add expand_value column to comparison table
ALTER TABLE website_pricing_comparison
ADD COLUMN IF NOT EXISTS expand_value VARCHAR(50) NOT NULL DEFAULT 'false';

-- Rename existing columns to match new plan names
-- starter_value -> start_value (keep as starter_value for backward compat)
-- professional_value -> grow_value (keep as professional_value for backward compat)
-- enterprise_value stays

-- Delete old plans and insert new ones
DELETE FROM website_pricing_plans WHERE slug IN ('starter', 'professional');

-- Update or insert the new plans
INSERT INTO website_pricing_plans (name, slug, monthly_price, staff_limit, description, features, is_highlighted, sort_order) VALUES
('Start', 'start', 749, 'Unlimited Users', 'Individuals and small teams', '["1 Register SimplePOS", "1 Branch", "Unlimited Users", "Unlimited POS Transactions", "Inventory Management", "Sales Management", "Customer Management", "Vendor Management", "Reports and Dashboards", "SMS and WhatsApp Support", "Counter Billing Apps: Windows, iOS, Android", "Offline Billing and Data Sync", "Track Expenses", "GST Reports and Filing", "Cloud-Based Data Backup & Recovery", "Till Opening and Closing Management", "Pocket Mobile App for Owners and Managers", "Item/SKU Up to 2000", "Email and WhatsApp Chat Support"]', false, 1),
('Grow', 'grow', 1499, 'Unlimited Users', 'Growing businesses', '["Everything in Start", "Appointments & Scheduling", "eBill on SMS and WhatsApp", "Wallet / Prepaid Card and Advances", "Job Card and KOT", "Offer Management", "Notifications Day Summary on WhatsApp", "Attendance Management", "Services Package Management", "Membership Management", "Membership Wallet Management", "Track Employee Sales and Incentives", "Stock Management", "Coupon Management", "Birthday/Anniversary Notifications", "Customer Document and Photo Management", "Services and Product Reminder Notifications", "Text SMS and WhatsApp Marketing", "Feedback and Review Management", "Customer Behavior Marketing", "Item/SKU Up to 7000", "Barcode Printing", "Users Rights Management", "Telephone and Priority Support"]', true, 2),
('Expand', 'expand', 2499, 'Unlimited Users', 'Advanced companies', '["Everything in Start and Grow", "Loyalty Point Program Management", "Control Negative Feedback", "Manage Google 5-Star Ratings Review", "Customer Refer-a-Friend Management", "Online Booking Management", "Lead Management", "Digital Catalog and QR", "Centralized Custom Dashboard", "Centralized Customer Database", "Centralized Package and Membership Wallet", "Multi-Store Inventory", "Multi-Store Transfer Employee", "Bill of Materials - Consumption", "Gift Card Management", "Employee Payout Management", "Item/SKU Up to 10,000", "Centralized Item Price Management", "Export for Tally", "Dedicated Account Manager Support"]', false, 3)
ON CONFLICT (slug) DO NOTHING;

-- Update enterprise plan
UPDATE website_pricing_plans SET monthly_price = 0, staff_limit = 'Unlimited Users', description = 'For large volume and growing business', name = 'Enterprise',
features = '["Everything in Start, Grow, and Expand", "Item/SKU Up to 20,000", "Customized Solution", "White Label", "Automated Tally Integration", "ZohoBooks Integration", "SAP ECC Integration", "SAP Business One Integration", "SAP S/4 HANA Integration", "Microsoft Dynamics AX Integration", "Microsoft Dynamics NAV Integration", "E-Invoicing Integration", "ClearTax Integration", "Order Management"]',
sort_order = 4 WHERE slug = 'enterprise';
