import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcrypt';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SALT_ROUNDS = 12;

// Staff login credentials
const staffCredentials = [
  { userId: '6a3b77f2-0cf5-4310-9e00-46cfd0043a2f', name: 'Adil Raza', email: 'adil@likemesalon.in', password: 'Adil@123' },
  { userId: 'f9af1a70-2617-43a6-b10d-10a1ef4a438c', name: 'Gaurav Saini', email: 'gaurav@likemesalon.in', password: 'Gaurav@123' },
  { userId: 'f1f67b78-eba2-4a22-b837-86c8c98b16f0', name: 'Gausia', email: 'gausia@likemesalon.in', password: 'Gausia@123' },
  { userId: '05b223bd-2aa5-4663-a99c-47b3d3d77ddc', name: 'Haneef', email: 'haneef@likemesalon.in', password: 'Haneef@123' },
  { userId: 'a48a5d19-2013-42ae-8b92-61242bf994f3', name: 'Hasna', email: 'hasna@likemesalon.in', password: 'Hasna@123' },
  { userId: '337f0ccf-2531-4809-aba5-d7391458bbc6', name: 'Imran', email: 'imran@likemesalon.in', password: 'Imran@123' },
  { userId: '1c0d7682-b31a-4d3b-a288-fa33b16fc19f', name: 'Mohd Anas', email: 'anas@likemesalon.in', password: 'Anas@123' },
  { userId: '61f8f2e0-c16c-49fa-8cbc-baf4704025ea', name: 'Nawab Ali', email: 'nawab@likemesalon.in', password: 'Nawab@123' },
  { userId: '31a77232-b525-49ca-9d7d-4fa795354963', name: 'Nibah', email: 'nibah@likemesalon.in', password: 'Nibah@123' },
  { userId: '3515a68b-7870-45d3-8805-6d100c2ae40f', name: 'Priya', email: 'priya@likemesalon.in', password: 'Priya@123' },
  { userId: 'eb90b61b-5aab-443d-9da7-f4c0760beabb', name: 'Rihan', email: 'rihan@likemesalon.in', password: 'Rihan@123' },
  { userId: '49b0029d-c999-4cb3-8a86-b13e66f86a72', name: 'Sachin Saini', email: 'sachin@likemesalon.in', password: 'Sachin@123' },
  { userId: '7b74cfea-b94c-4016-b7c9-8d234abd9518', name: 'Shahrukh Khan', email: 'shahrukh@likemesalon.in', password: 'Shahrukh@123' },
  { userId: '34fdae00-6d46-4a88-bff7-063938909527', name: 'Thalib', email: 'thalib@likemesalon.in', password: 'Thalib@123' },
];

async function addStaffLogins() {
  console.log('Adding login credentials for staff...\n');

  for (const staff of staffCredentials) {
    try {
      const passwordHash = await bcrypt.hash(staff.password, SALT_ROUNDS);

      await pool.query(`
        UPDATE users
        SET email = $1, password_hash = $2, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $3
      `, [staff.email, passwordHash, staff.userId]);

      console.log(`✓ ${staff.name}: ${staff.email} / ${staff.password}`);
    } catch (error) {
      console.error(`✗ ${staff.name}: ${error.message}`);
    }
  }

  console.log('\n=== Staff Login Credentials ===\n');
  console.log('| Name | Email | Password |');
  console.log('|------|-------|----------|');
  staffCredentials.forEach(s => {
    console.log(`| ${s.name} | ${s.email} | ${s.password} |`);
  });

  await pool.end();
  console.log('\nDone!');
}

addStaffLogins().catch(console.error);
