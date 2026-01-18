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

interface ServiceData {
  code: string;
  name: string;
  price: number;
  duration: number;
  description?: string;
}

// Standard men's salon services
const services: ServiceData[] = [
  // Haircuts
  { code: 'LM-HC01', name: 'Haircut', price: 150, duration: 30, description: 'Professional haircut with styling' },
  { code: 'LM-HC02', name: 'Kids Haircut', price: 100, duration: 20, description: 'Haircut for children under 12' },
  { code: 'LM-HC03', name: 'Premium Haircut', price: 250, duration: 45, description: 'Premium haircut with wash and styling' },
  { code: 'LM-HC04', name: 'Buzz Cut', price: 100, duration: 15, description: 'Short buzz cut with clippers' },

  // Beard Services
  { code: 'LM-BD01', name: 'Beard Trim', price: 80, duration: 15, description: 'Professional beard trimming and shaping' },
  { code: 'LM-BD02', name: 'Clean Shave', price: 100, duration: 20, description: 'Traditional clean shave with hot towel' },
  { code: 'LM-BD03', name: 'Beard Styling', price: 150, duration: 25, description: 'Beard shaping and styling' },
  { code: 'LM-BD04', name: 'Royal Shave', price: 200, duration: 30, description: 'Premium shave with face massage and hot towel' },

  // Hair Treatments
  { code: 'LM-HT01', name: 'Hair Color', price: 500, duration: 60, description: 'Professional hair coloring' },
  { code: 'LM-HT02', name: 'Hair Highlights', price: 800, duration: 90, description: 'Hair highlights and streaks' },
  { code: 'LM-HT03', name: 'Hair Spa', price: 400, duration: 45, description: 'Deep conditioning hair spa treatment' },
  { code: 'LM-HT04', name: 'Keratin Treatment', price: 2000, duration: 120, description: 'Keratin smoothing treatment' },
  { code: 'LM-HT05', name: 'Dandruff Treatment', price: 300, duration: 30, description: 'Anti-dandruff scalp treatment' },

  // Face Services
  { code: 'LM-FC01', name: 'Facial', price: 350, duration: 45, description: 'Basic facial for men' },
  { code: 'LM-FC02', name: 'Premium Facial', price: 600, duration: 60, description: 'Premium facial with advanced products' },
  { code: 'LM-FC03', name: 'Face Cleanup', price: 200, duration: 30, description: 'Face cleanup and blackhead removal' },
  { code: 'LM-FC04', name: 'De-Tan', price: 300, duration: 30, description: 'De-tan treatment for face' },

  // Massage
  { code: 'LM-MS01', name: 'Head Massage', price: 150, duration: 20, description: 'Relaxing head and scalp massage' },
  { code: 'LM-MS02', name: 'Face Massage', price: 100, duration: 15, description: 'Rejuvenating face massage' },
  { code: 'LM-MS03', name: 'Shoulder Massage', price: 200, duration: 20, description: 'Shoulder and neck massage' },

  // Combo Packages
  { code: 'LM-CB01', name: 'Haircut + Beard Trim', price: 200, duration: 40, description: 'Combo: Haircut and beard trim' },
  { code: 'LM-CB02', name: 'Haircut + Shave', price: 220, duration: 45, description: 'Combo: Haircut and clean shave' },
  { code: 'LM-CB03', name: 'Grooming Package', price: 500, duration: 75, description: 'Haircut + Beard + Facial + Head Massage' },
  { code: 'LM-CB04', name: 'Royal Package', price: 800, duration: 90, description: 'Premium haircut + Royal shave + Facial + Massage' },
];

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    console.log('=== Adding Services for LIKE ME THE BEAUTY SALON ===\n');

    // Step 1: Add global services
    console.log('Step 1: Adding global services...\n');
    const serviceIds: string[] = [];

    for (const service of services) {
      // Check if service already exists
      const existing = await pool.query(
        'SELECT service_id FROM services WHERE business_id = $1 AND service_code = $2',
        [BUSINESS_ID, service.code]
      );

      if (existing.rows.length > 0) {
        serviceIds.push(existing.rows[0].service_id);
        console.log(`  [EXISTS] ${service.name} (${service.code})`);
      } else {
        const result = await pool.query(
          `INSERT INTO services (business_id, service_code, service_name, service_description, base_price, duration_minutes, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'active')
           RETURNING service_id`,
          [BUSINESS_ID, service.code, service.name, service.description || '', service.price, service.duration]
        );
        serviceIds.push(result.rows[0].service_id);
        console.log(`  [ADDED] ${service.name} | Rs. ${service.price} | ${service.duration} min`);
      }
    }

    console.log(`\nTotal services: ${serviceIds.length}`);

    // Step 2: Get all active stores
    console.log('\nStep 2: Getting active stores...\n');
    const stores = await pool.query(
      `SELECT store_id, store_name FROM stores
       WHERE business_id = $1 AND is_active = true`,
      [BUSINESS_ID]
    );

    console.log(`Found ${stores.rows.length} active stores`);

    // Step 3: Assign services to all stores
    console.log('\nStep 3: Assigning services to stores...\n');

    for (const store of stores.rows) {
      let assigned = 0;
      for (const serviceId of serviceIds) {
        // Use ON CONFLICT to avoid duplicates
        const result = await pool.query(
          `INSERT INTO store_services (store_id, service_id, is_available)
           VALUES ($1, $2, true)
           ON CONFLICT (store_id, service_id) DO NOTHING
           RETURNING store_service_id`,
          [store.store_id, serviceId]
        );
        if (result.rows.length > 0) assigned++;
      }
      console.log(`  ${store.store_name}: ${assigned} services assigned`);
    }

    // Step 4: Verification
    console.log('\n=== Verification ===\n');

    const totalServices = await pool.query(
      'SELECT COUNT(*) FROM services WHERE business_id = $1',
      [BUSINESS_ID]
    );
    console.log(`Total services in database: ${totalServices.rows[0].count}`);

    const totalAssignments = await pool.query(
      `SELECT st.store_name, COUNT(ss.service_id) as service_count
       FROM stores st
       LEFT JOIN store_services ss ON st.store_id = ss.store_id
       WHERE st.business_id = $1 AND st.is_active = true
       GROUP BY st.store_id, st.store_name
       ORDER BY st.store_name`,
      [BUSINESS_ID]
    );

    console.log('\nServices per store:');
    totalAssignments.rows.forEach(r => {
      console.log(`  ${r.store_name}: ${r.service_count} services`);
    });

    console.log('\n=== Done ===');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
