import { Pool } from 'pg';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env file manually (skip if DATABASE_URL already set)
function loadEnv() {
  if (process.env.DATABASE_URL) {
    console.log('📁 Using DATABASE_URL from environment');
    return;
  }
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
    console.log('📁 Loaded .env file');
  }
}

loadEnv();

async function runSeed() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl || databaseUrl.includes('username:password')) {
    console.error('ERROR: DATABASE_URL environment variable is not configured');
    console.log('\nPlease set it in your .env file:');
    console.log('DATABASE_URL=postgresql://username:password@host:port/database');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    // Test connection
    console.log('🔌 Connecting to database...');
    await pool.query('SELECT 1');
    console.log('✅ Connected successfully\n');

    // Read and run seed file
    const seedPath = join(__dirname, 'seed_data.sql');

    if (!existsSync(seedPath)) {
      console.error('❌ seed_data.sql not found');
      process.exit(1);
    }

    console.log('🌱 Running seed data...\n');
    const sql = readFileSync(seedPath, 'utf-8');

    // Split by section comments for progress reporting
    const sections = sql.split(/-- ={10,}/);

    await pool.query('BEGIN');

    try {
      await pool.query(sql);
      await pool.query('COMMIT');
      console.log('✅ Seed data applied successfully!\n');
    } catch (error: any) {
      await pool.query('ROLLBACK');
      console.error('❌ Seed failed:', error.message);
      throw error;
    }

    // Verify data was inserted
    console.log('📊 Verifying seed data...\n');

    const verifyQueries = [
      { table: 'business_entities', label: 'Business Entities' },
      { table: 'stores', label: 'Stores' },
      { table: 'staff', label: 'Staff' },
      { table: 'client_profiles', label: 'Client Profiles' },
      { table: 'client_tags', label: 'Client Tags' },
      { table: 'client_notes', label: 'Client Notes' },
      { table: 'service_photos', label: 'Service Photos' },
      { table: 'client_visit_history', label: 'Visit History' },
      { table: 'commission_rules', label: 'Commission Rules' },
      { table: 'commission_entries', label: 'Commission Entries' },
      { table: 'shift_templates', label: 'Shift Templates' },
      { table: 'staff_shifts', label: 'Staff Shifts' },
      { table: 'leave_requests', label: 'Leave Requests' },
      { table: 'leave_balances', label: 'Leave Balances' },
      { table: 'coverage_requirements', label: 'Coverage Requirements' },
      { table: 'location_tracking_config', label: 'Location Config' },
      { table: 'store_opening_duties', label: 'Opening Duties' },
      { table: 'employee_tracking_sessions', label: 'Tracking Sessions' },
      { table: 'geofence_violations', label: 'Geofence Violations' },
      { table: 'daily_store_stats', label: 'Daily Store Stats' },
      { table: 'daily_staff_stats', label: 'Daily Staff Stats' },
      { table: 'service_analytics', label: 'Service Analytics' },
      { table: 'client_retention_stats', label: 'Retention Stats' },
      { table: 'kpi_snapshots', label: 'KPI Snapshots' },
      { table: 'recurring_series', label: 'Recurring Series' },
      { table: 'recurring_exceptions', label: 'Recurring Exceptions' },
      { table: 'notification_preferences', label: 'Notification Prefs' },
      { table: 'scheduled_notifications', label: 'Scheduled Notifs' },
      { table: 'notification_logs', label: 'Notification Logs' },
    ];

    console.log('Table                    | Count');
    console.log('-------------------------|-------');

    for (const { table, label } of verifyQueries) {
      try {
        const result = await pool.query(`SELECT COUNT(*) FROM ${table}`);
        const count = result.rows[0].count;
        console.log(`${label.padEnd(24)} | ${count}`);
      } catch (e) {
        console.log(`${label.padEnd(24)} | (table not found)`);
      }
    }

    console.log('\n✨ Seed data verification complete!');

  } catch (error) {
    console.error('\n❌ Seed failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runSeed();
