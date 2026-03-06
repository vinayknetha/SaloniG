-- Migration: 072_store_insights.sql
-- Description: Store Insights & Recommendations tables
-- Date: 2026-03-06

-- ============================================================================
-- RECOMMENDATION BATCHES
-- ============================================================================
CREATE TABLE IF NOT EXISTS recommendation_batches (
    batch_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    analysis_period_start DATE NOT NULL,
    analysis_period_end DATE NOT NULL,
    total_recommendations INTEGER DEFAULT 0,
    approved_count INTEGER DEFAULT 0,
    applied_count INTEGER DEFAULT 0,
    rejected_count INTEGER DEFAULT 0,
    generated_by UUID,
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recommendation_batches_business ON recommendation_batches(business_id);
CREATE INDEX IF NOT EXISTS idx_recommendation_batches_status ON recommendation_batches(status);

-- ============================================================================
-- STORE RECOMMENDATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS store_recommendations (
    recommendation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    store_id UUID REFERENCES stores(store_id),
    batch_id UUID NOT NULL REFERENCES recommendation_batches(batch_id) ON DELETE CASCADE,
    recommendation_type VARCHAR(30) NOT NULL,
    category VARCHAR(20) NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    impact_description TEXT,
    estimated_impact_percent DECIMAL(5, 2),
    estimated_impact_amount DECIMAL(12, 2),
    priority VARCHAR(10) DEFAULT 'medium',
    confidence_score DECIMAL(5, 2) DEFAULT 50,
    current_values JSONB DEFAULT '{}',
    suggested_values JSONB DEFAULT '{}',
    supporting_data JSONB DEFAULT '{}',
    status VARCHAR(20) DEFAULT 'pending',
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    applied_at TIMESTAMPTZ,
    applied_result JSONB,
    rejected_reason TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_recommendations_business ON store_recommendations(business_id);
CREATE INDEX IF NOT EXISTS idx_store_recommendations_store ON store_recommendations(store_id);
CREATE INDEX IF NOT EXISTS idx_store_recommendations_batch ON store_recommendations(batch_id);
CREATE INDEX IF NOT EXISTS idx_store_recommendations_status ON store_recommendations(status);
