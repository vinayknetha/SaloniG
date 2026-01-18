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

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    // Check existing services
    const services = await pool.query(
      `SELECT service_id, service_code, service_name, base_price, duration_minutes
       FROM services WHERE business_id = $1 ORDER BY service_name`,
      [BUSINESS_ID]
    );
    console.log('Existing services for LIKE ME:', services.rows.length);
    services.rows.forEach(s => console.log(`  - ${s.service_name} | Rs. ${s.base_price} | ${s.duration_minutes} min`));

    // Check active stores
    const stores = await pool.query(
      `SELECT store_id, store_name, legacy_id FROM stores
       WHERE business_id = $1 AND is_active = true ORDER BY store_name`,
      [BUSINESS_ID]
    );
    console.log('\nActive stores:', stores.rows.length);
    stores.rows.forEach(s => console.log(`  - ${s.store_name} (${s.legacy_id})`));

    // Check store_services assignments
    const assignments = await pool.query(
      `SELECT ss.store_service_id, st.store_name, sv.service_name
       FROM store_services ss
       JOIN stores st ON ss.store_id = st.store_id
       JOIN services sv ON ss.service_id = sv.service_id
       WHERE st.business_id = $1`,
      [BUSINESS_ID]
    );
    console.log('\nExisting store-service assignments:', assignments.rows.length);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
