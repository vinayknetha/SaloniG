import { Pool } from 'pg';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function loadEnv() {
  if (process.env.DATABASE_URL) return;
  const envPath = join(__dirname, '..', '.env');
  if (existsSync(envPath)) {
    const envContent = readFileSync(envPath, 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...valueParts] = trimmed.split('=');
        if (key && valueParts.length > 0 && !process.env[key.trim()]) {
          process.env[key.trim()] = valueParts.join('=').trim();
        }
      }
    }
  }
}

loadEnv();

const BUSINESS_ID = '8e6da223-b5bb-42ae-b3d5-2c21c0993fb6';

const operatingHours = {
  monday: { isOpen: true, openTime: '09:00', closeTime: '20:00' },
  tuesday: { isOpen: true, openTime: '09:00', closeTime: '20:00' },
  wednesday: { isOpen: true, openTime: '09:00', closeTime: '20:00' },
  thursday: { isOpen: true, openTime: '09:00', closeTime: '20:00' },
  friday: { isOpen: true, openTime: '09:00', closeTime: '20:00' },
  saturday: { isOpen: true, openTime: '09:00', closeTime: '20:00' },
  sunday: { isOpen: true, openTime: '09:00', closeTime: '20:00' }
};

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    console.log('Setting operating hours and opening all LIKE ME stores...\n');

    const result = await pool.query(
      `UPDATE stores
       SET operating_hours = $1,
           operational_status = 'open',
           last_opened_at = CURRENT_TIMESTAMP
       WHERE business_id = $2
       RETURNING store_name, legacy_id, operational_status`,
      [JSON.stringify(operatingHours), BUSINESS_ID]
    );

    console.log('Updated stores:');
    for (const row of result.rows) {
      console.log(`  - ${row.store_name} (${row.legacy_id}) -> ${row.operational_status}`);
    }

    // Verify
    console.log('\nVerification:');
    const verify = await pool.query(
      `SELECT store_name, legacy_id, operational_status,
              operating_hours->>'monday' as monday_hours
       FROM stores WHERE business_id = $1`,
      [BUSINESS_ID]
    );

    for (const row of verify.rows) {
      const monday = JSON.parse(row.monday_hours);
      console.log(`  - ${row.store_name}: ${row.operational_status} | Hours: ${monday.openTime} - ${monday.closeTime}`);
    }

    console.log('\nDone!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
