-- Migration 084: Unified Plan Features with assignments
-- Replaces per-plan JSONB features with a master list + checkbox assignments

-- Master list of plan feature items
CREATE TABLE IF NOT EXISTS website_plan_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label VARCHAR(200) NOT NULL,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_website_plan_features_order ON website_plan_features (is_active, sort_order);

-- Assignment table: which features belong to which plans
CREATE TABLE IF NOT EXISTS website_plan_feature_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_id UUID NOT NULL REFERENCES website_plan_features(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES website_pricing_plans(id) ON DELETE CASCADE,
  UNIQUE(feature_id, plan_id)
);

CREATE INDEX IF NOT EXISTS idx_wpfa_feature ON website_plan_feature_assignments (feature_id);
CREATE INDEX IF NOT EXISTS idx_wpfa_plan ON website_plan_feature_assignments (plan_id);

-- Seed: Extract unique features from existing plans and create assignments
DO $$
DECLARE
  plan_rec RECORD;
  feat_text TEXT;
  feat_id UUID;
  sort_idx INTEGER := 0;
BEGIN
  -- Collect all unique feature strings across all plans
  FOR feat_text IN
    SELECT DISTINCT f.value
    FROM website_pricing_plans p,
         jsonb_array_elements_text(p.features) AS f(value)
    ORDER BY f.value
  LOOP
    sort_idx := sort_idx + 1;
    INSERT INTO website_plan_features (label, sort_order)
    VALUES (feat_text, sort_idx)
    RETURNING id INTO feat_id;

    -- Create assignments for each plan that has this feature
    FOR plan_rec IN
      SELECT p.id
      FROM website_pricing_plans p
      WHERE p.features @> jsonb_build_array(feat_text)
    LOOP
      INSERT INTO website_plan_feature_assignments (feature_id, plan_id)
      VALUES (feat_id, plan_rec.id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END LOOP;
END $$;
