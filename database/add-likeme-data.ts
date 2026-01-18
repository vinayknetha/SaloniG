import { Pool } from 'pg';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env file manually
function loadEnv() {
  if (process.env.DATABASE_URL) {
    console.log('Using DATABASE_URL from environment');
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
    console.log('Loaded .env file');
  }
}

loadEnv();

const BUSINESS_ID = '8e6da223-b5bb-42ae-b3d5-2c21c0993fb6';
const HIRE_DATE = '2026-01-18';

interface StaffMember {
  name: string;
  designation: string;
  salary: number;
}

interface StoreData {
  storeName: string;
  legacyId: string;
  storeCode: string;
  staff: StaffMember[];
}

const stores: StoreData[] = [
  {
    storeName: 'chathamangalam',
    legacyId: 'LM-CH01',
    storeCode: 'LM-CH01',
    staff: [
      { name: 'Shahrukh Khan', designation: 'Hairstylist / Shop Incharge', salary: 22600 },
      { name: 'Thalib', designation: 'Hairstylist', salary: 20000 },
    ]
  },
  {
    storeName: 'Company mukku',
    legacyId: 'LM-01',
    storeCode: 'LM-01',
    staff: [
      { name: 'Haneef', designation: 'Hairstylist / Shop Incharge', salary: 22600 },
      { name: 'Imran', designation: 'Hairstylist', salary: 20600 },
      { name: 'Sachin Saini', designation: 'Hairstylist', salary: 23000 },
    ]
  },
  {
    storeName: 'Like Me Tower',
    legacyId: 'LM-TW01',
    storeCode: 'LM-TW01',
    staff: [
      { name: 'Rihan', designation: 'Hairstylist / Shop Incharge', salary: 28600 },
      { name: 'Adil Raza', designation: 'Hairstylist', salary: 22600 },
      { name: 'Nawab Ali', designation: 'Hairstylist', salary: 23000 },
      { name: 'Gaurav Saini', designation: 'Hairstylist', salary: 23000 },
      { name: 'Mohd Anas', designation: 'Hairstylist', salary: 23000 },
    ]
  },
  {
    storeName: 'LIKE ME QUEENS 1',
    legacyId: 'LM-QN01',
    storeCode: 'LM-QN01',
    staff: [
      { name: 'Nibah', designation: 'Hairstylist / Shop Incharge', salary: 15000 },
      { name: 'Gausia', designation: 'Hairstylist', salary: 3000 },
      { name: 'Priya', designation: 'Hairstylist', salary: 8000 },
      { name: 'Hasna', designation: 'Hairstylist', salary: 8000 },
    ]
  }
];

async function run() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.error('ERROR: DATABASE_URL environment variable is not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    console.log('\n=== Adding LIKE ME THE BEAUTY SALON Data ===\n');

    // Step 1: Check existing stores
    console.log('Step 1: Checking existing stores...');
    const existingStores = await pool.query(
      'SELECT store_id, store_name, store_code, legacy_id FROM stores WHERE business_id = $1',
      [BUSINESS_ID]
    );
    console.log('Existing stores:', existingStores.rows);

    // Step 2: Rename existing store "LIKE ME THE BEAUTY SALON" to "Company mukku"
    console.log('\nStep 2: Renaming existing store to "Company mukku"...');
    const updateResult = await pool.query(
      `UPDATE stores
       SET store_name = 'Company mukku', legacy_id = 'LM-01'
       WHERE business_id = $1 AND (store_name = 'LIKE ME THE BEAUTY SALON' OR legacy_id = 'LM-01')
       RETURNING store_id, store_name`,
      [BUSINESS_ID]
    );

    if (updateResult.rows.length > 0) {
      console.log('Renamed store:', updateResult.rows[0]);
    } else {
      console.log('No store found to rename (may already be renamed)');
    }

    // Step 3: Create new stores (skip Company mukku as it exists)
    console.log('\nStep 3: Creating new stores...');
    const storeIds: Record<string, string> = {};

    for (const store of stores) {
      // Check if store already exists
      const existingStore = await pool.query(
        'SELECT store_id FROM stores WHERE business_id = $1 AND (legacy_id = $2 OR store_code = $3)',
        [BUSINESS_ID, store.legacyId, store.storeCode]
      );

      if (existingStore.rows.length > 0) {
        storeIds[store.legacyId] = existingStore.rows[0].store_id;
        console.log(`Store "${store.storeName}" already exists with ID: ${storeIds[store.legacyId]}`);
      } else {
        const insertResult = await pool.query(
          `INSERT INTO stores (business_id, store_name, store_code, legacy_id, is_active, status)
           VALUES ($1, $2, $3, $4, true, 'active')
           RETURNING store_id`,
          [BUSINESS_ID, store.storeName, store.storeCode, store.legacyId]
        );
        storeIds[store.legacyId] = insertResult.rows[0].store_id;
        console.log(`Created store "${store.storeName}" with ID: ${storeIds[store.legacyId]}`);
      }
    }

    // Step 4: Create staff members
    console.log('\nStep 4: Creating staff members...');
    let employeeCounter = 1;

    for (const store of stores) {
      const storeId = storeIds[store.legacyId];
      console.log(`\nAdding staff for store: ${store.storeName}`);

      for (const staffMember of store.staff) {
        // Parse name
        const nameParts = staffMember.name.split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

        // Check if user already exists (by display_name in this business)
        const existingUser = await pool.query(
          `SELECT u.user_id FROM users u
           INNER JOIN staff s ON u.user_id = s.user_id
           WHERE s.business_id = $1 AND u.display_name = $2`,
          [BUSINESS_ID, staffMember.name]
        );

        let userId: string;
        let staffId: string;

        if (existingUser.rows.length > 0) {
          userId = existingUser.rows[0].user_id;
          const existingStaff = await pool.query(
            'SELECT staff_id FROM staff WHERE user_id = $1 AND business_id = $2',
            [userId, BUSINESS_ID]
          );
          staffId = existingStaff.rows[0].staff_id;
          console.log(`  Staff "${staffMember.name}" already exists`);
        } else {
          // Create user
          const userResult = await pool.query(
            `INSERT INTO users (business_id, first_name, last_name, display_name, user_type, status)
             VALUES ($1, $2, $3, $4, 'employee', 'active')
             RETURNING user_id`,
            [BUSINESS_ID, firstName, lastName, staffMember.name]
          );
          userId = userResult.rows[0].user_id;

          // Generate employee code
          const employeeCode = `LM-EMP-${String(employeeCounter).padStart(3, '0')}`;
          employeeCounter++;

          // Create staff record
          const staffResult = await pool.query(
            `INSERT INTO staff (
               user_id, business_id, primary_store_id, employee_code, designation,
               department, employment_type, hire_date, pay_type, base_salary, status
             )
             VALUES ($1, $2, $3, $4, $5, 'salon', 'full_time', $6, 'monthly', $7, 'active')
             RETURNING staff_id`,
            [userId, BUSINESS_ID, storeId, employeeCode, staffMember.designation, HIRE_DATE, staffMember.salary]
          );
          staffId = staffResult.rows[0].staff_id;

          // Create staff_store_assignment
          await pool.query(
            `INSERT INTO staff_store_assignments (staff_id, store_id, is_primary, assignment_type, status)
             VALUES ($1, $2, true, 'primary', 'active')
             ON CONFLICT (staff_id, store_id) DO NOTHING`,
            [staffId, storeId]
          );

          console.log(`  Created staff: ${staffMember.name} (${employeeCode}) - ${staffMember.designation} - Salary: ${staffMember.salary}`);
        }
      }
    }

    // Step 5: Verification
    console.log('\n=== Verification ===\n');

    const finalStores = await pool.query(
      'SELECT store_id, store_name, store_code, legacy_id FROM stores WHERE business_id = $1 ORDER BY store_name',
      [BUSINESS_ID]
    );
    console.log('Final stores:', finalStores.rows.length);
    for (const s of finalStores.rows) {
      console.log(`  - ${s.store_name} (${s.legacy_id})`);
    }

    const finalStaff = await pool.query(
      `SELECT u.display_name, s.designation, s.base_salary, st.store_name
       FROM staff s
       INNER JOIN users u ON s.user_id = u.user_id
       INNER JOIN stores st ON s.primary_store_id = st.store_id
       WHERE s.business_id = $1
       ORDER BY st.store_name, u.display_name`,
      [BUSINESS_ID]
    );
    console.log('\nFinal staff:', finalStaff.rows.length);
    for (const sf of finalStaff.rows) {
      console.log(`  - ${sf.display_name} | ${sf.store_name} | ${sf.designation} | Rs. ${sf.base_salary}`);
    }

    console.log('\n=== Done ===\n');

  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();
