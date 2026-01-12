import { Pool } from 'pg';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env
const envPath = join(__dirname, '..', '.env');
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && valueParts.length > 0) {
        process.env[key.trim()] = valueParts.join('=').trim();
      }
    }
  }
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function check() {
  try {
    console.log('Connecting...');

    const tables = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' ORDER BY table_name
    `);
    console.log('\n=== TABLES ===');
    console.log(tables.rows.map(r => r.table_name).join('\n'));

    const be = await pool.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'business_entities' ORDER BY ordinal_position
    `);
    console.log('\n=== business_entities ===');
    be.rows.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));

    const stores = await pool.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'stores' ORDER BY ordinal_position
    `);
    console.log('\n=== stores ===');
    stores.rows.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));

    const users = await pool.query(`
      SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_name = 'users' ORDER BY ordinal_position
    `);
    console.log('\n=== users (required columns) ===');
    users.rows.filter(r => r.is_nullable === 'NO').forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));

    const staff = await pool.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'staff' ORDER BY ordinal_position
    `);
    console.log('\n=== staff ===');
    staff.rows.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));

    const nt = await pool.query(`
      SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = 'notification_templates' ORDER BY ordinal_position
    `);
    console.log('\n=== notification_templates ===');
    nt.rows.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));

    const mig = await pool.query('SELECT filename, applied_at FROM _migrations ORDER BY applied_at');
    console.log('\n=== Applied Migrations ===');
    mig.rows.forEach(r => console.log(`  ${r.filename}`));

    // Check enum values
    const enums = await pool.query(`
      SELECT t.typname, e.enumlabel
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      ORDER BY t.typname, e.enumsortorder
    `);

    console.log('\n=== Enum Values ===');
    let currentType = '';
    enums.rows.forEach(r => {
      if (r.typname !== currentType) {
        console.log(r.typname + ':');
        currentType = r.typname;
      }
      console.log('  - ' + r.enumlabel);
    });

  } catch(e) {
    console.error('Error:', e);
  }
  await pool.end();
}

check();
