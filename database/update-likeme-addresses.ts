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

interface StoreUpdate {
  legacyId: string;
  addressLine1: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
}

const storeUpdates: StoreUpdate[] = [
  {
    legacyId: 'LM-CH01',
    addressLine1: '148 A, Chathamangalam, Kunnamangalam',
    city: 'Kozhikode',
    state: 'Kerala',
    pincode: '673601',
    latitude: 11.3052835,
    longitude: 75.8750510
  },
  {
    legacyId: 'LM-01',
    addressLine1: 'Company Mukku - Puthanpurakkal Road, Vallayi Thazhe',
    city: 'Kozhikode',
    state: 'Kerala',
    pincode: '673020',
    latitude: 11.2797006,
    longitude: 75.7843745
  },
  {
    legacyId: 'LM-TW01',
    addressLine1: 'Like Me Tower, Kozhikode',
    city: 'Kozhikode',
    state: 'Kerala',
    pincode: '673001',
    latitude: 11.258753,
    longitude: 75.780411
  },
  {
    legacyId: 'LM-QN01',
    addressLine1: 'LIKE ME QUEENS 1, Kozhikode',
    city: 'Kozhikode',
    state: 'Kerala',
    pincode: '673001',
    latitude: 11.258753,
    longitude: 75.780411
  }
];

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    console.log('Updating LIKE ME store addresses and coordinates...\n');

    for (const store of storeUpdates) {
      const result = await pool.query(
        `UPDATE stores
         SET address_line1 = $1,
             city = $2,
             state = $3,
             pincode = $4,
             latitude = $5,
             longitude = $6,
             country = 'India',
             updated_at = CURRENT_TIMESTAMP
         WHERE legacy_id = $7
         RETURNING store_name, legacy_id`,
        [store.addressLine1, store.city, store.state, store.pincode, store.latitude, store.longitude, store.legacyId]
      );

      if (result.rows.length > 0) {
        console.log(`Updated: ${result.rows[0].store_name} (${result.rows[0].legacy_id})`);
        console.log(`  Address: ${store.addressLine1}, ${store.city}, ${store.state} ${store.pincode}`);
        console.log(`  Coordinates: ${store.latitude}, ${store.longitude}\n`);
      }
    }

    // Verification
    console.log('=== Final Store Data ===\n');
    const verify = await pool.query(
      `SELECT store_name, legacy_id, address_line1, city, state, pincode, latitude, longitude, operational_status
       FROM stores
       WHERE business_id = '8e6da223-b5bb-42ae-b3d5-2c21c0993fb6'
       ORDER BY store_name`
    );

    for (const row of verify.rows) {
      console.log(`${row.store_name} (${row.legacy_id})`);
      console.log(`  Address: ${row.address_line1}, ${row.city}, ${row.state} ${row.pincode}`);
      console.log(`  Coordinates: ${row.latitude}, ${row.longitude}`);
      console.log(`  Status: ${row.operational_status}\n`);
    }

    console.log('Done!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
