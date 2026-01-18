import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcrypt';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function testVerify() {
  const userId = 'eb90b61b-5aab-443d-9da7-f4c0760beabb'; // Rihan
  const passcode = '1011';
  const deviceFingerprint = 'c1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6c1b2';

  console.log('[Test] Starting verification for userId:', userId);

  // 1. Check device trust
  console.log('\n[Test] Checking device trust...');
  const deviceResult = await pool.query(`
    SELECT device_id, user_id, is_active
    FROM trusted_devices
    WHERE user_id = $1 AND device_fingerprint = $2
  `, [userId, deviceFingerprint]);

  console.log('[Test] Device query rows:', deviceResult.rows.length);
  if (deviceResult.rows.length > 0) {
    console.log('[Test] Device record:', deviceResult.rows[0]);
  }

  // 2. Get passcode record
  console.log('\n[Test] Getting passcode record...');
  const passcodeResult = await pool.query(`
    SELECT passcode_hash, is_active, failed_attempts, locked_until
    FROM user_passcodes
    WHERE user_id = $1
  `, [userId]);

  console.log('[Test] Passcode query rows:', passcodeResult.rows.length);
  if (passcodeResult.rows.length === 0) {
    console.log('[Test] ERROR: No passcode found!');
    await pool.end();
    return;
  }

  const passcodeRecord = passcodeResult.rows[0];
  console.log('[Test] Hash:', passcodeRecord.passcode_hash);
  console.log('[Test] Hash length:', passcodeRecord.passcode_hash?.length);
  console.log('[Test] is_active:', passcodeRecord.is_active);
  console.log('[Test] failed_attempts:', passcodeRecord.failed_attempts);
  console.log('[Test] locked_until:', passcodeRecord.locked_until);

  // 3. Compare passcode
  console.log('\n[Test] Comparing passcode...');
  try {
    const isValid = await bcrypt.compare(passcode, passcodeRecord.passcode_hash);
    console.log('[Test] Comparison result:', isValid);
  } catch (error) {
    console.log('[Test] Compare error:', error);
  }

  // 4. Get user info
  console.log('\n[Test] Getting user info...');
  const userResult = await pool.query(`
    SELECT
      u.user_id as "userId",
      u.display_name as "displayName",
      u.email,
      u.business_id as "businessId",
      s.primary_store_id as "storeId",
      st.store_name as "storeName"
    FROM users u
    LEFT JOIN staff s ON u.user_id = s.user_id
    LEFT JOIN stores st ON s.primary_store_id = st.store_id
    WHERE u.user_id = $1 AND u.status = 'active'
  `, [userId]);

  console.log('[Test] User query rows:', userResult.rows.length);
  if (userResult.rows.length > 0) {
    console.log('[Test] User record:', userResult.rows[0]);
  }

  await pool.end();
  console.log('\n[Test] Done!');
}

testVerify().catch(err => {
  console.error('[Test] Error:', err);
  process.exit(1);
});
