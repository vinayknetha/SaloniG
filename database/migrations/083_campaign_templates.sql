-- Migration 083: Campaign Templates & Festival Library
-- Pre-built templates for the Campaign Creator feature

-- Campaign Templates (global + per-business)
CREATE TABLE IF NOT EXISTS campaign_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    template_name VARCHAR(200) NOT NULL,
    campaign_type VARCHAR(50) NOT NULL,
    channel VARCHAR(50) DEFAULT 'sms',
    subject TEXT,
    message_content TEXT NOT NULL,
    cta_text VARCHAR(100),
    cta_link VARCHAR(500),
    image_url TEXT,
    is_system BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Festival Campaign Library
CREATE TABLE IF NOT EXISTS festival_library (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    festival_name VARCHAR(200) NOT NULL,
    month INTEGER,
    day INTEGER,
    region VARCHAR(50) DEFAULT 'india',
    default_message TEXT,
    default_discount INTEGER DEFAULT 20,
    default_services TEXT,
    image_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed: Pre-built Campaign Templates (8 types)
INSERT INTO campaign_templates (template_name, campaign_type, channel, message_content, cta_text, is_system, sort_order) VALUES
('Rewards Reminder', 'rewards_reminder', 'sms', 'Hi {Customer Name}, you have {Reward Points} reward points waiting for you at {Business Name}. Visit us before {Offer Expiry Date} to redeem your rewards. Book now or call us at {Phone Number}.', 'Book Now', true, 1),
('Festival Offer', 'festival_offer', 'sms', 'Celebrate {Festival Name} with {Business Name}! Enjoy {Discount Value}% off on {Eligible Services} until {Offer Expiry Date}. Book your appointment today and treat yourself.', 'Book Now', true, 2),
('Discount Campaign', 'discount_promotion', 'sms', 'Special offer from {Business Name}! Get {Discount Value}% off on {Service Name} valid until {Offer Expiry Date}. Limited slots available. Book now.', 'Claim Offer', true, 3),
('Service Due Reminder', 'service_due', 'sms', 'Hi {Customer Name}, it''s time for your next {Service Name} at {Business Name}. Book before {Offer Expiry Date} and enjoy {Offer Details}.', 'Book Now', true, 4),
('Inactive Client Re-engagement', 'inactive_reengagement', 'sms', 'We miss you at {Business Name}! Come back and enjoy {Offer Details}. Offer valid until {Offer Expiry Date}. We''d love to see you again.', 'Come Back', true, 5),
('Birthday Wishes', 'birthday_anniversary', 'sms', 'Happy Birthday, {Customer Name}! {Business Name} wishes you a wonderful day. Enjoy {Discount Value}% off on your birthday visit. Valid until {Offer Expiry Date}. Treat yourself!', 'Book Now', true, 6),
('New Service Launch', 'new_service', 'sms', 'Exciting news from {Business Name}! We''ve launched {Service Name} — {Offer Details}. Be among the first to try it. Book now and get {Discount Value}% introductory discount.', 'Try Now', true, 7),
('Referral Campaign', 'referral', 'sms', 'Love {Business Name}? Share the love! Refer a friend and both of you get {Discount Value}% off your next visit. Valid until {Offer Expiry Date}.', 'Refer Now', true, 8)
ON CONFLICT DO NOTHING;

-- Seed: WhatsApp versions of templates
INSERT INTO campaign_templates (template_name, campaign_type, channel, message_content, cta_text, is_system, sort_order) VALUES
('Rewards Reminder (WhatsApp)', 'rewards_reminder', 'whatsapp', 'Hi {Customer Name} 👋

You have *{Reward Points} reward points* waiting for you at *{Business Name}*!

🎁 Visit us before {Offer Expiry Date} to redeem your rewards and enjoy your next salon experience.

📞 Call us at {Phone Number} or book now.', 'Book Now', true, 9),
('Festival Offer (WhatsApp)', 'festival_offer', 'whatsapp', '🎉 *{Festival Name} Special at {Business Name}!*

Enjoy *{Discount Value}% off* on {Eligible Services} until {Offer Expiry Date}.

✨ Book your appointment today and treat yourself to a festive glow!

📍 {Location Address}', 'Book Now', true, 10),
('Inactive Re-engagement (WhatsApp)', 'inactive_reengagement', 'whatsapp', 'Hi {Customer Name} 👋

We miss you at *{Business Name}*! It''s been a while since your last visit.

🎁 Come back and enjoy *{Offer Details}*
📅 Offer valid until {Offer Expiry Date}

We''d love to see you again! ❤️', 'Book Now', true, 11)
ON CONFLICT DO NOTHING;

-- Seed: Email versions of templates
INSERT INTO campaign_templates (template_name, campaign_type, channel, subject, message_content, cta_text, is_system, sort_order) VALUES
('Rewards Reminder (Email)', 'rewards_reminder', 'email', 'You have {Reward Points} reward points waiting! - {Business Name}', '<h2>Hi {Customer Name},</h2><p>You have <strong>{Reward Points} reward points</strong> waiting for you at <strong>{Business Name}</strong>.</p><p>Visit us before {Offer Expiry Date} to redeem your rewards and enjoy your next salon experience.</p><p>Call us at {Phone Number} or click below to book.</p>', 'Book Now', true, 12),
('Festival Offer (Email)', 'festival_offer', 'email', '{Festival Name} Special Offer - {Business Name}', '<h2>Celebrate {Festival Name} with {Business Name}!</h2><p>Enjoy <strong>{Discount Value}% off</strong> on {Eligible Services} until {Offer Expiry Date}.</p><p>Book your appointment today and treat yourself to a festive experience.</p>', 'Book Now', true, 13),
('Inactive Re-engagement (Email)', 'inactive_reengagement', 'email', 'We miss you! - {Business Name}', '<h2>Hi {Customer Name},</h2><p>It''s been a while since your last visit to <strong>{Business Name}</strong>. We miss you!</p><p>Come back and enjoy <strong>{Offer Details}</strong>. Offer valid until {Offer Expiry Date}.</p><p>We''d love to see you again.</p>', 'Book Now', true, 14)
ON CONFLICT DO NOTHING;

-- Seed: Festival Library
INSERT INTO festival_library (festival_name, month, day, region, default_message, default_discount, default_services) VALUES
('New Year', 1, 1, 'global', 'Ring in the New Year with a fresh look at {Business Name}! Enjoy {Discount Value}% off on all services. Start the year looking your best.', 20, 'All Services'),
('Valentine''s Day', 2, 14, 'global', 'Treat yourself or your loved one this Valentine''s at {Business Name}. Enjoy {Discount Value}% off on couple packages and beauty services.', 15, 'Couple Packages, Facials, Hair'),
('Women''s Day', 3, 8, 'global', 'Celebrate Women''s Day with {Business Name}! {Discount Value}% off on all services for the queens who deserve it.', 25, 'All Services'),
('Eid', 4, 1, 'india', 'Eid Mubarak from {Business Name}! Celebrate with special festive looks. Enjoy {Discount Value}% off on selected services.', 20, 'Hair, Facial, Makeup'),
('Mother''s Day', 5, 11, 'global', 'Pamper your mom this Mother''s Day at {Business Name}! Gift her a relaxing spa day with {Discount Value}% off.', 20, 'Spa, Facial, Massage'),
('Onam', 8, 25, 'india', 'Happy Onam! Celebrate with a fresh look at {Business Name}. Special Onam offers — {Discount Value}% off on selected services.', 15, 'Hair, Threading, Facial'),
('Diwali', 10, 20, 'india', 'Glow this Diwali with {Business Name}! Book any facial or hair service and get {Discount Value}% off until {Offer Expiry Date}.', 25, 'Facial, Hair, Makeup, Waxing'),
('Christmas', 12, 25, 'global', 'Merry Christmas from {Business Name}! Unwrap our festive offers — {Discount Value}% off on all services. Spread the joy!', 20, 'All Services'),
('Pongal', 1, 14, 'india', 'Happy Pongal! Celebrate the harvest season with a fresh look at {Business Name}. Enjoy {Discount Value}% off.', 15, 'All Services')
ON CONFLICT DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_campaign_templates_type ON campaign_templates(campaign_type, is_active);
CREATE INDEX IF NOT EXISTS idx_campaign_templates_business ON campaign_templates(business_id) WHERE business_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_festival_library_month ON festival_library(month, is_active);
