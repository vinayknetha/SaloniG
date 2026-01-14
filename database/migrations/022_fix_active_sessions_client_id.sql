-- Fix client_id column type in active_sessions table
-- Walk-in clients use timestamp-based IDs like "c1768358352558", not UUIDs

ALTER TABLE active_sessions ALTER COLUMN client_id TYPE VARCHAR(255);
