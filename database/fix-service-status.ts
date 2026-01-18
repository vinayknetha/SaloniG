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
    // Update all LIKE ME services to active status
    const result = await pool.query(
      `UPDATE services SET status = 'active' WHERE business_id = $1 AND status != 'active' RETURNING service_name`,
      [BUSINESS_ID]
    );

    console.log(`Updated ${result.rowCount} services to active status:`);
    result.rows.forEach(s => console.log(`  - ${s.service_name}`));

    // Verify
    const verify = await pool.query(
      `SELECT status, COUNT(*) as count FROM services WHERE business_id = $1 GROUP BY status`,
      [BUSINESS_ID]
    );
    console.log('\nService status counts:');
    verify.rows.forEach(r => console.log(`  ${r.status}: ${r.count}`));

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
