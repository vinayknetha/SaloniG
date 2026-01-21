-- ============================================================================
-- CUSTOMER SELF-REGISTRATION KIOSK & LOYALTY SYSTEM
-- Migration: 033_customer_kiosk_loyalty.sql
-- Description: Customer code generation, loyalty points, and marketing
-- ============================================================================

-- ============================================================================
-- 1. EXTEND CLIENT_PROFILES TABLE
-- ============================================================================

-- Add customer code and loyalty fields to existing client_profiles table
ALTER TABLE client_profiles
    ADD COLUMN IF NOT EXISTS customer_code VARCHAR(20),
    ADD COLUMN IF NOT EXISTS place VARCHAR(255),
    ADD COLUMN IF NOT EXISTS loyalty_points INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS lifetime_points INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS registration_source VARCHAR(50) DEFAULT 'staff', -- 'kiosk', 'staff', 'online', 'import'
    ADD COLUMN IF NOT EXISTS referral_code VARCHAR(20),
    ADD COLUMN IF NOT EXISTS referred_by VARCHAR(20), -- Phone of referrer
    ADD COLUMN IF NOT EXISTS communication_preference VARCHAR(50) DEFAULT 'both', -- 'sms', 'whatsapp', 'both', 'none'
    ADD COLUMN IF NOT EXISTS opt_in_marketing BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS last_visit_date DATE,
    ADD COLUMN IF NOT EXISTS total_visits INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_spent DECIMAL(12,2) DEFAULT 0;

-- Create unique index for customer code
CREATE UNIQUE INDEX IF NOT EXISTS idx_client_customer_code ON client_profiles(customer_code) WHERE customer_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_client_place ON client_profiles(place);
CREATE INDEX IF NOT EXISTS idx_client_loyalty_points ON client_profiles(loyalty_points);
CREATE INDEX IF NOT EXISTS idx_client_registration_source ON client_profiles(registration_source);

-- ============================================================================
-- 2. LOYALTY SETTINGS (Per Business)
-- ============================================================================

CREATE TABLE IF NOT EXISTS loyalty_settings (
    setting_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL UNIQUE REFERENCES business_entities(business_id),
    is_enabled BOOLEAN DEFAULT FALSE,
    points_per_rupee DECIMAL(10,4) DEFAULT 0.1, -- 1 point per ₹10 spent
    redemption_value DECIMAL(10,4) DEFAULT 0.1, -- 100 points = ₹10
    min_redemption_points INTEGER DEFAULT 100,
    max_redemption_percentage INTEGER DEFAULT 50, -- Max 50% of bill can be paid with points
    birthday_bonus_points INTEGER DEFAULT 50,
    first_visit_bonus INTEGER DEFAULT 25,
    referral_bonus_referee INTEGER DEFAULT 100, -- Points for referred customer
    referral_bonus_referrer INTEGER DEFAULT 100, -- Points for referrer
    points_expiry_days INTEGER DEFAULT 365, -- 0 = never expire
    allow_partial_redemption BOOLEAN DEFAULT TRUE,
    require_min_bill_for_earn DECIMAL(10,2) DEFAULT 0, -- Min bill amount to earn points
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_loyalty_settings_business ON loyalty_settings(business_id);

-- ============================================================================
-- 3. LOYALTY TRANSACTIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS loyalty_transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    store_id UUID REFERENCES stores(store_id),
    client_phone VARCHAR(20) NOT NULL,
    transaction_type VARCHAR(50) NOT NULL, -- 'earn', 'redeem', 'expire', 'bonus', 'adjustment', 'referral'
    points INTEGER NOT NULL, -- Positive for earn/bonus, negative for redeem/expire
    balance_after INTEGER NOT NULL,
    reference_type VARCHAR(50), -- 'service', 'product', 'birthday', 'referral', 'manual', 'first_visit', 'welcome'
    reference_id VARCHAR(100), -- Service history ID or product sale ID
    bill_amount DECIMAL(12,2),
    description TEXT,
    created_by UUID REFERENCES staff(staff_id),
    expires_at TIMESTAMP, -- For earned points that will expire
    expired_at TIMESTAMP, -- When points actually expired
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_loyalty_trans_client ON loyalty_transactions(client_phone);
CREATE INDEX IF NOT EXISTS idx_loyalty_trans_business ON loyalty_transactions(business_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_trans_type ON loyalty_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_loyalty_trans_date ON loyalty_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_loyalty_trans_expiry ON loyalty_transactions(expires_at) WHERE expires_at IS NOT NULL AND expired_at IS NULL;

-- ============================================================================
-- 4. MARKETING CAMPAIGNS
-- ============================================================================

CREATE TABLE IF NOT EXISTS marketing_campaigns (
    campaign_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    campaign_name VARCHAR(255) NOT NULL,
    campaign_type VARCHAR(50) NOT NULL, -- 'birthday', 'offer', 'reminder', 'promotion', 'inactive_customer', 'new_service'
    channel VARCHAR(50) NOT NULL DEFAULT 'both', -- 'sms', 'whatsapp', 'both', 'email'
    template_id VARCHAR(100), -- MSG91/WhatsApp template ID
    message_content TEXT NOT NULL,
    target_criteria JSONB, -- Criteria for selecting recipients (e.g., inactive days, birthday, etc.)
    include_coupon BOOLEAN DEFAULT FALSE,
    coupon_code VARCHAR(50),
    coupon_discount_type VARCHAR(50), -- 'percentage', 'fixed'
    coupon_discount_value DECIMAL(10,2),
    coupon_min_bill DECIMAL(10,2),
    coupon_valid_days INTEGER DEFAULT 30,
    scheduled_at TIMESTAMP,
    sent_at TIMESTAMP,
    status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'scheduled', 'sending', 'sent', 'cancelled', 'failed'
    recipient_count INTEGER DEFAULT 0,
    sent_count INTEGER DEFAULT 0,
    delivered_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    clicked_count INTEGER DEFAULT 0,
    converted_count INTEGER DEFAULT 0, -- Used coupon
    created_by UUID REFERENCES staff(staff_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_campaigns_business ON marketing_campaigns(business_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_type ON marketing_campaigns(campaign_type);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON marketing_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_scheduled ON marketing_campaigns(scheduled_at);

-- ============================================================================
-- 5. MARKETING MESSAGE RECIPIENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS marketing_recipients (
    recipient_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES marketing_campaigns(campaign_id) ON DELETE CASCADE,
    client_phone VARCHAR(20) NOT NULL,
    client_name VARCHAR(255),
    channel VARCHAR(50) NOT NULL, -- 'sms', 'whatsapp'
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'sent', 'delivered', 'failed', 'clicked', 'converted'
    sent_at TIMESTAMP,
    delivered_at TIMESTAMP,
    clicked_at TIMESTAMP,
    converted_at TIMESTAMP,
    error_message TEXT,
    message_id VARCHAR(100), -- External message ID from provider
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recipients_campaign ON marketing_recipients(campaign_id);
CREATE INDEX IF NOT EXISTS idx_recipients_phone ON marketing_recipients(client_phone);
CREATE INDEX IF NOT EXISTS idx_recipients_status ON marketing_recipients(status);

-- ============================================================================
-- 6. BIRTHDAY WISHES LOG
-- ============================================================================

CREATE TABLE IF NOT EXISTS birthday_wishes_log (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    client_phone VARCHAR(20) NOT NULL,
    client_name VARCHAR(255),
    wish_year INTEGER NOT NULL,
    channel VARCHAR(50) NOT NULL,
    status VARCHAR(50) DEFAULT 'sent',
    coupon_code VARCHAR(50),
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    message_id VARCHAR(100),
    CONSTRAINT uq_birthday_wish_year UNIQUE (business_id, client_phone, wish_year)
);

CREATE INDEX IF NOT EXISTS idx_birthday_wishes_business ON birthday_wishes_log(business_id);
CREATE INDEX IF NOT EXISTS idx_birthday_wishes_year ON birthday_wishes_log(wish_year);

-- ============================================================================
-- 7. KIOSK REGISTRATION LOG
-- ============================================================================

CREATE TABLE IF NOT EXISTS kiosk_registrations (
    registration_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL,
    store_id UUID REFERENCES stores(store_id),
    client_phone VARCHAR(20) NOT NULL,
    client_name VARCHAR(255),
    customer_code VARCHAR(20),
    is_new_customer BOOLEAN DEFAULT TRUE,
    registration_method VARCHAR(50) DEFAULT 'kiosk', -- 'kiosk', 'tablet', 'qr_scan'
    device_info JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_kiosk_reg_business ON kiosk_registrations(business_id);
CREATE INDEX IF NOT EXISTS idx_kiosk_reg_store ON kiosk_registrations(store_id);
CREATE INDEX IF NOT EXISTS idx_kiosk_reg_phone ON kiosk_registrations(client_phone);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Function to generate customer code from phone number (last 6 digits)
CREATE OR REPLACE FUNCTION generate_customer_code(phone VARCHAR)
RETURNS VARCHAR AS $$
BEGIN
    -- Return last 6 digits of phone number
    RETURN RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 6);
END;
$$ LANGUAGE plpgsql;

-- Function to award loyalty points
CREATE OR REPLACE FUNCTION award_loyalty_points(
    p_business_id UUID,
    p_store_id UUID,
    p_client_phone VARCHAR,
    p_points INTEGER,
    p_reference_type VARCHAR,
    p_reference_id VARCHAR,
    p_bill_amount DECIMAL,
    p_description TEXT,
    p_created_by UUID
)
RETURNS INTEGER AS $$
DECLARE
    v_current_points INTEGER;
    v_new_points INTEGER;
    v_expiry_days INTEGER;
    v_expires_at TIMESTAMP;
BEGIN
    -- Get current points
    SELECT COALESCE(loyalty_points, 0) INTO v_current_points
    FROM client_profiles WHERE client_phone = p_client_phone;

    -- Calculate new balance
    v_new_points := v_current_points + p_points;

    -- Get expiry days from settings
    SELECT COALESCE(points_expiry_days, 365) INTO v_expiry_days
    FROM loyalty_settings WHERE business_id = p_business_id;

    -- Calculate expiry date (only for earned points, not bonuses)
    IF v_expiry_days > 0 AND p_reference_type IN ('service', 'product') THEN
        v_expires_at := CURRENT_TIMESTAMP + (v_expiry_days || ' days')::INTERVAL;
    END IF;

    -- Update client profile
    UPDATE client_profiles
    SET
        loyalty_points = v_new_points,
        lifetime_points = COALESCE(lifetime_points, 0) + CASE WHEN p_points > 0 THEN p_points ELSE 0 END,
        updated_at = CURRENT_TIMESTAMP
    WHERE client_phone = p_client_phone;

    -- Log transaction
    INSERT INTO loyalty_transactions (
        business_id, store_id, client_phone, transaction_type, points,
        balance_after, reference_type, reference_id, bill_amount, description,
        created_by, expires_at
    ) VALUES (
        p_business_id, p_store_id, p_client_phone, 'earn', p_points,
        v_new_points, p_reference_type, p_reference_id, p_bill_amount, p_description,
        p_created_by, v_expires_at
    );

    RETURN v_new_points;
END;
$$ LANGUAGE plpgsql;

-- Function to redeem loyalty points
CREATE OR REPLACE FUNCTION redeem_loyalty_points(
    p_business_id UUID,
    p_store_id UUID,
    p_client_phone VARCHAR,
    p_points_to_redeem INTEGER,
    p_reference_id VARCHAR,
    p_bill_amount DECIMAL,
    p_created_by UUID
)
RETURNS TABLE(success BOOLEAN, message TEXT, new_balance INTEGER, discount_amount DECIMAL) AS $$
DECLARE
    v_current_points INTEGER;
    v_new_points INTEGER;
    v_min_redemption INTEGER;
    v_redemption_value DECIMAL;
    v_max_percentage INTEGER;
    v_max_points_for_bill INTEGER;
    v_actual_points INTEGER;
    v_discount DECIMAL;
BEGIN
    -- Get settings
    SELECT min_redemption_points, redemption_value, max_redemption_percentage
    INTO v_min_redemption, v_redemption_value, v_max_percentage
    FROM loyalty_settings WHERE business_id = p_business_id;

    -- Default settings if not configured
    v_min_redemption := COALESCE(v_min_redemption, 100);
    v_redemption_value := COALESCE(v_redemption_value, 0.1);
    v_max_percentage := COALESCE(v_max_percentage, 50);

    -- Get current points
    SELECT COALESCE(loyalty_points, 0) INTO v_current_points
    FROM client_profiles WHERE client_phone = p_client_phone;

    -- Check minimum points
    IF v_current_points < v_min_redemption THEN
        RETURN QUERY SELECT FALSE, 'Minimum ' || v_min_redemption || ' points required for redemption', v_current_points, 0::DECIMAL;
        RETURN;
    END IF;

    -- Check if enough points
    IF v_current_points < p_points_to_redeem THEN
        RETURN QUERY SELECT FALSE, 'Insufficient points', v_current_points, 0::DECIMAL;
        RETURN;
    END IF;

    -- Calculate max points based on bill amount
    v_max_points_for_bill := FLOOR((p_bill_amount * v_max_percentage / 100) / v_redemption_value);
    v_actual_points := LEAST(p_points_to_redeem, v_max_points_for_bill, v_current_points);

    -- Calculate discount
    v_discount := v_actual_points * v_redemption_value;

    -- Update balance
    v_new_points := v_current_points - v_actual_points;

    UPDATE client_profiles
    SET loyalty_points = v_new_points, updated_at = CURRENT_TIMESTAMP
    WHERE client_phone = p_client_phone;

    -- Log transaction
    INSERT INTO loyalty_transactions (
        business_id, store_id, client_phone, transaction_type, points,
        balance_after, reference_type, reference_id, bill_amount, description, created_by
    ) VALUES (
        p_business_id, p_store_id, p_client_phone, 'redeem', -v_actual_points,
        v_new_points, 'redemption', p_reference_id, p_bill_amount,
        'Redeemed ' || v_actual_points || ' points for ₹' || v_discount || ' discount',
        p_created_by
    );

    RETURN QUERY SELECT TRUE, 'Points redeemed successfully', v_new_points, v_discount;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON COLUMN client_profiles.customer_code IS 'Unique 6-digit code derived from phone number for quick lookup';
COMMENT ON COLUMN client_profiles.place IS 'Customer''s location/area for demographic analysis';
COMMENT ON COLUMN client_profiles.loyalty_points IS 'Current redeemable loyalty points balance';
COMMENT ON COLUMN client_profiles.lifetime_points IS 'Total points ever earned (for tier calculation)';
COMMENT ON TABLE loyalty_settings IS 'Business-level configuration for loyalty program';
COMMENT ON TABLE loyalty_transactions IS 'Full audit log of all loyalty point movements';
COMMENT ON TABLE marketing_campaigns IS 'Promotional and communication campaigns';
COMMENT ON TABLE kiosk_registrations IS 'Log of customer self-registrations';

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

-- No default data for customer-specific tables
