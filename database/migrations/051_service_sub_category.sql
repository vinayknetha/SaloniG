-- Migration: Add sub_category column to services table
-- This allows services to have a sub-category for finer classification
-- e.g. Category: "Hair" → Sub Category: "Cutting", "Coloring", "Treatment"

ALTER TABLE services ADD COLUMN IF NOT EXISTS sub_category VARCHAR(100);
