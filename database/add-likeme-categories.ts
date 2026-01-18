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

// Use existing global categories (from migration 017)
// Map service codes to global category IDs
const serviceCategoryMap: Record<string, string> = {
  // Haircuts -> HAIR category
  'LM-HC01': 'ca100001-0000-0000-0000-000000000001',
  'LM-HC02': 'ca100001-0000-0000-0000-000000000001',
  'LM-HC03': 'ca100001-0000-0000-0000-000000000001',
  'LM-HC04': 'ca100001-0000-0000-0000-000000000001',

  // Beard Services -> GROOMING category
  'LM-BD01': 'ca100006-0000-0000-0000-000000000006',
  'LM-BD02': 'ca100006-0000-0000-0000-000000000006',
  'LM-BD03': 'ca100006-0000-0000-0000-000000000006',
  'LM-BD04': 'ca100006-0000-0000-0000-000000000006',

  // Hair Treatments -> COLOR category (for color) / HAIR (for others)
  'LM-HT01': 'ca100002-0000-0000-0000-000000000002', // Hair Color
  'LM-HT02': 'ca100002-0000-0000-0000-000000000002', // Highlights
  'LM-HT03': 'ca100001-0000-0000-0000-000000000001', // Hair Spa
  'LM-HT04': 'ca100001-0000-0000-0000-000000000001', // Keratin
  'LM-HT05': 'ca100001-0000-0000-0000-000000000001', // Dandruff

  // Face Services -> SKIN category
  'LM-FC01': 'ca100004-0000-0000-0000-000000000004',
  'LM-FC02': 'ca100004-0000-0000-0000-000000000004',
  'LM-FC03': 'ca100004-0000-0000-0000-000000000004',
  'LM-FC04': 'ca100004-0000-0000-0000-000000000004',

  // Massage -> MASSAGE category
  'LM-MS01': 'ca100005-0000-0000-0000-000000000005',
  'LM-MS02': 'ca100005-0000-0000-0000-000000000005',
  'LM-MS03': 'ca100005-0000-0000-0000-000000000005',

  // Combo Packages -> OTHER category
  'LM-CB01': 'ca100008-0000-0000-0000-000000000008',
  'LM-CB02': 'ca100008-0000-0000-0000-000000000008',
  'LM-CB03': 'ca100008-0000-0000-0000-000000000008',
  'LM-CB04': 'ca100008-0000-0000-0000-000000000008',
};

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    console.log('=== Assigning Categories to LIKE ME Services ===\n');

    // Check if global categories exist
    const globalCats = await pool.query(
      'SELECT category_id, category_code, category_name FROM service_categories WHERE business_id IS NULL'
    );
    console.log('Global categories found:', globalCats.rows.length);
    globalCats.rows.forEach(c => console.log(`  - ${c.category_name} (${c.category_code})`));

    // Update each service with its category
    console.log('\nAssigning categories to services...\n');

    for (const [serviceCode, categoryId] of Object.entries(serviceCategoryMap)) {
      const result = await pool.query(
        `UPDATE services SET category_id = $1 WHERE business_id = $2 AND service_code = $3 RETURNING service_name`,
        [categoryId, BUSINESS_ID, serviceCode]
      );
      if (result.rows.length > 0) {
        console.log(`  [OK] ${result.rows[0].service_name} -> category ${categoryId.slice(0, 8)}...`);
      } else {
        console.log(`  [SKIP] ${serviceCode} - not found`);
      }
    }

    // Verification
    console.log('\n=== Verification ===\n');

    const result = await pool.query(`
      SELECT sc.category_name, COUNT(s.service_id) as service_count
      FROM services s
      JOIN service_categories sc ON s.category_id = sc.category_id
      WHERE s.business_id = $1
      GROUP BY sc.category_id, sc.category_name, sc.display_order
      ORDER BY sc.display_order
    `, [BUSINESS_ID]);

    console.log('Services by category:');
    result.rows.forEach(r => console.log(`  ${r.category_name}: ${r.service_count} services`));

    // Check services without categories
    const uncategorized = await pool.query(
      'SELECT service_name, service_code FROM services WHERE business_id = $1 AND category_id IS NULL',
      [BUSINESS_ID]
    );
    if (uncategorized.rows.length > 0) {
      console.log('\nServices without categories:');
      uncategorized.rows.forEach(r => console.log(`  - ${r.service_name} (${r.service_code})`));
    } else {
      console.log('\nAll services have categories assigned!');
    }

    console.log('\n=== Done ===');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

run();
