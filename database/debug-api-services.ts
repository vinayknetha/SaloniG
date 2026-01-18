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

const LIKE_ME_STORE_ID = 'a4bc631a-7b36-4547-bda9-66642c05c065';

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    // Simulate the API query
    console.log('=== Simulating API Query ===\n');

    const result = await pool.query(`
      SELECT s.service_id as id, s.service_code as code, s.service_name as name,
             s.base_price as price, s.status, s.business_id,
             sc.category_name as category,
             COALESCE(ss.is_available, FALSE) as "isEnabled"
      FROM services s
      JOIN service_categories sc ON s.category_id = sc.category_id
      LEFT JOIN store_services ss ON s.service_id = ss.service_id AND ss.store_id = $1
      WHERE s.status = 'active'
      ORDER BY sc.display_order, s.service_name
    `, [LIKE_ME_STORE_ID]);

    console.log(`Total services returned: ${result.rows.length}`);

    // Group by business
    const byBusiness: Record<string, any[]> = {};
    for (const row of result.rows) {
      const bid = row.business_id || 'NULL';
      if (!byBusiness[bid]) byBusiness[bid] = [];
      byBusiness[bid].push(row);
    }

    console.log('\nServices by business_id:');
    for (const [bid, services] of Object.entries(byBusiness)) {
      const enabledCount = services.filter(s => s.isEnabled).length;
      console.log(`  ${bid}: ${services.length} services, ${enabledCount} enabled`);
    }

    // Show LIKE ME services
    const likeMeBusinessId = '8e6da223-b5bb-42ae-b3d5-2c21c0993fb6';
    const likeMeServices = result.rows.filter(r => r.business_id === likeMeBusinessId);
    console.log(`\nLIKE ME services in API result: ${likeMeServices.length}`);
    likeMeServices.slice(0, 5).forEach(s =>
      console.log(`  ${s.code} - ${s.name} | enabled: ${s.isEnabled}`)
    );

    // Check if LIKE ME services have categories
    const noCat = await pool.query(
      `SELECT service_name, category_id FROM services WHERE business_id = $1 AND category_id IS NULL`,
      [likeMeBusinessId]
    );
    console.log(`\nLIKE ME services without category: ${noCat.rows.length}`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
