/**
 * Store Reset Script
 * Resets all transactional data for a single store.
 *
 * Usage: node database/store-reset.js <store_name_or_id>
 * Example: node database/store-reset.js "LIKE ME QUEENS 1"
 */
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function tableExists(client, tableName) {
  const r = await client.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1",
    [tableName]
  );
  return r.rows.length > 0;
}

async function safeDel(client, storeId, table, col = 'store_id') {
  if (!(await tableExists(client, table))) {
    console.log(`  ${table}: (not found, skip)`);
    return 0;
  }
  const r = await client.query(`DELETE FROM ${table} WHERE ${col} = $1`, [storeId]);
  console.log(`  ${table}: ${r.rowCount} deleted`);
  return r.rowCount;
}

async function resetStore(storeIdentifier) {
  // Find the store
  const storeResult = await pool.query(
    "SELECT store_id, store_name, status FROM stores WHERE store_id::text = $1 OR store_name ILIKE $1",
    [storeIdentifier]
  );

  if (storeResult.rows.length === 0) {
    console.error(`Store not found: "${storeIdentifier}"`);
    process.exit(1);
  }

  const store = storeResult.rows[0];
  const SID = store.store_id;
  console.log(`\nResetting store: ${store.store_name} (${SID})`);
  console.log(`Current status: ${store.status}\n`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. TRACKING / LOCATION (deepest child tables)
    console.log('1. Tracking & Location...');
    await safeDel(client, SID, 'employee_location_logs');
    await safeDel(client, SID, 'geofence_violations');
    await safeDel(client, SID, 'tracking_anomalies');
    await safeDel(client, SID, 'employee_tracking_sessions');
    await safeDel(client, SID, 'employee_location_tracking');
    // employee_store_switches uses from_store_id/to_store_id
    if (await tableExists(client, 'employee_store_switches')) {
      const r = await client.query(
        'DELETE FROM employee_store_switches WHERE from_store_id = $1 OR to_store_id = $1', [SID]
      );
      console.log(`  employee_store_switches: ${r.rowCount} deleted`);
    }

    // 2. STORE OPERATIONS
    console.log('2. Store Operations...');
    await safeDel(client, SID, 'store_closing_reminder_logs');
    await safeDel(client, SID, 'store_daily_operations');

    // 3. CASH / FINANCIAL
    console.log('3. Cash & Financial...');
    await safeDel(client, SID, 'cash_variance_log');
    await safeDel(client, SID, 'bill_audit_log');
    await safeDel(client, SID, 'bill_unlock_requests');
    await safeDel(client, SID, 'cash_ops');
    await safeDel(client, SID, 'galla_entries');
    await safeDel(client, SID, 'galla_daily_records');
    await safeDel(client, SID, 'employee_advances');

    // 4. SESSIONS & HISTORY
    console.log('4. Sessions & History...');
    await safeDel(client, SID, 'active_sessions');
    await safeDel(client, SID, 'service_history');
    await safeDel(client, SID, 'receipts');
    await safeDel(client, SID, 'payments');

    // 5. APPOINTMENTS
    console.log('5. Appointments...');
    // Recurring exceptions (child of recurring_series)
    if (await tableExists(client, 'recurring_exceptions')) {
      const r = await client.query(
        'DELETE FROM recurring_exceptions WHERE series_id IN (SELECT series_id FROM recurring_series WHERE store_id = $1)', [SID]
      );
      console.log(`  recurring_exceptions: ${r.rowCount} deleted`);
    }
    await safeDel(client, SID, 'recurring_series');
    await safeDel(client, SID, 'appointments');

    // 6. CLOCK / ATTENDANCE
    console.log('6. Clock & Attendance...');
    await safeDel(client, SID, 'employee_clock_records');

    // 7. SCHEDULING
    console.log('7. Scheduling...');
    // shift_swap_requests references staff_shifts, delete first
    if (await tableExists(client, 'shift_swap_requests') && await tableExists(client, 'staff_shifts')) {
      const r = await client.query(
        'DELETE FROM shift_swap_requests WHERE original_shift_id IN (SELECT shift_id FROM staff_shifts WHERE store_id = $1)', [SID]
      );
      console.log(`  shift_swap_requests: ${r.rowCount} deleted`);
    }
    await safeDel(client, SID, 'staff_shifts');
    await safeDel(client, SID, 'leave_requests');

    // 8. COMMISSION
    console.log('8. Commission...');
    await safeDel(client, SID, 'commission_entries');
    await safeDel(client, SID, 'commission_payouts');

    // 9. SET STORE TO CLOSED
    console.log('\n9. Setting store to closed...');
    await client.query("UPDATE stores SET status = 'closed' WHERE store_id = $1", [SID]);
    console.log(`  Store status -> closed`);

    await client.query('COMMIT');
    console.log(`\n✅ "${store.store_name}" reset complete!`);
    console.log('   - Opening cash cleared');
    console.log('   - Employee login/clock data cleared');
    console.log('   - Service transactions cleared');
    console.log('   - Active sessions cleared');
    console.log('   - Store set to CLOSED for fresh opening');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('\n❌ ROLLBACK - Error:', e.message);
    process.exit(1);
  } finally {
    client.release();
  }
}

// Main
const storeArg = process.argv[2];
if (!storeArg) {
  console.error('Usage: node database/store-reset.js <store_name_or_id>');
  console.error('Example: node database/store-reset.js "LIKE ME QUEENS 1"');
  process.exit(1);
}

resetStore(storeArg).then(() => pool.end()).catch(e => {
  console.error(e);
  pool.end();
  process.exit(1);
});
