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

app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.user_id as id, u.email, u.phone, u.display_name as "displayName",
             u.first_name as "firstName", u.last_name as "lastName",
             u.status, u.last_login_at as "lastLoginAt", u.created_at as "createdAt",
             COALESCE(
               (SELECT json_agg(r.role_name) FROM user_roles ur JOIN roles r ON ur.role_id = r.role_id WHERE ur.user_id = u.user_id),
               '[]'
             ) as roles
      FROM users u
      ORDER BY u.display_name
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.get('/api/staff', async (req, res) => {
  try {
    const { storeId } = req.query;
    let query = `
      SELECT s.staff_id as id, s.employee_code as "employeeCode", 
             u.first_name as "firstName", u.last_name as "lastName", u.display_name as "displayName", 
             u.email, u.phone, s.designation, s.employment_type as "employmentType", 
             s.base_salary as "baseSalary", s.commission_percentage as "commissionPercentage", 
             s.status, s.hire_date as "hireDate", u.profile_photo_url as "profileImage",
             (SELECT json_agg(json_build_object(
               'storeId', st.store_id,
               'storeName', st.store_name,
               'assignmentType', ssa.assignment_type
             )) FROM staff_store_assignments ssa 
             JOIN stores st ON ssa.store_id = st.store_id 
             WHERE ssa.staff_id = s.staff_id AND ssa.status = 'active') as stores
      FROM staff s
      JOIN users u ON s.user_id = u.user_id
    `;
    const params: string[] = [];
    
    if (storeId) {
      query += ` WHERE s.staff_id IN (
        SELECT staff_id FROM staff_store_assignments 
        WHERE store_id = $1 AND status = 'active'
      )`;
      params.push(storeId as string);
    }
    
    query += ' ORDER BY u.display_name';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      baseSalary: row.baseSalary ? parseFloat(row.baseSalary) : null,
      commissionPercentage: row.commissionPercentage ? parseFloat(row.commissionPercentage) : null
    })));
  } catch (error) {
    console.error('Error fetching staff:', error);
    res.status(500).json({ error: 'Failed to fetch staff' });
  }
});

app.get('/api/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT s.staff_id as id, s.employee_code as "employeeCode", 
             u.first_name as "firstName", u.last_name as "lastName", u.display_name as "displayName", 
             u.email, u.phone, s.designation, s.employment_type as "employmentType", 
             s.base_salary as "baseSalary", s.commission_percentage as "commissionPercentage", 
             s.status, s.hire_date as "hireDate", u.profile_photo_url as "profileImage",
             eb.advance_balance as "advanceBalance", eb.commission_pending as "commissionPending",
             eb.tips_pending as "tipsPending", eb.net_balance as "netBalance"
      FROM staff s
      JOIN users u ON s.user_id = u.user_id
      LEFT JOIN employee_balances eb ON s.staff_id = eb.staff_id
      WHERE s.staff_id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Staff not found' });
    }
    
    const row = result.rows[0];
    res.json({
      ...row,
      baseSalary: row.baseSalary ? parseFloat(row.baseSalary) : null,
      commissionPercentage: row.commissionPercentage ? parseFloat(row.commissionPercentage) : null,
      advanceBalance: row.advanceBalance ? parseFloat(row.advanceBalance) : 0,
      commissionPending: row.commissionPending ? parseFloat(row.commissionPending) : 0,
      tipsPending: row.tipsPending ? parseFloat(row.tipsPending) : 0,
      netBalance: row.netBalance ? parseFloat(row.netBalance) : 0
    });
  } catch (error) {
    console.error('Error fetching staff member:', error);
    res.status(500).json({ error: 'Failed to fetch staff member' });
  }
});

app.get('/api/services', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.service_id as id, s.service_code as code, s.service_name as name, 
             s.service_description as description, s.duration_minutes as duration,
             s.base_price as price, s.member_price as "memberPrice", s.status,
             sc.category_name as category, sc.category_code as "categoryCode"
      FROM services s
      JOIN service_categories sc ON s.category_id = sc.category_id
      WHERE s.status = 'active'
      ORDER BY sc.display_order, s.service_name
    `);
    res.json(result.rows.map(row => ({
      ...row,
      price: parseFloat(row.price),
      memberPrice: row.memberPrice ? parseFloat(row.memberPrice) : null
    })));
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ error: 'Failed to fetch services' });
  }
});

app.get('/api/sessions', async (req, res) => {
  try {
    const { storeId, date, status } = req.query;
    let query = `
      SELECT s.session_id as id, s.session_code as code, s.customer_name as "customerName",
             s.customer_phone as "customerPhone", s.customer_gender as "customerGender",
             s.session_type as type, s.scheduled_date as "scheduledDate",
             s.scheduled_start_time as "scheduledTime", s.check_in_at as "checkInAt",
             s.service_start_at as "serviceStartAt", s.service_end_at as "serviceEndAt",
             s.subtotal, s.discount_amount as discount, s.tax_amount as tax,
             s.total_amount as total, s.tip_amount as tip, s.payment_status as "paymentStatus",
             s.status, st.store_name as "storeName", st.store_id as "storeId",
             stf.display_name as "staffName", stf.staff_id as "staffId"
      FROM sessions s
      JOIN stores st ON s.store_id = st.store_id
      LEFT JOIN staff stf ON s.assigned_staff_id = stf.staff_id
    `;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (storeId) {
      conditions.push(`s.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    if (date) {
      conditions.push(`s.scheduled_date = $${params.length + 1}`);
      params.push(date as string);
    }
    if (status) {
      conditions.push(`s.status = $${params.length + 1}`);
      params.push(status as string);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY s.scheduled_date DESC, s.scheduled_start_time DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      subtotal: parseFloat(row.subtotal || 0),
      discount: parseFloat(row.discount || 0),
      tax: parseFloat(row.tax || 0),
      total: parseFloat(row.total || 0),
      tip: parseFloat(row.tip || 0)
    })));
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

app.get('/api/attendance', async (req, res) => {
  try {
    const { storeId, date } = req.query;
    let query = `
      SELECT ecr.clock_id as id, ecr.clock_date as date, ecr.clock_in_time as "clockIn",
             ecr.clock_out_time as "clockOut", ecr.scheduled_hours as "scheduledHours",
             ecr.actual_hours as "actualHours", ecr.is_late as "isLate",
             ecr.late_minutes as "lateMinutes", ecr.status,
             s.staff_id as "staffId", s.display_name as "staffName", s.designation,
             st.store_id as "storeId", st.store_name as "storeName"
      FROM employee_clock_records ecr
      JOIN staff s ON ecr.staff_id = s.staff_id
      JOIN stores st ON ecr.store_id = st.store_id
    `;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (storeId) {
      conditions.push(`ecr.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    if (date) {
      conditions.push(`ecr.clock_date = $${params.length + 1}`);
      params.push(date as string);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY ecr.clock_date DESC, s.display_name';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

app.get('/api/galla/daily', async (req, res) => {
  try {
    const { storeId, date } = req.query;
    let query = `
      SELECT gdr.daily_record_id as id, gdr.record_date as date, gdr.opening_balance as "openingBalance",
             gdr.closing_balance as "closingBalance", gdr.total_cash_in as "totalCashIn",
             gdr.total_cash_out as "totalCashOut", gdr.total_sales_cash as "totalSalesCash",
             gdr.total_sales_upi as "totalSalesUpi", gdr.status,
             st.store_id as "storeId", st.store_name as "storeName",
             gr.register_name as "registerName"
      FROM galla_daily_records gdr
      JOIN stores st ON gdr.store_id = st.store_id
      JOIN galla_registers gr ON gdr.register_id = gr.register_id
    `;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (storeId) {
      conditions.push(`gdr.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    if (date) {
      conditions.push(`gdr.record_date = $${params.length + 1}`);
      params.push(date as string);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY gdr.record_date DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      openingBalance: parseFloat(row.openingBalance || 0),
      closingBalance: row.closingBalance ? parseFloat(row.closingBalance) : null,
      totalCashIn: parseFloat(row.totalCashIn || 0),
      totalCashOut: parseFloat(row.totalCashOut || 0),
      totalSalesCash: parseFloat(row.totalSalesCash || 0),
      totalSalesUpi: parseFloat(row.totalSalesUpi || 0)
    })));
  } catch (error) {
    console.error('Error fetching galla daily records:', error);
    res.status(500).json({ error: 'Failed to fetch galla records' });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});
