-- In-app notification center
CREATE TABLE IF NOT EXISTS in_app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL,
  recipient_user_id UUID NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT,
  type VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50),
  entity_id VARCHAR(100),
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_inapp_notif_recipient ON in_app_notifications(recipient_user_id, is_read, created_at DESC);
CREATE INDEX idx_inapp_notif_business ON in_app_notifications(business_id, created_at DESC);
