/**
 * Manually run the cross-midnight self-healing block to create columns.
 * This simulates what the server does on startup.
 */
const { Pool } = require('pg');
const fs = require('fs');
require('dotenv').config();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function runSelfHealing() {
  try {
    console.log('Running cross-midnight self-healing...');

    const cmCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'service_history' AND column_name = 'business_date') as exists
    `);

    if (!cmCheck.rows[0].exists) {
      console.log('⚠ Missing cross-midnight columns. Adding...');
      await pool.query(`ALTER TABLE stores ADD COLUMN IF NOT EXISTS close_day_offset INTEGER DEFAULT 0`);
      console.log('  ✓ stores.close_day_offset');
      await pool.query(`ALTER TABLE service_history ADD COLUMN IF NOT EXISTS business_date DATE`);
      console.log('  ✓ service_history.business_date');
      await pool.query(`ALTER TABLE employee_clock_records ADD COLUMN IF NOT EXISTS session_operation_date DATE`);
      console.log('  ✓ employee_clock_records.session_operation_date');
      await pool.query(`ALTER TABLE store_daily_operations ADD COLUMN IF NOT EXISTS scheduled_close_at TIMESTAMPTZ`);
      console.log('  ✓ store_daily_operations.scheduled_close_at');
      await pool.query(`ALTER TABLE store_daily_operations ADD COLUMN IF NOT EXISTS closes_next_day BOOLEAN DEFAULT FALSE`);
      console.log('  ✓ store_daily_operations.closes_next_day');
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_service_history_business_date ON service_history(business_date)`);
      console.log('  ✓ idx_service_history_business_date');
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_clock_records_session_op_date ON employee_clock_records(session_operation_date)`);
      console.log('  ✓ idx_clock_records_session_op_date');
      console.log('✓ All columns added');

      // Backfill
      console.log('Backfilling business_date...');
      const r1 = await pool.query(`UPDATE service_history SET business_date = DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') WHERE business_date IS NULL AND end_time IS NOT NULL`);
      console.log(`  ✓ Backfilled ${r1.rowCount} service_history records`);

      console.log('Backfilling session_operation_date...');
      const r2 = await pool.query(`UPDATE employee_clock_records SET session_operation_date = clock_date WHERE session_operation_date IS NULL AND clock_date IS NOT NULL`);
      console.log(`  ✓ Backfilled ${r2.rowCount} clock records`);
    } else {
      console.log('✓ Columns already exist');
    }

    // Run migration 082 functions
    console.log('\nRunning migration 082 DB functions...');
    const migFile = fs.readFileSync('database/migrations/082_cross_midnight_functions.sql', 'utf-8');

    // Split by CREATE OR REPLACE FUNCTION and execute each
    const functionBlocks = migFile.split(/(?=CREATE OR REPLACE FUNCTION)/);
    for (const block of functionBlocks) {
      const trimmed = block.trim();
      if (trimmed.startsWith('CREATE OR REPLACE FUNCTION')) {
        const funcName = trimmed.match(/FUNCTION\s+(\w+)/)?.[1] || 'unknown';
        try {
          await pool.query(trimmed);
          console.log(`  ✓ ${funcName}`);
        } catch (err) {
          console.log(`  ❌ ${funcName}: ${err.message}`);
        }
      }
    }

    console.log('\n✅ Self-healing complete!');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

runSelfHealing();
