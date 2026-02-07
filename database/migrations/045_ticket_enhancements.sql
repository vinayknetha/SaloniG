-- Migration 045: Ticket System Enhancements
-- Adds ticket_number, ticket_type, requester info, assignment, SLA tracking,
-- internal notes, attachments table, and activity log table

-- Add new columns to support_tickets
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS ticket_number SERIAL;
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS ticket_type VARCHAR(50) DEFAULT 'question';
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_name VARCHAR(200);
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_email VARCHAR(200);
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_phone VARCHAR(20);
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID;
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;

-- Add internal note flag to replies
ALTER TABLE support_ticket_replies ADD COLUMN IF NOT EXISTS is_internal_note BOOLEAN DEFAULT FALSE;

-- Attachments table
CREATE TABLE IF NOT EXISTS support_ticket_attachments (
    attachment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
    reply_id UUID REFERENCES support_ticket_replies(reply_id) ON DELETE SET NULL,
    file_name VARCHAR(500) NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(100),
    file_size INTEGER,
    uploaded_by_user_id UUID,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Activity log table
CREATE TABLE IF NOT EXISTS support_ticket_activity (
    activity_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
    actor_id UUID,
    actor_name VARCHAR(200),
    action VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_support_ticket_attachments_ticket_id ON support_ticket_attachments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_ticket_activity_ticket_id ON support_ticket_activity(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_ticket_type ON support_tickets(ticket_type);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to ON support_tickets(assigned_to_user_id);
