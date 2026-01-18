import 'dotenv/config';
import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function getUsers() {
  const result = await pool.query(`
    SELECT
      u.user_id,
      u.email,
      u.first_name,
      u.last_name,
      u.display_name,
      u.phone,
      u.user_type,
      u.status,
      u.last_login_at,
      u.login_count,
      be.business_name,
      s.designation,
      st.store_name
    FROM users u
    JOIN business_entities be ON u.business_id = be.business_id
    LEFT JOIN staff s ON u.user_id = s.user_id
    LEFT JOIN stores st ON s.primary_store_id = st.store_id
    WHERE LOWER(be.business_name) LIKE '%like me%'
    ORDER BY u.user_type, u.display_name
  `);

  console.log('\n=== LIKE ME SALON Users ===\n');
  result.rows.forEach(user => {
    console.log('Name:', user.display_name || (user.first_name + ' ' + user.last_name));
    console.log('Email:', user.email);
    console.log('Phone:', user.phone || 'N/A');
    console.log('Role:', user.user_type, user.designation ? '(' + user.designation + ')' : '');
    console.log('Store:', user.store_name || 'Not assigned');
    console.log('Status:', user.status);
    console.log('Last Login:', user.last_login_at || 'Never');
    console.log('Login Count:', user.login_count || 0);
    console.log('User ID:', user.user_id);
    console.log('---');
  });

  console.log('\nTotal users:', result.rows.length);
  await pool.end();
}

getUsers().catch(console.error);
