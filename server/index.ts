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
    const result = await pool.query(`
      SELECT legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, 
             is_active as "isActive", manager_name as "managerName", store_id as "storeId"
      FROM stores ORDER BY store_name
    `);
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
    
    const legacyId = `st${Date.now()}`;
    const businessResult = await pool.query('SELECT business_id FROM business_entities LIMIT 1');
    const businessId = businessResult.rows[0]?.business_id;
    
    if (!businessId) {
      return res.status(500).json({ error: 'No business entity found' });
    }
    
    const result = await pool.query(
      `INSERT INTO stores (business_id, store_code, store_name, address_line1, city, state, pincode, store_phone, is_active, manager_name, legacy_id) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) 
       RETURNING legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, is_active as "isActive", manager_name as "managerName", store_id as "storeId"`,
      [businessId, legacyId, name, address, 'Kozhikode', 'Kerala', '673001', phone || '', isActive ?? true, managerName || '', legacyId]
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
      `UPDATE stores SET store_name = $1, address_line1 = $2, store_phone = $3, is_active = $4, manager_name = $5, updated_at = CURRENT_TIMESTAMP 
       WHERE legacy_id = $6 
       RETURNING legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, is_active as "isActive", manager_name as "managerName", store_id as "storeId"`,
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
    await pool.query('DELETE FROM stores WHERE legacy_id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting store:', error);
    res.status(500).json({ error: 'Failed to delete store' });
  }
});

app.get('/api/service-history', async (req, res) => {
  try {
    const { employeeId } = req.query;
    let query = `
      SELECT id, client_id as "clientId", client_name as "clientName", client_phone as "clientPhone", 
             client_email as "clientEmail", services, start_time as "startTime", end_time as "endTime",
             total_amount as "totalAmount", tip_amount as "tipAmount", payment_method as "paymentMethod",
             session_type as "sessionType", store_id as "storeId", employee_id as "employeeId", 
             employee_name as "employeeName"
      FROM service_history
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

app.post('/api/service-history', async (req, res) => {
  try {
    const { clientId, clientName, clientPhone, clientEmail, services, startTime, endTime, totalAmount, tipAmount, paymentMethod, sessionType, storeId, employeeId, employeeName, splitPayments } = req.body;
    
    const sessionId = `sess_${Date.now()}`;
    const result = await pool.query(
      `INSERT INTO service_history (id, client_id, client_name, client_phone, client_email, services, start_time, end_time, total_amount, tip_amount, payment_method, session_type, store_id, employee_id, employee_name, split_payments)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING id`,
      [sessionId, clientId, clientName, clientPhone, clientEmail, JSON.stringify(services), new Date(startTime), endTime ? new Date(endTime) : null, totalAmount, tipAmount || 0, paymentMethod, sessionType, storeId, employeeId, employeeName, splitPayments ? JSON.stringify(splitPayments) : null]
    );
    
    res.json({ id: result.rows[0].id, success: true });
  } catch (error) {
    console.error('Error creating service history:', error);
    res.status(500).json({ error: 'Failed to create service history' });
  }
});

app.get('/api/cash-requests', async (req, res) => {
  try {
    const { status, storeId } = req.query;
    let query = `SELECT id, requester_id as "requesterId", requester_name as "requesterName", 
                        requester_role as "requesterRole", store_id as "storeId", amount, reason, 
                        status, request_date as "requestDate", processed_at as "processedAt", 
                        processed_by as "processedBy" FROM cash_requests`;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (status) {
      conditions.push(`status = $${params.length + 1}`);
      params.push(status as string);
    }
    if (storeId) {
      conditions.push(`store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY request_date DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount),
      requestDate: parseInt(row.requestDate),
      processedAt: row.processedAt ? parseInt(row.processedAt) : undefined
    })));
  } catch (error) {
    console.error('Error fetching cash requests:', error);
    res.status(500).json({ error: 'Failed to fetch cash requests' });
  }
});

app.post('/api/cash-requests', async (req, res) => {
  try {
    const { requesterId, requesterName, requesterRole, storeId, amount, reason } = req.body;
    const id = `cr_${Date.now()}`;
    const requestDate = Date.now();
    
    await pool.query(
      `INSERT INTO cash_requests (id, requester_id, requester_name, requester_role, store_id, amount, reason, status, request_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', $8)`,
      [id, requesterId, requesterName, requesterRole, storeId, amount, reason, requestDate]
    );
    
    res.json({ id, requesterId, requesterName, requesterRole, storeId, amount, reason, status: 'PENDING', requestDate });
  } catch (error) {
    console.error('Error creating cash request:', error);
    res.status(500).json({ error: 'Failed to create cash request' });
  }
});

app.put('/api/cash-requests/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, processedBy } = req.body;
    const processedAt = Date.now();
    
    const result = await pool.query(
      `UPDATE cash_requests SET status = $1, processed_at = $2, processed_by = $3 WHERE id = $4
       RETURNING id, requester_id as "requesterId", requester_name as "requesterName", 
                 requester_role as "requesterRole", store_id as "storeId", amount, reason, 
                 status, request_date as "requestDate", processed_at as "processedAt", processed_by as "processedBy"`,
      [status, processedAt, processedBy, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cash request not found' });
    }
    
    const row = result.rows[0];
    res.json({
      id: row.id,
      requesterId: row.requesterId,
      requesterName: row.requesterName,
      requesterRole: row.requesterRole,
      storeId: row.storeId,
      amount: parseFloat(row.amount),
      reason: row.reason,
      status: row.status,
      requestDate: parseInt(row.requestDate),
      processedAt: row.processedAt ? parseInt(row.processedAt) : undefined,
      processedBy: row.processedBy
    });
  } catch (error) {
    console.error('Error updating cash request:', error);
    res.status(500).json({ error: 'Failed to update cash request' });
  }
});

app.get('/api/cash-ops', async (req, res) => {
  try {
    const { storeId, date } = req.query;
    let query = `SELECT id, store_id as "storeId", type, category, amount, description, 
                        recorded_by as "recordedBy", date FROM cash_ops`;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (storeId) {
      conditions.push(`store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY date DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount),
      date: parseInt(row.date)
    })));
  } catch (error) {
    console.error('Error fetching cash ops:', error);
    res.status(500).json({ error: 'Failed to fetch cash operations' });
  }
});

app.post('/api/cash-ops', async (req, res) => {
  try {
    const { storeId, type, category, amount, description, recordedBy } = req.body;
    const id = `cop_${Date.now()}`;
    const date = Date.now();
    
    await pool.query(
      `INSERT INTO cash_ops (id, store_id, type, category, amount, description, recorded_by, date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, storeId, type, category, amount, description, recordedBy, date]
    );
    
    res.json({ id, storeId, type, category, amount, description, recordedBy, date });
  } catch (error) {
    console.error('Error creating cash operation:', error);
    res.status(500).json({ error: 'Failed to create cash operation' });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});
