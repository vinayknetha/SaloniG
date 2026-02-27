-- Migration: 059_onboarding.sql
-- Add onboarding columns to business_entities

ALTER TABLE business_entities
  ADD COLUMN IF NOT EXISTS business_scale VARCHAR(20) DEFAULT 'solo',
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT TRUE;

-- Existing businesses are already onboarded
UPDATE business_entities SET onboarding_completed = TRUE WHERE onboarding_completed IS NULL;
