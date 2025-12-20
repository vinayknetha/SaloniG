import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.get('/api/stores', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, address, phone, is_active as "isActive", manager_name as "managerName" FROM stores ORDER BY name');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching stores:', error);
    res.status(500).json({ error: 'Failed to fetch stores' });
  }
});

app.post('/api/stores', async (req, res) => {
  try {
    const { name, address, phone, isActive, managerName } = req.body;
    
    if (!name || !address) {
      return res.status(400).json({ error: 'Name and address are required' });
    }
    
    const storeId = `st${Date.now()}`;
    const result = await pool.query(
      'INSERT INTO stores (id, name, address, phone, is_active, manager_name) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, address, phone, is_active as "isActive", manager_name as "managerName"',
      [storeId, name, address, phone || '', isActive ?? true, managerName || '']
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating store:', error);
    res.status(500).json({ error: 'Failed to create store' });
  }
});

app.put('/api/stores/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, phone, isActive, managerName } = req.body;
    
    if (!name || !address) {
      return res.status(400).json({ error: 'Name and address are required' });
    }
    
    const result = await pool.query(
      'UPDATE stores SET name = $1, address = $2, phone = $3, is_active = $4, manager_name = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $6 RETURNING id, name, address, phone, is_active as "isActive", manager_name as "managerName"',
      [name, address, phone || '', isActive, managerName || '', id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Store not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating store:', error);
    res.status(500).json({ error: 'Failed to update store' });
  }
});

app.delete('/api/stores/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM stores WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting store:', error);
    res.status(500).json({ error: 'Failed to delete store' });
  }
});

app.get('/api/sessions', async (req, res) => {
  try {
    const { employeeId } = req.query;
    let query = `
      SELECT id, client_id as "clientId", client_name as "clientName", client_phone as "clientPhone", 
             client_email as "clientEmail", services, start_time as "startTime", end_time as "endTime",
             total_amount as "totalAmount", tip_amount as "tipAmount", payment_method as "paymentMethod",
             session_type as "sessionType", store_id as "storeId", employee_id as "employeeId", 
             employee_name as "employeeName"
      FROM sessions
    `;
    const params: string[] = [];
    
    if (employeeId) {
      query += ' WHERE employee_id = $1';
      params.push(employeeId as string);
    }
    
    query += ' ORDER BY start_time DESC';
    
    const result = await pool.query(query, params);
    
    const sessions = result.rows.map(row => ({
      id: row.id,
      clientId: row.clientId,
      client: {
        id: row.clientId,
        name: row.clientName,
        phone: row.clientPhone,
        email: row.clientEmail
      },
      services: row.services,
      startTime: new Date(row.startTime).getTime(),
      endTime: row.endTime ? new Date(row.endTime).getTime() : null,
      totalAmount: parseFloat(row.totalAmount),
      tipAmount: parseFloat(row.tipAmount || 0),
      paymentMethod: row.paymentMethod,
      type: row.sessionType,
      storeId: row.storeId,
      employeeId: row.employeeId,
      employeeName: row.employeeName
    }));
    
    res.json(sessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { clientId, clientName, clientPhone, clientEmail, services, startTime, endTime, totalAmount, tipAmount, paymentMethod, sessionType, storeId, employeeId, employeeName } = req.body;
    
    const sessionId = `sess_${Date.now()}`;
    const result = await pool.query(
      `INSERT INTO sessions (id, client_id, client_name, client_phone, client_email, services, start_time, end_time, total_amount, tip_amount, payment_method, session_type, store_id, employee_id, employee_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       RETURNING id`,
      [sessionId, clientId, clientName, clientPhone, clientEmail, JSON.stringify(services), new Date(startTime), endTime ? new Date(endTime) : null, totalAmount, tipAmount || 0, paymentMethod, sessionType, storeId, employeeId, employeeName]
    );
    
    res.json({ id: result.rows[0].id, success: true });
  } catch (error) {
    console.error('Error creating session:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});
