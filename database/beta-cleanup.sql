-- ============================================================================
-- BETA CLEANUP SCRIPT — SaloniG (SalonMate)
-- ============================================================================
-- Purpose:  Wipe ALL transactional / test data for beta handover.
--           Keeps: business_entities, users, stores, staff, services,
--                  categories, roles, config, knowledge base, schema_migrations
--           Deletes: sessions, appointments, payments, clock records, 
--                    client data, daily operations, analytics, logs, etc.
--
-- Usage:    psql $DATABASE_URL -f database/beta-cleanup.sql
--   or:     node -e "require('fs').readFileSync('database/beta-cleanup.sql','utf8')" | psql
--
-- IMPORTANT: This script uses TRUNCATE ... CASCADE where FK chains exist.
--            Run against the CORRECT database. There is NO undo.
--
-- Date:     2026-02-18
-- ============================================================================

BEGIN;

-- ── Safety banner ──
DO $$ BEGIN RAISE NOTICE '========================================'; END $$;
DO $$ BEGIN RAISE NOTICE 'SaloniG Beta Cleanup — Starting...'; END $$;
DO $$ BEGIN RAISE NOTICE 'This will DELETE all transactional data.'; END $$;
DO $$ BEGIN RAISE NOTICE '========================================'; END $$;

-- ============================================================================
-- 1. SESSIONS / SERVICE HISTORY / APPOINTMENTS
-- ============================================================================
TRUNCATE TABLE service_history CASCADE;
TRUNCATE TABLE active_sessions CASCADE;
TRUNCATE TABLE appointments CASCADE;
TRUNCATE TABLE recurring_series CASCADE;
TRUNCATE TABLE recurring_exceptions CASCADE;
TRUNCATE TABLE receipts CASCADE;

-- Legacy recurring rules (may not exist in all environments)
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE recurring_appointment_rules CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 2. PAYMENTS / CASH / FINANCIAL
-- ============================================================================
TRUNCATE TABLE payments CASCADE;
TRUNCATE TABLE galla_daily_records CASCADE;
TRUNCATE TABLE galla_entries CASCADE;
TRUNCATE TABLE cash_requests CASCADE;
TRUNCATE TABLE cash_ops CASCADE;
TRUNCATE TABLE employee_advances CASCADE;
TRUNCATE TABLE employee_balances CASCADE;
TRUNCATE TABLE commission_entries CASCADE;
TRUNCATE TABLE commission_payouts CASCADE;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE cash_variance_log CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE bill_audit_log CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE bill_unlock_requests CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 3. STORE OPERATIONS (opening/closing)
-- ============================================================================
TRUNCATE TABLE store_daily_operations CASCADE;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE store_closing_reminder_logs CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 4. CLOCK / ATTENDANCE / LOCATION TRACKING
-- ============================================================================
TRUNCATE TABLE employee_clock_records CASCADE;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE employee_location_tracking CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE employee_location_logs CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE employee_tracking_sessions CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE geofence_violations CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE tracking_anomalies CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE employee_store_switches CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 5. SCHEDULING / LEAVE (transactional instances, not templates)
-- ============================================================================
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE staff_shifts CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE shift_swap_requests CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE leave_requests CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE leave_balances CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 6. ANALYTICS / STATS (pre-aggregated, will rebuild from fresh data)
-- ============================================================================
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE booking_analytics_daily CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE daily_store_stats CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE daily_staff_stats CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE service_analytics CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE client_retention_stats CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE revenue_forecasts CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE kpi_snapshots CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 7. CLIENT DATA (profiles, visits, notes, photos, tags)
-- ============================================================================
-- Child tables first
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE client_tag_assignments CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE client_visit_history CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE client_notes CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE service_photos CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- Now the parent: delete all client profiles
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE client_profiles CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 8. PRODUCT INVENTORY TRANSACTIONS (keep product catalog, wipe movements)
-- ============================================================================
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE product_sale_items CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE product_sales CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE purchase_order_items CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE purchase_orders CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE stock_transfer_items CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE stock_transfers CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE stock_movements CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE product_inventory CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE low_stock_alerts CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 9. LOYALTY / MARKETING / KIOSK
-- ============================================================================
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE loyalty_transactions CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE marketing_recipients CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE marketing_campaigns CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE birthday_wishes_log CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE kiosk_registrations CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 10. SUPPORT TICKETS
-- ============================================================================
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE support_ticket_attachments CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE support_ticket_activity CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE support_ticket_replies CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE support_tickets CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 11. NOTIFICATIONS & AUDIT LOGS
-- ============================================================================
TRUNCATE TABLE notification_logs CASCADE;
TRUNCATE TABLE scheduled_notifications CASCADE;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE audit_logs CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE auth_events CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 12. AUTH TRANSACTIONAL (reset tokens, attempts, impersonation)
-- ============================================================================
DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE password_reset_tokens CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE passcode_attempts CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE impersonation_sessions CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'TRUNCATE TABLE staff_invitations CASCADE';
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- ============================================================================
-- 13. RESET STORE STATUS (mark all stores as closed for fresh start)
-- ============================================================================
UPDATE stores SET status = 'closed' WHERE status = 'open';

-- ============================================================================
-- SUMMARY
-- ============================================================================
DO $$ BEGIN RAISE NOTICE ''; END $$;
DO $$ BEGIN RAISE NOTICE '✅ Beta cleanup complete!'; END $$;
DO $$ BEGIN RAISE NOTICE ''; END $$;
DO $$ BEGIN RAISE NOTICE 'KEPT: business_entities, users, stores, staff, services,'; END $$;
DO $$ BEGIN RAISE NOTICE '      service_categories, store_services, staff_services,'; END $$;
DO $$ BEGIN RAISE NOTICE '      staff_store_assignments, roles, user_roles,'; END $$;
DO $$ BEGIN RAISE NOTICE '      galla_registers, commission_rules, products,'; END $$;
DO $$ BEGIN RAISE NOTICE '      shift_templates, notification_templates/prefs,'; END $$;
DO $$ BEGIN RAISE NOTICE '      location_tracking_config, store_closing_settings,'; END $$;
DO $$ BEGIN RAISE NOTICE '      pricing_config, loyalty_settings, kb_*, client_tags,'; END $$;
DO $$ BEGIN RAISE NOTICE '      user_passcodes, trusted_devices, schema_migrations'; END $$;
DO $$ BEGIN RAISE NOTICE ''; END $$;
DO $$ BEGIN RAISE NOTICE 'DELETED: All sessions, appointments, payments, cash records,'; END $$;
DO $$ BEGIN RAISE NOTICE '         clock records, location logs, client profiles/data,'; END $$;
DO $$ BEGIN RAISE NOTICE '         analytics, audit logs, tickets, inventory txns,'; END $$;
DO $$ BEGIN RAISE NOTICE '         loyalty txns, marketing campaigns, notifications.'; END $$;
DO $$ BEGIN RAISE NOTICE ''; END $$;
DO $$ BEGIN RAISE NOTICE 'All stores set to CLOSED for fresh opening.'; END $$;

COMMIT;
