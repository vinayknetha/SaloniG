-- ============================================================================
-- FIX USER BUSINESS IDS
-- Migration: 035_fix_user_business_ids.sql
-- Description: Populates missing business_id in users table from staff records
-- ============================================================================

-- Update users who are missing business_id but have a staff record with business_id
UPDATE users u
SET business_id = s.business_id
FROM staff s
WHERE u.user_id = s.user_id
AND u.business_id IS NULL
AND s.business_id IS NOT NULL;
