-- Migration: 011_advanced_analytics.sql
-- Description: Advanced analytics with pre-aggregated stats, retention tracking, and forecasting support
-- Created: 2026-01-11

-- Daily Store Statistics (pre-aggregated for performance)
CREATE TABLE IF NOT EXISTS daily_store_stats (
    stat_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    stat_date DATE NOT NULL,

    -- Revenue Metrics
    total_revenue DECIMAL(12,2) DEFAULT 0,
    total_tips DECIMAL(10,2) DEFAULT 0,
    cash_revenue DECIMAL(12,2) DEFAULT 0,
    online_revenue DECIMAL(12,2) DEFAULT 0,

    -- Session Metrics
    total_sessions INTEGER DEFAULT 0,
    walk_in_sessions INTEGER DEFAULT 0,
    appointment_sessions INTEGER DEFAULT 0,
    online_booking_sessions INTEGER DEFAULT 0,

    -- Client Metrics
    unique_clients INTEGER DEFAULT 0,
    new_clients INTEGER DEFAULT 0,
    returning_clients INTEGER DEFAULT 0,

    -- Service Metrics
    total_services_rendered INTEGER DEFAULT 0,
    avg_session_duration_minutes DECIMAL(8,2) DEFAULT 0,
    avg_ticket_value DECIMAL(10,2) DEFAULT 0,

    -- Staff Metrics
    active_staff_count INTEGER DEFAULT 0,
    total_staff_hours DECIMAL(8,2) DEFAULT 0,

    -- Time-based Metrics (for peak hours analysis)
    sessions_by_hour JSONB DEFAULT '{}', -- {"9": 5, "10": 8, "11": 12, ...}
    revenue_by_hour JSONB DEFAULT '{}',

    -- Comparison helpers
    previous_day_revenue DECIMAL(12,2),
    previous_week_revenue DECIMAL(12,2),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_daily_store_stats_store_date UNIQUE (store_id, stat_date)
);

-- Daily Staff Statistics (individual performance tracking)
CREATE TABLE IF NOT EXISTS daily_staff_stats (
    stat_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID REFERENCES stores(store_id),
    stat_date DATE NOT NULL,

    -- Revenue Metrics
    total_revenue DECIMAL(12,2) DEFAULT 0,
    total_tips DECIMAL(10,2) DEFAULT 0,
    commission_earned DECIMAL(10,2) DEFAULT 0,

    -- Session Metrics
    total_sessions INTEGER DEFAULT 0,
    avg_session_duration_minutes DECIMAL(8,2) DEFAULT 0,
    avg_ticket_value DECIMAL(10,2) DEFAULT 0,

    -- Service Breakdown
    services_rendered INTEGER DEFAULT 0,
    services_by_type JSONB DEFAULT '{}', -- {"Haircut": 5, "Color": 2, ...}

    -- Client Metrics
    unique_clients INTEGER DEFAULT 0,
    new_clients INTEGER DEFAULT 0,
    returning_clients INTEGER DEFAULT 0,
    repeat_client_rate DECIMAL(5,2) DEFAULT 0,

    -- Time Metrics
    clock_in_time TIME,
    clock_out_time TIME,
    total_work_hours DECIMAL(6,2) DEFAULT 0,
    total_break_minutes INTEGER DEFAULT 0,
    productive_hours DECIMAL(6,2) DEFAULT 0,

    -- Efficiency Metrics
    utilization_rate DECIMAL(5,2) DEFAULT 0, -- % of productive time in sessions
    revenue_per_hour DECIMAL(10,2) DEFAULT 0,

    -- Rating (if feedback collected)
    avg_rating DECIMAL(3,2),
    rating_count INTEGER DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_staff_store_date UNIQUE (staff_id, store_id, stat_date)
);

-- Service Analytics (popularity and trends)
CREATE TABLE IF NOT EXISTS service_analytics (
    analytics_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES stores(store_id),
    service_name VARCHAR(100) NOT NULL,
    period_type VARCHAR(20) NOT NULL, -- 'daily', 'weekly', 'monthly'
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,

    -- Volume Metrics
    times_rendered INTEGER DEFAULT 0,
    unique_clients INTEGER DEFAULT 0,

    -- Revenue Metrics
    total_revenue DECIMAL(12,2) DEFAULT 0,
    avg_price DECIMAL(10,2) DEFAULT 0,

    -- Trend Direction
    trend_direction VARCHAR(10), -- 'up', 'down', 'stable'
    trend_percentage DECIMAL(6,2), -- +15.5%, -10.2%

    -- Comparison
    previous_period_count INTEGER,
    previous_period_revenue DECIMAL(12,2),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_service_period UNIQUE (store_id, service_name, period_type, period_start)
);

-- Client Retention Tracking
CREATE TABLE IF NOT EXISTS client_retention_stats (
    retention_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES stores(store_id),
    period_type VARCHAR(20) NOT NULL, -- 'monthly', 'quarterly'
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,

    -- Cohort Metrics
    total_clients_start INTEGER DEFAULT 0, -- Clients at period start
    new_clients INTEGER DEFAULT 0,
    returning_clients INTEGER DEFAULT 0,
    churned_clients INTEGER DEFAULT 0, -- Didn't return within expected timeframe
    reactivated_clients INTEGER DEFAULT 0, -- Came back after being churned

    -- Rates
    retention_rate DECIMAL(5,2) DEFAULT 0,
    churn_rate DECIMAL(5,2) DEFAULT 0,
    new_client_rate DECIMAL(5,2) DEFAULT 0,

    -- Value Metrics
    avg_client_value DECIMAL(10,2) DEFAULT 0,
    total_cohort_revenue DECIMAL(12,2) DEFAULT 0,

    -- Visit Frequency
    avg_visits_per_client DECIMAL(6,2) DEFAULT 0,
    avg_days_between_visits DECIMAL(6,2) DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_retention_period UNIQUE (store_id, period_type, period_start)
);

-- Revenue Forecast Data (for ML/projection)
CREATE TABLE IF NOT EXISTS revenue_forecasts (
    forecast_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES stores(store_id),
    forecast_date DATE NOT NULL,
    forecast_type VARCHAR(20) NOT NULL, -- 'daily', 'weekly', 'monthly'

    -- Predictions
    predicted_revenue DECIMAL(12,2),
    predicted_sessions INTEGER,
    confidence_level DECIMAL(5,2), -- 0.0 to 1.0

    -- Actuals (filled after the date passes)
    actual_revenue DECIMAL(12,2),
    actual_sessions INTEGER,

    -- Accuracy (calculated after actuals available)
    prediction_error_percent DECIMAL(6,2),

    -- Model metadata
    model_version VARCHAR(50),
    factors_used JSONB, -- {"weekday": 0.3, "holiday": -0.1, "trend": 0.05}

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_forecast UNIQUE (store_id, forecast_date, forecast_type)
);

-- KPI Snapshots (for quick dashboard loading)
CREATE TABLE IF NOT EXISTS kpi_snapshots (
    snapshot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES stores(store_id),
    snapshot_date DATE NOT NULL,

    -- Daily KPIs
    daily_revenue DECIMAL(12,2) DEFAULT 0,
    daily_sessions INTEGER DEFAULT 0,
    daily_avg_ticket DECIMAL(10,2) DEFAULT 0,

    -- Week-to-Date
    wtd_revenue DECIMAL(12,2) DEFAULT 0,
    wtd_sessions INTEGER DEFAULT 0,
    wtd_vs_last_week_percent DECIMAL(6,2),

    -- Month-to-Date
    mtd_revenue DECIMAL(12,2) DEFAULT 0,
    mtd_sessions INTEGER DEFAULT 0,
    mtd_vs_last_month_percent DECIMAL(6,2),

    -- Year-to-Date
    ytd_revenue DECIMAL(14,2) DEFAULT 0,
    ytd_sessions INTEGER DEFAULT 0,
    ytd_vs_last_year_percent DECIMAL(6,2),

    -- Client Metrics
    active_clients_30d INTEGER DEFAULT 0,
    new_clients_30d INTEGER DEFAULT 0,
    retention_rate_30d DECIMAL(5,2),

    -- Staff Metrics
    top_performer_id UUID REFERENCES staff(staff_id),
    top_performer_revenue DECIMAL(12,2),
    avg_staff_revenue DECIMAL(10,2),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_snapshot UNIQUE (store_id, snapshot_date)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_daily_store_stats_date ON daily_store_stats(stat_date);
CREATE INDEX IF NOT EXISTS idx_daily_store_stats_store ON daily_store_stats(store_id);
CREATE INDEX IF NOT EXISTS idx_daily_store_stats_store_date ON daily_store_stats(store_id, stat_date DESC);

CREATE INDEX IF NOT EXISTS idx_daily_staff_stats_date ON daily_staff_stats(stat_date);
CREATE INDEX IF NOT EXISTS idx_daily_staff_stats_staff ON daily_staff_stats(staff_id);
CREATE INDEX IF NOT EXISTS idx_daily_staff_stats_staff_date ON daily_staff_stats(staff_id, stat_date DESC);

CREATE INDEX IF NOT EXISTS idx_service_analytics_store ON service_analytics(store_id);
CREATE INDEX IF NOT EXISTS idx_service_analytics_period ON service_analytics(period_type, period_start);

CREATE INDEX IF NOT EXISTS idx_client_retention_store ON client_retention_stats(store_id);
CREATE INDEX IF NOT EXISTS idx_client_retention_period ON client_retention_stats(period_type, period_start);

CREATE INDEX IF NOT EXISTS idx_revenue_forecasts_store ON revenue_forecasts(store_id);
CREATE INDEX IF NOT EXISTS idx_revenue_forecasts_date ON revenue_forecasts(forecast_date);

CREATE INDEX IF NOT EXISTS idx_kpi_snapshots_store ON kpi_snapshots(store_id);
CREATE INDEX IF NOT EXISTS idx_kpi_snapshots_date ON kpi_snapshots(snapshot_date DESC);

-- Function to update daily store stats
CREATE OR REPLACE FUNCTION update_daily_store_stats(p_store_id UUID, p_date DATE)
RETURNS VOID AS $$
DECLARE
    v_stats RECORD;
BEGIN
    -- Calculate stats from service_history for the given date
    SELECT
        COUNT(DISTINCT session_id) as total_sessions,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(tip_amount), 0) as total_tips,
        COUNT(DISTINCT client_phone) as unique_clients,
        COALESCE(AVG(total_amount), 0) as avg_ticket,
        COUNT(DISTINCT CASE WHEN session_type = 'WALK_IN' THEN session_id END) as walk_in_sessions,
        COUNT(DISTINCT CASE WHEN session_type = 'ONLINE_BOOKING' THEN session_id END) as online_sessions,
        COUNT(DISTINCT employee_id) as active_staff
    INTO v_stats
    FROM service_history
    WHERE store_id = p_store_id
      AND DATE(completed_at) = p_date;

    -- Upsert into daily_store_stats
    INSERT INTO daily_store_stats (
        store_id, stat_date, total_revenue, total_tips, total_sessions,
        walk_in_sessions, online_booking_sessions, unique_clients,
        avg_ticket_value, active_staff_count
    ) VALUES (
        p_store_id, p_date, v_stats.total_revenue, v_stats.total_tips,
        v_stats.total_sessions, v_stats.walk_in_sessions, v_stats.online_sessions,
        v_stats.unique_clients, v_stats.avg_ticket, v_stats.active_staff
    )
    ON CONFLICT (store_id, stat_date) DO UPDATE SET
        total_revenue = EXCLUDED.total_revenue,
        total_tips = EXCLUDED.total_tips,
        total_sessions = EXCLUDED.total_sessions,
        walk_in_sessions = EXCLUDED.walk_in_sessions,
        online_booking_sessions = EXCLUDED.online_booking_sessions,
        unique_clients = EXCLUDED.unique_clients,
        avg_ticket_value = EXCLUDED.avg_ticket_value,
        active_staff_count = EXCLUDED.active_staff_count,
        updated_at = CURRENT_TIMESTAMP;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate retention rate
CREATE OR REPLACE FUNCTION calculate_retention_rate(
    p_store_id UUID,
    p_period_start DATE,
    p_period_end DATE,
    p_lookback_days INTEGER DEFAULT 60
)
RETURNS TABLE (
    total_clients INTEGER,
    returning_clients INTEGER,
    new_clients INTEGER,
    retention_rate DECIMAL(5,2)
) AS $$
DECLARE
    v_prev_start DATE;
    v_prev_end DATE;
BEGIN
    v_prev_start := p_period_start - (p_lookback_days || ' days')::INTERVAL;
    v_prev_end := p_period_start - INTERVAL '1 day';

    RETURN QUERY
    WITH previous_clients AS (
        SELECT DISTINCT client_phone
        FROM service_history
        WHERE store_id = p_store_id
          AND DATE(completed_at) BETWEEN v_prev_start AND v_prev_end
    ),
    current_clients AS (
        SELECT DISTINCT client_phone,
               MIN(DATE(completed_at)) as first_visit_in_period
        FROM service_history
        WHERE store_id = p_store_id
          AND DATE(completed_at) BETWEEN p_period_start AND p_period_end
        GROUP BY client_phone
    )
    SELECT
        (SELECT COUNT(*)::INTEGER FROM current_clients),
        (SELECT COUNT(*)::INTEGER FROM current_clients cc
         WHERE cc.client_phone IN (SELECT client_phone FROM previous_clients)),
        (SELECT COUNT(*)::INTEGER FROM current_clients cc
         WHERE cc.client_phone NOT IN (SELECT client_phone FROM previous_clients)),
        CASE
            WHEN (SELECT COUNT(*) FROM previous_clients) = 0 THEN 0
            ELSE ROUND(
                (SELECT COUNT(*)::DECIMAL FROM current_clients cc
                 WHERE cc.client_phone IN (SELECT client_phone FROM previous_clients))
                / (SELECT COUNT(*)::DECIMAL FROM previous_clients) * 100, 2
            )
        END;
END;
$$ LANGUAGE plpgsql;
