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
    // Check store_services assignments
    const r = await pool.query(`
      SELECT st.store_name, COUNT(ss.service_id) as assigned,
             COUNT(CASE WHEN ss.is_available THEN 1 END) as enabled
      FROM stores st
      LEFT JOIN store_services ss ON st.store_id = ss.store_id
      WHERE st.business_id = $1
      GROUP BY st.store_id, st.store_name
    `, [BUSINESS_ID]);

    console.log('Store service assignments:');
    r.rows.forEach(row => console.log(`  ${row.store_name}: ${row.assigned} assigned, ${row.enabled} enabled`));

    // Check a specific store's services
    const storeId = 'a4bc631a-7b36-4547-bda9-66642c05c065'; // Company mukku
    const services = await pool.query(`
      SELECT s.service_name, ss.is_available
      FROM store_services ss
      JOIN services s ON ss.service_id = s.service_id
      WHERE ss.store_id = $1
      LIMIT 10
    `, [storeId]);

    console.log('\nSample services for Company mukku:');
    services.rows.forEach(s => console.log(`  ${s.service_name}: ${s.is_available ? 'enabled' : 'disabled'}`));

    // Check LIKE ME services status and category
    const likeMeServices = await pool.query(`
      SELECT s.service_code, s.service_name, s.status, s.category_id, sc.category_name
      FROM services s
      LEFT JOIN service_categories sc ON s.category_id = sc.category_id
      WHERE s.business_id = $1
      LIMIT 10
    `, [BUSINESS_ID]);

    console.log('\nLIKE ME services (status & category):');
    likeMeServices.rows.forEach(s =>
      console.log(`  ${s.service_code} - ${s.service_name} | status: ${s.status} | category: ${s.category_name || 'NONE'}`)
    );

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
