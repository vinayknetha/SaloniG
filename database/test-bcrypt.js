import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcrypt';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SALT_ROUNDS = 12;

async function testBcrypt() {
  // Test 1: Basic bcrypt hash and compare
  console.log('=== Test 1: Basic bcrypt ===');
  const testPasscode = '1011';
  const hash = await bcrypt.hash(testPasscode, SALT_ROUNDS);
  console.log('Hash:', hash);
  console.log('Hash length:', hash.length);

  const isValid = await bcrypt.compare(testPasscode, hash);
  console.log('Compare result:', isValid);

  // Test 2: Get hash from database and compare
  console.log('\n=== Test 2: Database hash ===');
  const userId = 'eb90b61b-5aab-443d-9da7-f4c0760beabb'; // Rihan

  const result = await pool.query(`
    SELECT passcode_hash, is_active, failed_attempts
    FROM user_passcodes
    WHERE user_id = $1
  `, [userId]);

  if (result.rows.length > 0) {
    const dbHash = result.rows[0].passcode_hash;
    console.log('DB Hash:', dbHash);
    console.log('DB Hash length:', dbHash?.length);
    console.log('is_active:', result.rows[0].is_active);
    console.log('failed_attempts:', result.rows[0].failed_attempts);

    try {
      const isDbValid = await bcrypt.compare('1011', dbHash);
      console.log('DB Compare result:', isDbValid);
    } catch (e) {
      console.error('Compare error:', e);
    }
  } else {
    console.log('No passcode found for user');
  }

  await pool.end();
}

testBcrypt().catch(console.error);
