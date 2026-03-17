-- Website Content Management Tables
-- Stores all public-facing content for Pricing and Features pages

-- Pricing Plans
CREATE TABLE IF NOT EXISTS website_pricing_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    monthly_price INTEGER NOT NULL,
    staff_limit VARCHAR(50) NOT NULL,
    description TEXT,
    features JSONB NOT NULL DEFAULT '[]',
    is_highlighted BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Pricing Comparison Rows
CREATE TABLE IF NOT EXISTS website_pricing_comparison (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(100) NOT NULL,
    feature_name VARCHAR(200) NOT NULL,
    starter_value VARCHAR(50) NOT NULL DEFAULT 'false',
    professional_value VARCHAR(50) NOT NULL DEFAULT 'false',
    enterprise_value VARCHAR(50) NOT NULL DEFAULT 'false',
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add-ons
CREATE TABLE IF NOT EXISTS website_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    price_label VARCHAR(100) NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- FAQs
CREATE TABLE IF NOT EXISTS website_faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page VARCHAR(20) NOT NULL DEFAULT 'pricing',
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Features (for Features page)
CREATE TABLE IF NOT EXISTS website_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    feature_id VARCHAR(100) UNIQUE NOT NULL,
    label VARCHAR(200) NOT NULL,
    icon VARCHAR(50) NOT NULL,
    category VARCHAR(100) NOT NULL,
    short_desc TEXT,
    headline TEXT,
    description TEXT,
    highlights JSONB NOT NULL DEFAULT '[]',
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Website Settings (key-value for misc config)
CREATE TABLE IF NOT EXISTS website_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value JSONB NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed: Pricing Plans
INSERT INTO website_pricing_plans (name, slug, monthly_price, staff_limit, description, features, is_highlighted, sort_order) VALUES
('Starter', 'starter', 2999, 'Up to 4 staff', 'Everything you need to get your salon online', '["Calendar & scheduling", "Point of sale", "Client profiles", "Basic reporting", "Email support", "Automated reminders"]', false, 1),
('Professional', 'professional', 5999, 'Up to 10 staff', 'Advanced tools to grow your business', '["Everything in Starter", "Online booking", "Memberships & packages", "Marketing campaigns", "Forms & charting", "Gift cards", "Priority support"]', true, 2),
('Enterprise', 'enterprise', 7999, 'Unlimited staff per store', 'Full power for multi-location businesses', '["Everything in Professional", "Multi-location management", "Payroll processing", "API access", "Dedicated account manager", "Custom integrations", "Advanced analytics"]', false, 3)
ON CONFLICT (slug) DO NOTHING;

-- Seed: Comparison
INSERT INTO website_pricing_comparison (category, feature_name, starter_value, professional_value, enterprise_value, sort_order) VALUES
('Scheduling', 'Calendar & Scheduling', 'true', 'true', 'true', 1),
('Scheduling', 'Online Booking', 'false', 'true', 'true', 2),
('Scheduling', 'Express Booking', 'false', 'true', 'true', 3),
('Scheduling', 'Automated Reminders', 'true', 'true', 'true', 4),
('Scheduling', 'Mobile App Access', 'true', 'true', 'true', 5),
('Payments', 'Point of Sale', 'true', 'true', 'true', 6),
('Payments', 'Card-on-File', 'false', 'true', 'true', 7),
('Payments', 'Self-Checkout', 'false', 'true', 'true', 8),
('Payments', 'Gift Cards', 'false', 'true', 'true', 9),
('Client Management', 'Client Profiles', 'true', 'true', 'true', 10),
('Client Management', 'Forms & Charting', 'false', 'true', 'true', 11),
('Client Management', 'Memberships & Packages', 'false', 'true', 'true', 12),
('Client Management', 'Loyalty Program', 'false', 'true', 'true', 13),
('Marketing', 'Campaigns', 'false', 'true', 'true', 14),
('Marketing', 'Automated Flows', 'false', 'true', 'true', 15),
('Marketing', 'Offers & Discounts', 'true', 'true', 'true', 16),
('Marketing', 'Virtual Waiting Room', 'false', 'true', 'true', 17),
('Management', 'Staff Management', 'Up to 4', 'Up to 10', 'Unlimited', 18),
('Management', 'Reporting', 'Basic', 'Advanced', 'Advanced', 19),
('Management', 'Inventory Management', 'false', 'true', 'true', 20),
('Management', 'Multi-Location', 'false', 'false', 'true', 21),
('Management', 'Payroll Processing', 'false', 'false', 'true', 22),
('Support', 'Email Support', 'true', 'true', 'true', 23),
('Support', 'Priority Support', 'false', 'true', 'true', 24),
('Support', 'Dedicated Account Manager', 'false', 'false', 'true', 25);

-- Seed: Add-ons
INSERT INTO website_addons (name, price_label, description, sort_order) VALUES
('SMS Pack (5,000 credits)', '₹999/mo', 'Additional SMS credits for reminders and campaigns', 1),
('Extra Location', '₹1,999/mo', 'Add another salon location to your account', 2),
('WhatsApp Integration', '₹1,499/mo', 'Send booking confirmations and reminders via WhatsApp', 3),
('Advanced Analytics', '₹799/mo', 'Deep insights with custom dashboards and export', 4);

-- Seed: FAQs
INSERT INTO website_faqs (page, question, answer, sort_order) VALUES
('pricing', 'Can I change plans later?', 'Yes! You can upgrade or downgrade your plan at any time. When upgrading, you''ll get immediate access to new features. When downgrading, the change takes effect at the start of your next billing cycle.', 1),
('pricing', 'Is there a free trial?', 'Yes, all plans come with a 14-day free trial. No credit card required to start. You''ll have full access to all features in your chosen plan during the trial period.', 2),
('pricing', 'What payment methods do you accept?', 'We accept all major credit and debit cards, UPI, net banking, and wallet payments. For annual plans, we also support bank transfers.', 3),
('pricing', 'Are there any setup fees?', 'No, there are no setup fees or hidden charges. You only pay for your chosen plan and any optional add-ons.', 4),
('pricing', 'Can I cancel anytime?', 'Absolutely. There are no long-term contracts. You can cancel your subscription at any time, and you''ll continue to have access until the end of your current billing period.', 5),
('pricing', 'Do you offer discounts for annual billing?', 'Yes! When you choose annual billing, you save 20% compared to monthly billing. That''s like getting over 2 months free.', 6);

-- Seed: Features
INSERT INTO website_features (feature_id, label, icon, category, short_desc, headline, description, highlights, sort_order) VALUES
('calendar-scheduling', 'Calendar & Scheduling', 'Calendar', 'Scheduling & Payments', 'Single-screen calendar & checkout', 'Your Entire Day, One Beautiful Screen', 'Manage your entire appointment book from a single, intuitive calendar view. Drag-and-drop scheduling, automated confirmations, reminders, and cancellation notifications via email and text keep your day running smoothly.', '["Drag-and-drop appointment scheduling", "Automated email & SMS confirmations", "Smart reminders reduce no-shows by up to 40%", "Cancellation notifications sent instantly", "Color-coded by service type and stylist", "Real-time availability updates across all channels"]', 1),
('payments-pos', 'Payments & POS', 'CreditCard', 'Scheduling & Payments', 'Contactless checkout & card-on-file', 'Faster Checkout, Happier Clients', 'Accept payments seamlessly with card-on-file, contactless checkout, and self-checkout via text. Clients tip, sign, and pay from their own device — no more waiting at the front desk.', '["Card-on-file for instant repeat payments", "Contactless tap-to-pay support", "Self-checkout via text message link", "Clients tip and sign on their own device", "Automatic receipt generation and emailing", "Support for split payments and gift cards"]', 2),
('online-booking', 'Online Booking', 'Globe', 'Scheduling & Payments', 'No-account booking from your website', 'Book 24/7, No Account Required', 'Let clients book directly from your website without creating an account. Auto-collect deposits or full payments at booking. Sell gift cards and memberships online to drive revenue around the clock.', '["No-account-needed booking experience", "Embed directly on your website", "Auto-collect deposits or full payments", "Sell gift cards & memberships online", "Real-time availability sync", "Custom booking rules per service"]', 3),
('express-booking', 'Express Booking', 'Zap', 'Scheduling & Payments', 'Pre-arrival client onboarding via text', 'New Clients Ready Before They Arrive', 'Text a link to new clients to complete their details, add a credit card, accept policies, and upload photos before they walk in. Save time at check-in and start the appointment on time.', '["One-tap text link to onboard new clients", "Collect credit card before arrival", "Digital policy acceptance and signatures", "Photo uploads for consultation prep", "Pre-filled profiles save front-desk time"]', 4),
('mobile-apps', 'Mobile Apps', 'Smartphone', 'Scheduling & Payments', 'Run your salon from your phone', 'Your Salon in Your Pocket', 'Manage schedules, update staff availability, complete checkouts, and run reports — all from your phone. Stay connected to your business whether you''re on the floor or on the go.', '["Full schedule management on mobile", "Complete checkouts from anywhere", "Push notifications for new bookings", "Staff schedule updates in real-time", "Run reports and view dashboards"]', 5),
('client-management', 'Client Management', 'Users', 'Client Relationships', 'Complete client profiles & history', 'Know Every Client Like a Regular', 'Securely store client details, sales history, payment methods, birthdays, allergies, color formulas, and purchase history. Build lasting relationships with personalized service powered by detailed profiles.', '["Detailed client profiles with photos", "Complete service and purchase history", "Color formulas and treatment notes", "Birthday and anniversary tracking", "Allergy and sensitivity alerts", "Secure payment method storage"]', 6),
('call-text-chat', 'Call / Text / Chat', 'MessageSquare', 'Client Relationships', 'Real-time SMS & in-app messaging', 'Stay Connected, Build Loyalty', 'Real-time SMS messaging, appointment reminders, media sharing, and desktop-to-mobile chat keep you engaged with clients. Send photos of finished looks, confirm appointments, and answer questions instantly.', '["Two-way SMS messaging with clients", "Share photos and media in-chat", "Desktop and mobile chat sync", "Automated appointment reminders", "Quick-reply templates for common questions"]', 7),
('memberships-packages', 'Memberships & Packages', 'Package', 'Client Relationships', 'Recurring revenue with flexible plans', 'Predictable Revenue, Loyal Clients', 'Build recurring revenue with flexible memberships. Offer exclusive member discounts that apply automatically at checkout. Create service packages that encourage repeat visits and long-term loyalty.', '["Flexible membership tiers and pricing", "Auto-applied member discounts at checkout", "Recurring billing with smart retry", "Service packages with visit tracking", "Member-only booking perks", "Churn analytics and retention tools"]', 8),
('forms-charting', 'Forms & Charting', 'FileText', 'Client Relationships', 'Custom intake forms & visual charting', 'Capture Every Detail, Every Visit', 'Create customizable intake forms, track client responses over time, use visual templates for charting, upload photos, annotate images, and collect digital signatures — all paperless.', '["Customizable digital intake forms", "Visual charting with body templates", "Photo uploads and image annotations", "Digital signature collection", "Form responses linked to client profiles", "Automatic form reminders before visits"]', 9),
('gift-cards', 'Gift Cards', 'Gift', 'Client Relationships', 'Branded digital gift cards', 'Turn Clients Into Gift-Givers', 'Sell branded digital gift cards with custom amounts directly on your website. Track sales, usage, and balances in one place. Gift cards drive new client acquisition and boost revenue during holidays.', '["Branded digital gift cards", "Custom amounts and designs", "Sell directly from your website", "Automatic balance tracking", "Email delivery with custom messages"]', 10),
('automated-flows', 'Automated Flows', 'RefreshCw', 'Marketing & Automation', 'Trigger-based email & text sequences', 'Set It and Forget It Marketing', 'Trigger curated emails and texts on bookings, form submissions, sales, and key events. Add filters, conditions, timing delays, and goals to create sophisticated marketing automations that run themselves.', '["Event-triggered email and SMS sequences", "Conditional logic and branching", "Timing delays and scheduling", "Goal tracking and conversion metrics", "Pre-built templates for common flows", "A/B testing for message optimization"]', 11),
('campaigns', 'Campaigns', 'Megaphone', 'Marketing & Automation', 'Drag-and-drop email builder', 'Beautiful Emails in Minutes', 'Build stunning announcement emails and newsletters with a drag-and-drop builder. Target custom audiences based on services booked, membership status, tags, and more to maximize engagement.', '["Drag-and-drop email builder", "Custom audience segmentation", "Pre-designed templates for salons", "Open and click tracking analytics", "Schedule campaigns in advance"]', 12),
('offers-discounts', 'Offers & Discounts', 'Tag', 'Marketing & Automation', 'Smart discounts & promotions', 'The Right Offer at the Right Time', 'Auto-apply exclusive discounts for members at checkout. Create targeted promotional offers for slow days, new services, or client win-back campaigns. Drive bookings with smart, time-limited deals.', '["Auto-applied member-exclusive discounts", "Time-limited promotional offers", "Targeted win-back campaigns", "Slow-day booking incentives", "Discount usage tracking and ROI"]', 13),
('virtual-waiting-room', 'Virtual Waiting Room', 'Clock', 'Marketing & Automation', 'Digital check-in & wait time updates', 'No More Crowded Lobbies', 'Digital check-in with real-time wait time updates. Manage walk-ins efficiently, reduce crowding in your lobby, and notify clients via text when their stylist is ready.', '["Digital check-in via phone or tablet", "Real-time wait time estimates", "Walk-in queue management", "Text notification when ready", "Reduce lobby crowding"]', 14),
('retail-inventory', 'Retail & Inventory', 'ShoppingBag', 'Management', 'Real-time inventory tracking', 'Never Miss a Sale', 'Real-time inventory tracking with easy reorder points to maximize retail sales. Know exactly what''s in stock, what''s running low, and what''s flying off the shelves.', '["Real-time stock level tracking", "Low-stock alerts and auto-reorder points", "Product performance analytics", "Barcode scanning for quick checkout", "Supplier management and purchase orders"]', 15),
('staff-management', 'Staff Management', 'UserCog', 'Management', 'Schedules, permissions & performance', 'Empower Your Team', 'Manage staff schedules, set granular permissions, track performance, and configure commission structures. Give your team the tools they need while keeping control of your business.', '["Flexible staff scheduling", "Role-based permissions and access control", "Performance tracking and goals", "Commission and tip management", "Time clock with attendance tracking", "Staff profile pages for online booking"]', 16),
('reporting', 'Reporting', 'BarChart3', 'Management', 'Comprehensive business analytics', 'Data-Driven Decisions', 'Detailed reports on staff performance, sales, payments, and inventory. Track productivity, pre-booking rates, average ticket values, and revenue forecasts to grow your business strategically.', '["Staff performance and productivity reports", "Sales and revenue analytics", "Payment and tip breakdowns", "Pre-booking and retention rates", "Average ticket value tracking", "Revenue forecasting and trends"]', 17),
('multi-location', 'Multi-Location', 'Building2', 'Management', 'Manage all locations from one dashboard', 'Scale Without the Chaos', 'Manage multiple salon locations from a single dashboard with consolidated reporting. Standardize services, pricing, and policies across locations while allowing local flexibility where needed.', '["Unified dashboard for all locations", "Consolidated reporting and analytics", "Standardized services and pricing", "Per-location staff and schedule management", "Cross-location client profiles"]', 18),
('payroll-processing', 'Payroll Processing', 'DollarSign', 'Management', 'Integrated full-service payroll', 'Payroll in Minutes, Not Hours', 'Integrated full-service payroll that pulls directly from your commission and time tracking data. Pay your staff on time, every time, and run payroll in just a few minutes.', '["Full-service payroll processing", "Auto-calculated commissions and tips", "Direct deposit support", "Tax filing and compliance", "Payroll reports and history"]', 19);

-- Seed: Website Settings
INSERT INTO website_settings (setting_key, setting_value, description) VALUES
('annual_discount_percent', '20', 'Annual billing discount percentage'),
('pricing_hero_title', '"Simple, Transparent Pricing"', 'Pricing page hero title'),
('pricing_hero_subtitle', '"Choose the plan that fits your salon. No hidden fees, no surprises. Start free for 14 days."', 'Pricing page hero subtitle'),
('pricing_cta_title', '"Start Your Free Trial"', 'Pricing page CTA title'),
('pricing_cta_subtitle', '"14 days free. No credit card required. Cancel anytime."', 'Pricing page CTA subtitle'),
('features_hero_title', '"Everything You Need to Run Your Salon"', 'Features page hero title'),
('features_hero_subtitle', '"Powerful tools designed specifically for salons, spas, and barbershops. Click any feature to learn more."', 'Features page hero subtitle')
ON CONFLICT (setting_key) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_website_pricing_plans_active ON website_pricing_plans(is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_website_pricing_comparison_active ON website_pricing_comparison(is_active, category, sort_order);
CREATE INDEX IF NOT EXISTS idx_website_addons_active ON website_addons(is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_website_faqs_active ON website_faqs(is_active, page, sort_order);
CREATE INDEX IF NOT EXISTS idx_website_features_active ON website_features(is_active, sort_order);
