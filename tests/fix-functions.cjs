const { Pool } = require('pg');
const fs = require('fs');
require('dotenv').config();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fix() {
  try {
    // Drop and recreate functions that have return type changes
    console.log('Dropping functions with changed return types...');

    await pool.query(`DROP FUNCTION IF EXISTS get_staff_daily_summary(UUID, UUID, DATE, TEXT)`);
    console.log('  ✓ Dropped get_staff_daily_summary');

    await pool.query(`DROP FUNCTION IF EXISTS get_payment_report(UUID, DATE, DATE, UUID, TEXT)`);
    console.log('  ✓ Dropped get_payment_report');

    await pool.query(`DROP FUNCTION IF EXISTS get_staff_performance_report(UUID, UUID, DATE, DATE, UUID, TEXT)`);
    console.log('  ✓ Dropped get_staff_performance_report');

    console.log('\nRecreating functions from migration 082...');
    const migFile = fs.readFileSync('database/migrations/082_cross_midnight_functions.sql', 'utf-8');
    const functionBlocks = migFile.split(/(?=CREATE OR REPLACE FUNCTION)/);
    for (const block of functionBlocks) {
      const trimmed = block.trim();
      if (trimmed.startsWith('CREATE OR REPLACE FUNCTION')) {
        const funcName = trimmed.match(/FUNCTION\s+(\w+)/)?.[1] || 'unknown';
        try {
          await pool.query(trimmed);
          console.log(`  ✓ ${funcName}`);
        } catch (err) {
          console.log(`  ❌ ${funcName}: ${err.message.split('\n')[0]}`);
        }
      }
    }
    console.log('\n✅ Done!');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}
fix();
