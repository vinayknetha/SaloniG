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

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    const r = await pool.query('SELECT store_name, legacy_id, latitude, longitude, is_active FROM stores ORDER BY store_name');
    console.log('All stores:\n');
    for (const row of r.rows) {
      const latType = typeof row.latitude;
      const lngType = typeof row.longitude;
      const latVal = row.latitude;
      const lngVal = row.longitude;
      console.log(`${row.store_name}`);
      console.log(`  active: ${row.is_active}`);
      console.log(`  lat: ${latVal} (${latType}) | parseFloat: ${parseFloat(latVal)}`);
      console.log(`  lng: ${lngVal} (${lngType}) | parseFloat: ${parseFloat(lngVal)}`);
      console.log('');
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
