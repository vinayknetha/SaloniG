-- Migration: Add session_version to detect stale user sessions
-- Incremented on role change, store transfer, permission updates
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INT DEFAULT 0;
