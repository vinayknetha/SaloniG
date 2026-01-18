import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcrypt';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SALT_ROUNDS = 12;

// Staff passcodes - simple 4-digit codes
const staffPasscodes = [
  { userId: '6a3b77f2-0cf5-4310-9e00-46cfd0043a2f', name: 'Adil Raza', passcode: '1001' },
  { userId: 'f9af1a70-2617-43a6-b10d-10a1ef4a438c', name: 'Gaurav Saini', passcode: '1002' },
  { userId: 'f1f67b78-eba2-4a22-b837-86c8c98b16f0', name: 'Gausia', passcode: '1003' },
  { userId: '05b223bd-2aa5-4663-a99c-47b3d3d77ddc', name: 'Haneef', passcode: '1004' },
  { userId: 'a48a5d19-2013-42ae-8b92-61242bf994f3', name: 'Hasna', passcode: '1005' },
  { userId: '337f0ccf-2531-4809-aba5-d7391458bbc6', name: 'Imran', passcode: '1006' },
  { userId: '1c0d7682-b31a-4d3b-a288-fa33b16fc19f', name: 'Mohd Anas', passcode: '1007' },
  { userId: '61f8f2e0-c16c-49fa-8cbc-baf4704025ea', name: 'Nawab Ali', passcode: '1008' },
  { userId: '31a77232-b525-49ca-9d7d-4fa795354963', name: 'Nibah', passcode: '1009' },
  { userId: '3515a68b-7870-45d3-8805-6d100c2ae40f', name: 'Priya', passcode: '1010' },
  { userId: 'eb90b61b-5aab-443d-9da7-f4c0760beabb', name: 'Rihan', passcode: '1011' },
  { userId: '49b0029d-c999-4cb3-8a86-b13e66f86a72', name: 'Sachin Saini', passcode: '1012' },
  { userId: '7b74cfea-b94c-4016-b7c9-8d234abd9518', name: 'Shahrukh Khan', passcode: '1013' },
  { userId: '34fdae00-6d46-4a88-bff7-063938909527', name: 'Thalib', passcode: '1014' },
  // Owner
  { userId: '3e78c712-cb00-4b77-9731-d579f72781d8', name: 'Vinay Kumar Chenna', passcode: '0000' },
];

async function addStaffPasscodes() {
  console.log('Adding passcodes for staff...\n');

  for (const staff of staffPasscodes) {
    try {
      const passcodeHash = await bcrypt.hash(staff.passcode, SALT_ROUNDS);

      await pool.query(`
        INSERT INTO user_passcodes (user_id, passcode_hash, is_active, failed_attempts)
        VALUES ($1, $2, true, 0)
        ON CONFLICT (user_id) DO UPDATE SET
          passcode_hash = $2,
          is_active = true,
          failed_attempts = 0,
          locked_until = NULL,
          updated_at = CURRENT_TIMESTAMP
      `, [staff.userId, passcodeHash]);

      console.log(`✓ ${staff.name}: ${staff.passcode}`);
    } catch (error) {
      console.error(`✗ ${staff.name}: ${error.message}`);
    }
  }

  console.log('\n=== Staff Passcodes ===\n');
  console.log('| Name | Passcode |');
  console.log('|------|----------|');
  staffPasscodes.forEach(s => {
    console.log(`| ${s.name} | ${s.passcode} |`);
  });

  await pool.end();
  console.log('\nDone! Staff can now use passcode login after registering their device.');
}

addStaffPasscodes().catch(console.error);
