import express from 'express';
import helmet from 'helmet';
import { Pool } from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

// Middleware imports
import { corsConfig } from './middleware/corsConfig.js';
import { apiLimiter, writeLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { validate } from './middleware/validation.js';

// Schema imports
import {
  createStoreSchema,
  updateStoreSchema,
  storeQuerySchema
} from './schemas/store.schema.js';
import {
  createStaffSchema,
  updateStaffSchema,
  staffQuerySchema,
  staffAvailabilityQuerySchema
} from './schemas/staff.schema.js';
import {
  createAppointmentSchema,
  updateAppointmentStatusSchema,
  appointmentQuerySchema
} from './schemas/appointment.schema.js';
import {
  createCashRequestSchema,
  processCashRequestSchema,
  cashRequestQuerySchema,
  createCashOpSchema,
  cashOpQuerySchema
} from './schemas/cash.schema.js';
import { paginationSchema } from './schemas/common.schema.js';

// Utility imports
import {
  sendSuccess,
  sendCreated,
  sendError,
  sendNotFound,
  sendBadRequest,
  sendInternalError
} from './utils/response.js';
import {
  parsePaginationParams,
  buildOrderByClause,
  executePaginatedQuery,
  DEFAULT_LIMIT
} from './utils/pagination.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const port = isProduction ? 5000 : 3001;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: isProduction ? undefined : false // Disable CSP in dev for hot reload
}));
app.use(corsConfig);
app.use(express.json({ limit: '10mb' }));

// Rate limiting
app.use('/api/', apiLimiter);

// Static files in production
if (isProduction) {
  app.use(express.static(path.join(__dirname, '../client')));
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const isValidUUID = (str: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

app.get('/api/stores', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const { isActive } = req.query;

    let whereClause = '';
    const params: any[] = [];

    if (isActive !== undefined) {
      params.push(isActive === 'true');
      whereClause = `WHERE is_active = $${params.length}`;
    }

    const orderBy = buildOrderByClause(pagination, 'stores', 'store_name');

    // Data query with pagination
    const dataQuery = `
      SELECT legacy_id as id, store_name as name, address_line1 as address, store_phone as phone,
             is_active as "isActive", manager_name as "managerName", store_id as "storeId"
      FROM stores ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    // Count query
    const countQuery = `SELECT COUNT(*) FROM stores ${whereClause}`;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching stores:', error);
    sendInternalError(res, 'Failed to fetch stores');
  }
});

app.post('/api/stores', writeLimiter, validate(createStoreSchema), async (req, res) => {
  try {
    const { name, address, phone, isActive, managerName } = req.body;

    const legacyId = `st${Date.now()}`;
    const businessResult = await pool.query('SELECT business_id FROM business_entities LIMIT 1');
    const businessId = businessResult.rows[0]?.business_id;

    if (!businessId) {
      return sendInternalError(res, 'No business entity found');
    }

    const result = await pool.query(
      `INSERT INTO stores (business_id, store_code, store_name, address_line1, city, state, pincode, store_phone, is_active, manager_name, legacy_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, is_active as "isActive", manager_name as "managerName", store_id as "storeId"`,
      [businessId, legacyId, name, address, 'Kozhikode', 'Kerala', '673001', phone || '', isActive ?? true, managerName || '', legacyId]
    );

    sendCreated(res, result.rows[0], 'Store created successfully');
  } catch (error) {
    console.error('Error creating store:', error);
    sendInternalError(res, 'Failed to create store');
  }
});

app.put('/api/stores/:id', writeLimiter, validate(updateStoreSchema), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, phone, isActive, managerName } = req.body;

    if (!name || !address) {
      return sendBadRequest(res, 'Name and address are required');
    }

    const result = await pool.query(
      `UPDATE stores SET store_name = $1, address_line1 = $2, store_phone = $3, is_active = $4, manager_name = $5, updated_at = CURRENT_TIMESTAMP
       WHERE legacy_id = $6
       RETURNING legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, is_active as "isActive", manager_name as "managerName", store_id as "storeId"`,
      [name, address, phone || '', isActive, managerName || '', id]
    );

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Store');
    }

    sendSuccess(res, result.rows[0], 'Store updated successfully');
  } catch (error) {
    console.error('Error updating store:', error);
    sendInternalError(res, 'Failed to update store');
  }
});

app.delete('/api/stores/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM stores WHERE legacy_id = $1 RETURNING legacy_id', [id]);

    if (result.rowCount === 0) {
      return sendNotFound(res, 'Store');
    }

    sendSuccess(res, { deleted: true }, 'Store deleted successfully');
  } catch (error) {
    console.error('Error deleting store:', error);
    sendInternalError(res, 'Failed to delete store');
  }
});

app.get('/api/service-history', async (req, res) => {
  try {
    const { employeeId, storeId } = req.query;
    const pagination = parsePaginationParams(req.query);

    let whereClause = '';
    const params: any[] = [];

    const conditions: string[] = [];
    if (employeeId) {
      params.push(employeeId);
      conditions.push(`employee_id = $${params.length}`);
    }
    if (storeId) {
      params.push(storeId);
      conditions.push(`store_id = $${params.length}`);
    }

    if (conditions.length > 0) {
      whereClause = `WHERE ${conditions.join(' AND ')}`;
    }

    const orderBy = buildOrderByClause(pagination, 'service-history', 'start_time');

    const dataQuery = `
      SELECT id, client_id as "clientId", client_name as "clientName", client_phone as "clientPhone",
             client_email as "clientEmail", services, start_time as "startTime", end_time as "endTime",
             total_amount as "totalAmount", tip_amount as "tipAmount", payment_method as "paymentMethod",
             session_type as "sessionType", store_id as "storeId", employee_id as "employeeId",
             employee_name as "employeeName"
      FROM service_history
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `SELECT COUNT(*) FROM service_history ${whereClause}`;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    const sessions = rows.map(row => ({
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

    sendSuccess(res, sessions, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    sendInternalError(res, 'Failed to fetch sessions');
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

// Customer lookup by phone (for returning customer detection)
app.get('/api/customers/lookup', async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) {
      return res.status(400).json({ error: 'Phone number required' });
    }
    
    // First check service_history (completed sessions)
    const serviceHistoryResult = await pool.query(`
      SELECT client_name as "customerName",
             client_phone as "customerPhone",
             client_email as "customerEmail",
             employee_id as "lastStaffId",
             store_id as "lastStoreId"
      FROM service_history 
      WHERE client_phone = $1
      ORDER BY start_time DESC
      LIMIT 1
    `, [phone]);
    
    // Then check appointments
    const appointmentsResult = await pool.query(`
      SELECT DISTINCT ON (customer_phone)
        customer_name as "customerName",
        customer_phone as "customerPhone",
        customer_email as "customerEmail",
        preferred_staff_id as "preferredStaffId",
        assigned_staff_id as "lastStaffId",
        store_id as "lastStoreId"
      FROM appointments 
      WHERE customer_phone = $1 AND is_deleted = false
      ORDER BY customer_phone, created_at DESC
    `, [phone]);
    
    // Check if customer found in either table
    const fromServiceHistory = serviceHistoryResult.rows[0];
    const fromAppointments = appointmentsResult.rows[0];
    
    if (!fromServiceHistory && !fromAppointments) {
      return res.json({ found: false });
    }
    
    // Prefer service_history data (actual completed visits)
    const customer = fromServiceHistory || fromAppointments;
    
    // Get most frequently used staff from service_history (actual visits)
    const staffFromHistory = await pool.query(`
      SELECT employee_id as "staffId", COUNT(*) as visits
      FROM service_history
      WHERE client_phone = $1 AND employee_id IS NOT NULL
      GROUP BY employee_id
      ORDER BY visits DESC
      LIMIT 1
    `, [phone]);
    
    // Fallback to appointments if no service history
    const staffFromAppointments = await pool.query(`
      SELECT assigned_staff_id as "staffId", COUNT(*) as visits
      FROM appointments
      WHERE customer_phone = $1 AND assigned_staff_id IS NOT NULL AND is_deleted = false
      GROUP BY assigned_staff_id
      ORDER BY visits DESC
      LIMIT 1
    `, [phone]);
    
    const preferredPro = staffFromHistory.rows[0]?.staffId 
      || staffFromAppointments.rows[0]?.staffId 
      || fromAppointments?.preferredStaffId 
      || customer.lastStaffId;
    
    res.json({
      found: true,
      customer: {
        name: customer.customerName,
        phone: customer.customerPhone,
        email: customer.customerEmail,
        preferredStaffId: preferredPro,
        lastStoreId: customer.lastStoreId
      }
    });
  } catch (error) {
    console.error('Error looking up customer:', error);
    res.status(500).json({ error: 'Failed to lookup customer' });
  }
});

// Staff availability for a store/date
app.get('/api/staff/availability', async (req, res) => {
  try {
    const { storeId, date } = req.query;
    if (!storeId) {
      return res.status(400).json({ error: 'Store ID required' });
    }
    
    // Get all barbers for the store
    const staffResult = await pool.query(`
      SELECT s.staff_id as "staffId", s.full_name as "name", s.avatar_url as "avatar",
             ssa.assignment_type as "assignmentType", ssa.is_primary as "isPrimary"
      FROM staff s
      JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id
      WHERE ssa.store_id = $1 AND ssa.is_active = true
        AND s.is_active = true AND s.is_deleted = false
        AND (s.role = 'Barber' OR s.role = 'barber')
    `, [storeId]);
    
    // Get today's appointments for each staff to check availability
    const appointmentsResult = await pool.query(`
      SELECT assigned_staff_id as "staffId", 
             appointment_start_time as "startTime",
             appointment_end_time as "endTime",
             status
      FROM appointments
      WHERE store_id = $1 
        AND appointment_date = $2
        AND status NOT IN ('cancelled', 'no_show', 'completed')
        AND is_deleted = false
    `, [storeId, date || new Date().toISOString().split('T')[0]]);
    
    // Map appointments to staff
    const staffAppointments: Record<string, any[]> = {};
    appointmentsResult.rows.forEach(apt => {
      if (apt.staffId) {
        if (!staffAppointments[apt.staffId]) staffAppointments[apt.staffId] = [];
        staffAppointments[apt.staffId].push(apt);
      }
    });
    
    // Build availability response
    const availability = staffResult.rows.map(staff => ({
      ...staff,
      appointments: staffAppointments[staff.staffId] || [],
      isBusy: (staffAppointments[staff.staffId] || []).some(a => a.status === 'in_progress'),
      appointmentCount: (staffAppointments[staff.staffId] || []).length
    }));
    
    res.json(availability);
  } catch (error) {
    console.error('Error fetching staff availability:', error);
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
});

// Appointments API
app.get('/api/appointments', async (req, res) => {
  try {
    const { storeId, status, date, assignedStaffId, statusIn } = req.query;
    let query = `
      SELECT appointment_id as "appointmentId", appointment_number as "appointmentNumber",
             customer_name as "customerName", customer_phone as "customerPhone", customer_email as "customerEmail",
             store_id as "storeId", preferred_staff_id as "preferredStaffId", assigned_staff_id as "assignedStaffId",
             booking_source as "bookingSource", appointment_date as "appointmentDate", 
             appointment_start_time as "appointmentStartTime", appointment_end_time as "appointmentEndTime",
             total_duration_minutes as "totalDurationMinutes", estimated_amount as "estimatedAmount",
             status, confirmation_status as "confirmationStatus", customer_notes as "customerNotes",
             special_requests as "specialRequests", created_at as "createdAt"
      FROM appointments WHERE is_deleted = false
    `;
    const params: string[] = [];
    
    if (storeId) {
      params.push(storeId as string);
      query += ` AND store_id = $${params.length}`;
    }
    if (status) {
      params.push(status as string);
      query += ` AND status = $${params.length}`;
    }
    if (statusIn) {
      const statuses = (statusIn as string).split(',');
      query += ` AND status IN (${statuses.map((_, i) => `$${params.length + i + 1}`).join(',')})`;
      params.push(...statuses);
    }
    if (date) {
      params.push(date as string);
      query += ` AND appointment_date = $${params.length}`;
    }
    if (assignedStaffId && isValidUUID(assignedStaffId as string)) {
      params.push(assignedStaffId as string);
      query += ` AND assigned_staff_id = $${params.length}`;
    }
    
    query += ' ORDER BY appointment_date DESC, appointment_start_time ASC';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

app.post('/api/appointments', async (req, res) => {
  try {
    const { 
      customerName, customerPhone, customerEmail, customerGender,
      storeId, preferredStaffId, assignedStaffId, bookingSource, 
      appointmentDate, appointmentStartTime, appointmentEndTime,
      totalDurationMinutes, estimatedAmount, services,
      customerNotes, specialRequests, staffPreference,
      autoConfirm, confirmedBy
    } = req.body;
    
    // Get business ID
    const businessResult = await pool.query('SELECT business_id FROM business_entities LIMIT 1');
    const businessId = businessResult.rows[0]?.business_id;
    
    if (!businessId) {
      return res.status(500).json({ error: 'No business entity found' });
    }
    
    // Calculate end time from start time + duration
    const duration = totalDurationMinutes || 30;
    let calcEndTime = appointmentEndTime;
    if (!calcEndTime && appointmentStartTime) {
      const [hours, minutes] = appointmentStartTime.split(':').map(Number);
      const totalMins = hours * 60 + minutes + duration;
      const endHours = Math.floor(totalMins / 60) % 24;
      const endMins = totalMins % 60;
      calcEndTime = `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}:00`;
    }
    
    // Generate appointment number
    const appointmentNumber = `APT${Date.now().toString().slice(-8)}`;
    
    // Determine status based on autoConfirm flag
    const status = autoConfirm ? 'confirmed' : 'pending';
    const confirmationStatus = autoConfirm ? 'confirmed' : 'pending';
    
    // Only set assigned_staff_id if explicitly provided or if auto-confirming with a staff selection
    const finalAssignedStaffId = assignedStaffId || (autoConfirm ? preferredStaffId : null);
    
    const result = await pool.query(
      `INSERT INTO appointments (
        business_id, store_id, customer_name, customer_phone, customer_email, customer_gender,
        preferred_staff_id, assigned_staff_id, booking_source, appointment_number,
        appointment_date, appointment_start_time, appointment_end_time,
        total_duration_minutes, estimated_amount, staff_preference,
        customer_notes, special_requests, status, confirmation_status,
        confirmed_at, confirmed_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
      RETURNING appointment_id as "appointmentId", appointment_number as "appointmentNumber", status`,
      [
        businessId, storeId, customerName, customerPhone, customerEmail || null, customerGender || 'male',
        preferredStaffId || null, finalAssignedStaffId, bookingSource || 'online_website', appointmentNumber,
        appointmentDate, appointmentStartTime, calcEndTime,
        duration, estimatedAmount || 0, staffPreference || 'any',
        customerNotes || null, specialRequests || null, status, confirmationStatus,
        autoConfirm ? new Date() : null, autoConfirm && confirmedBy ? confirmedBy : null
      ]
    );
    
    const appointmentId = result.rows[0].appointmentId;
    
    // Insert appointment services if provided
    if (services && services.length > 0) {
      for (let i = 0; i < services.length; i++) {
        const svc = services[i];
        await pool.query(
          `INSERT INTO appointment_services (
            appointment_id, service_name, service_duration_minutes, service_price, 
            final_price, sequence_order, status
          ) VALUES ($1, $2, $3, $4, $5, $6, 'booked')`,
          [appointmentId, svc.name, svc.duration || 15, svc.price, svc.price, i + 1]
        );
      }
    }
    
    res.json({ 
      appointmentId: result.rows[0].appointmentId,
      appointmentNumber: result.rows[0].appointmentNumber,
      success: true 
    });
  } catch (error) {
    console.error('Error creating appointment:', error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
});

app.patch('/api/appointments/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, assignedStaffId, confirmedBy } = req.body;
    
    let query = 'UPDATE appointments SET status = $1, updated_at = CURRENT_TIMESTAMP';
    const params: any[] = [status];
    
    if (assignedStaffId) {
      params.push(assignedStaffId);
      query += `, assigned_staff_id = $${params.length}`;
    }
    if (status === 'confirmed') {
      query += ', confirmed_at = CURRENT_TIMESTAMP, confirmation_status = \'confirmed\'';
      if (confirmedBy) {
        params.push(confirmedBy);
        query += `, confirmed_by = $${params.length}`;
      }
    }
    if (status === 'checked_in') {
      query += ', checked_in_at = CURRENT_TIMESTAMP';
    }
    
    params.push(id);
    query += ` WHERE appointment_id = $${params.length} RETURNING appointment_id`;
    
    const result = await pool.query(query, params);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Appointment not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating appointment status:', error);
    res.status(500).json({ error: 'Failed to update appointment' });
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
             u.email, u.phone, s.designation, s.department, s.employment_type as "employmentType", 
             s.hire_date as "hireDate", s.confirmation_date as "confirmationDate",
             s.probation_end_date as "probationEndDate", s.termination_date as "terminationDate",
             s.termination_reason as "terminationReason", s.reports_to as "reportsTo",
             s.default_shift_start as "defaultShiftStart", s.default_shift_end as "defaultShiftEnd",
             s.weekly_off_days as "weeklyOffDays", s.specializations, s.skill_level as "skillLevel",
             s.certifications, s.pay_type as "payType", s.base_salary as "baseSalary",
             s.hourly_rate as "hourlyRate", s.daily_rate as "dailyRate",
             s.commission_enabled as "commissionEnabled", s.commission_percentage as "commissionPercentage",
             s.commission_type as "commissionType", s.tip_eligible as "tipEligible",
             s.tip_pool_participant as "tipPoolParticipant",
             s.bank_name as "bankName", s.bank_account_number as "bankAccountNumber",
             s.bank_ifsc_code as "bankIfscCode", s.bank_account_holder_name as "bankAccountHolderName",
             s.resume_url as "resumeUrl", s.id_proof_url as "idProofUrl",
             s.address_proof_url as "addressProofUrl", s.photo_url as "photoUrl",
             s.rating, s.total_reviews as "totalReviews", s.total_services_completed as "totalServicesCompleted",
             s.availability_status as "availabilityStatus", s.status,
             u.profile_photo_url as "profileImage",
             eb.advance_balance as "advanceBalance", eb.commission_pending as "commissionPending",
             eb.tips_pending as "tipsPending", eb.net_balance as "netBalance",
             (SELECT json_agg(json_build_object(
               'storeId', st.store_id,
               'storeName', st.store_name,
               'assignmentType', ssa.assignment_type
             )) FROM staff_store_assignments ssa 
             JOIN stores st ON ssa.store_id = st.store_id 
             WHERE ssa.staff_id = s.staff_id AND ssa.status = 'active') as stores
      FROM staff s
      JOIN users u ON s.user_id = u.user_id
      LEFT JOIN employee_balances eb ON s.staff_id = eb.staff_id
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
      hourlyRate: row.hourlyRate ? parseFloat(row.hourlyRate) : null,
      dailyRate: row.dailyRate ? parseFloat(row.dailyRate) : null,
      commissionPercentage: row.commissionPercentage ? parseFloat(row.commissionPercentage) : null,
      rating: row.rating ? parseFloat(row.rating) : null,
      advanceBalance: row.advanceBalance ? parseFloat(row.advanceBalance) : 0,
      commissionPending: row.commissionPending ? parseFloat(row.commissionPending) : 0,
      tipsPending: row.tipsPending ? parseFloat(row.tipsPending) : 0,
      netBalance: row.netBalance ? parseFloat(row.netBalance) : 0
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
             u.email, u.phone, s.designation, s.department, s.employment_type as "employmentType", 
             s.hire_date as "hireDate", s.confirmation_date as "confirmationDate",
             s.probation_end_date as "probationEndDate", s.termination_date as "terminationDate",
             s.termination_reason as "terminationReason", s.reports_to as "reportsTo",
             s.default_shift_start as "defaultShiftStart", s.default_shift_end as "defaultShiftEnd",
             s.weekly_off_days as "weeklyOffDays", s.specializations, s.skill_level as "skillLevel",
             s.certifications, s.pay_type as "payType", s.base_salary as "baseSalary",
             s.hourly_rate as "hourlyRate", s.daily_rate as "dailyRate",
             s.commission_enabled as "commissionEnabled", s.commission_percentage as "commissionPercentage",
             s.commission_type as "commissionType", s.tip_eligible as "tipEligible",
             s.tip_pool_participant as "tipPoolParticipant",
             s.bank_name as "bankName", s.bank_account_number as "bankAccountNumber",
             s.bank_ifsc_code as "bankIfscCode", s.bank_account_holder_name as "bankAccountHolderName",
             s.resume_url as "resumeUrl", s.id_proof_url as "idProofUrl",
             s.address_proof_url as "addressProofUrl", s.photo_url as "photoUrl",
             s.rating, s.total_reviews as "totalReviews", s.total_services_completed as "totalServicesCompleted",
             s.availability_status as "availabilityStatus", s.status,
             u.profile_photo_url as "profileImage",
             eb.advance_balance as "advanceBalance", eb.commission_pending as "commissionPending",
             eb.tips_pending as "tipsPending", eb.net_balance as "netBalance",
             (SELECT json_agg(json_build_object(
               'storeId', st.store_id,
               'storeName', st.store_name,
               'assignmentType', ssa.assignment_type
             )) FROM staff_store_assignments ssa 
             JOIN stores st ON ssa.store_id = st.store_id 
             WHERE ssa.staff_id = s.staff_id AND ssa.status = 'active') as stores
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
      hourlyRate: row.hourlyRate ? parseFloat(row.hourlyRate) : null,
      dailyRate: row.dailyRate ? parseFloat(row.dailyRate) : null,
      commissionPercentage: row.commissionPercentage ? parseFloat(row.commissionPercentage) : null,
      rating: row.rating ? parseFloat(row.rating) : null,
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

app.post('/api/staff', async (req, res) => {
  try {
    const {
      employeeCode, firstName, lastName, displayName, email, phone, designation, department,
      employmentType, hireDate, confirmationDate, probationEndDate, terminationDate, terminationReason,
      reportsTo, defaultShiftStart, defaultShiftEnd, weeklyOffDays, specializations, skillLevel,
      certifications, payType, baseSalary, hourlyRate, dailyRate, commissionEnabled, commissionPercentage,
      commissionType, tipEligible, tipPoolParticipant, bankName, bankAccountNumber, bankIfscCode,
      bankAccountHolderName, resumeUrl, idProofUrl, addressProofUrl, photoUrl, status, primaryStoreId
    } = req.body;
    
    if (!firstName || !lastName) {
      return res.status(400).json({ error: 'First name and last name are required' });
    }
    
    const businessResult = await pool.query('SELECT business_id FROM business_entities LIMIT 1');
    const businessId = businessResult.rows[0]?.business_id;
    if (!businessId) {
      return res.status(500).json({ error: 'No business entity found' });
    }
    
    const userResult = await pool.query(
      `INSERT INTO users (first_name, last_name, display_name, email, phone, status, profile_photo_url)
       VALUES ($1, $2, $3, $4, $5, 'active', $6)
       RETURNING user_id`,
      [firstName, lastName, displayName || `${firstName} ${lastName}`, email || null, phone || null, photoUrl || null]
    );
    const userId = userResult.rows[0].user_id;
    
    const staffResult = await pool.query(
      `INSERT INTO staff (
        user_id, business_id, employee_code, designation, department, employment_type, hire_date,
        confirmation_date, probation_end_date, termination_date, termination_reason, reports_to,
        default_shift_start, default_shift_end, weekly_off_days, specializations, skill_level,
        certifications, pay_type, base_salary, hourly_rate, daily_rate, commission_enabled,
        commission_percentage, commission_type, tip_eligible, tip_pool_participant, bank_name,
        bank_account_number, bank_ifsc_code, bank_account_holder_name, resume_url, id_proof_url,
        address_proof_url, photo_url, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36
      ) RETURNING staff_id as id, employee_code as "employeeCode"`,
      [
        userId, businessId, employeeCode || `SM-STF-${Date.now().toString().slice(-6)}`,
        designation || null, department || 'hair', employmentType || 'full_time',
        hireDate || new Date().toISOString().split('T')[0], confirmationDate || null,
        probationEndDate || null, terminationDate || null, terminationReason || null,
        reportsTo || null, defaultShiftStart || '09:00', defaultShiftEnd || '18:00',
        weeklyOffDays ? JSON.stringify(weeklyOffDays) : null,
        specializations ? JSON.stringify(specializations) : null, skillLevel || 'intermediate',
        certifications ? JSON.stringify(certifications) : null, payType || 'monthly',
        baseSalary || null, hourlyRate || null, dailyRate || null, commissionEnabled ?? true,
        commissionPercentage || null, commissionType || 'percentage_of_service',
        tipEligible ?? true, tipPoolParticipant ?? false, bankName || null,
        bankAccountNumber || null, bankIfscCode || null, bankAccountHolderName || null,
        resumeUrl || null, idProofUrl || null, addressProofUrl || null, photoUrl || null,
        status || 'active'
      ]
    );
    
    const staffId = staffResult.rows[0].id;
    
    if (primaryStoreId) {
      await pool.query(
        `INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, status)
         VALUES ($1, $2, 'primary', 'active')`,
        [staffId, primaryStoreId]
      );
    }
    
    res.json({ id: staffId, employeeCode: staffResult.rows[0].employeeCode, success: true });
  } catch (error) {
    console.error('Error creating staff:', error);
    res.status(500).json({ error: 'Failed to create staff' });
  }
});

app.put('/api/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      firstName, lastName, displayName, email, phone, designation, department,
      employmentType, hireDate, confirmationDate, probationEndDate, terminationDate, terminationReason,
      reportsTo, defaultShiftStart, defaultShiftEnd, weeklyOffDays, specializations, skillLevel,
      certifications, payType, baseSalary, hourlyRate, dailyRate, commissionEnabled, commissionPercentage,
      commissionType, tipEligible, tipPoolParticipant, bankName, bankAccountNumber, bankIfscCode,
      bankAccountHolderName, resumeUrl, idProofUrl, addressProofUrl, photoUrl, status, primaryStoreId
    } = req.body;
    
    const staffCheck = await pool.query('SELECT user_id FROM staff WHERE staff_id = $1', [id]);
    if (staffCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Staff not found' });
    }
    const userId = staffCheck.rows[0].user_id;
    
    await pool.query(
      `UPDATE users SET first_name = $1, last_name = $2, display_name = $3, email = $4, phone = $5,
       profile_photo_url = $6, updated_at = CURRENT_TIMESTAMP WHERE user_id = $7`,
      [firstName, lastName, displayName || `${firstName} ${lastName}`, email || null, phone || null, photoUrl || null, userId]
    );
    
    await pool.query(
      `UPDATE staff SET 
        designation = $1, department = $2, employment_type = $3, hire_date = $4, confirmation_date = $5,
        probation_end_date = $6, termination_date = $7, termination_reason = $8, reports_to = $9,
        default_shift_start = $10, default_shift_end = $11, weekly_off_days = $12, specializations = $13,
        skill_level = $14, certifications = $15, pay_type = $16, base_salary = $17, hourly_rate = $18,
        daily_rate = $19, commission_enabled = $20, commission_percentage = $21, commission_type = $22,
        tip_eligible = $23, tip_pool_participant = $24, bank_name = $25, bank_account_number = $26,
        bank_ifsc_code = $27, bank_account_holder_name = $28, resume_url = $29, id_proof_url = $30,
        address_proof_url = $31, photo_url = $32, status = $33, updated_at = CURRENT_TIMESTAMP
       WHERE staff_id = $34`,
      [
        designation || null, department || 'hair', employmentType || 'full_time',
        hireDate || null, confirmationDate || null, probationEndDate || null, terminationDate || null,
        terminationReason || null, reportsTo || null, defaultShiftStart || '09:00',
        defaultShiftEnd || '18:00', weeklyOffDays ? JSON.stringify(weeklyOffDays) : null,
        specializations ? JSON.stringify(specializations) : null, skillLevel || 'intermediate',
        certifications ? JSON.stringify(certifications) : null, payType || 'monthly',
        baseSalary || null, hourlyRate || null, dailyRate || null, commissionEnabled ?? true,
        commissionPercentage || null, commissionType || 'percentage_of_service',
        tipEligible ?? true, tipPoolParticipant ?? false, bankName || null,
        bankAccountNumber || null, bankIfscCode || null, bankAccountHolderName || null,
        resumeUrl || null, idProofUrl || null, addressProofUrl || null, photoUrl || null,
        status || 'active', id
      ]
    );
    
    if (primaryStoreId) {
      await pool.query(
        `UPDATE staff_store_assignments SET status = 'inactive' WHERE staff_id = $1 AND assignment_type = 'primary'`,
        [id]
      );
      await pool.query(
        `INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, status)
         VALUES ($1, $2, 'primary', 'active')
         ON CONFLICT (staff_id, store_id) DO UPDATE SET assignment_type = 'primary', status = 'active'`,
        [id, primaryStoreId]
      );
    }
    
    res.json({ id, success: true });
  } catch (error) {
    console.error('Error updating staff:', error);
    res.status(500).json({ error: 'Failed to update staff' });
  }
});

app.delete('/api/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('UPDATE staff SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP WHERE staff_id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting staff:', error);
    res.status(500).json({ error: 'Failed to delete staff' });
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

app.get('/api/store-operations/status', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    
    const todayResult = await pool.query(`
      SELECT sdo.store_id as "storeId", 
             CASE WHEN sdo.opened_at IS NOT NULL AND sdo.closed_at IS NULL THEN true ELSE false END as "isOpen",
             sdo.opened_at as "openedAt", 
             sdo.closed_at as "closedAt",
             sdo.total_cash_collected as "openingCash",
             sdo.actual_closing_balance as "closingCash",
             sdo.opening_notes as notes,
             sdo.status,
             sdo.operation_date as "operationDate",
             CASE WHEN sdo.opened_at IS NOT NULL THEN true ELSE false END as "alreadyOpenedToday",
             CASE WHEN sdo.closed_at IS NOT NULL THEN true ELSE false END as "alreadyClosedToday"
      FROM store_daily_operations sdo
      WHERE sdo.operation_date = $1
    `, [today]);
    
    const yesterdayResult = await pool.query(`
      SELECT sdo.store_id as "storeId", 
             false as "isOpen",
             sdo.opened_at as "openedAt", 
             sdo.closed_at as "closedAt",
             sdo.total_cash_collected as "openingCash",
             sdo.closing_notes as notes,
             sdo.status,
             sdo.operation_date as "operationDate"
      FROM store_daily_operations sdo
      WHERE sdo.operation_date = $1 AND sdo.status = 'closed'
    `, [yesterday]);
    
    const todayMap = new Map(todayResult.rows.map(r => [r.storeId, r]));
    const combined = [...todayResult.rows];
    
    for (const yest of yesterdayResult.rows) {
      if (!todayMap.has(yest.storeId)) {
        combined.push(yest);
      }
    }
    
    res.json(combined);
  } catch (error) {
    console.error('Error fetching store operations status:', error);
    res.json([]);
  }
});

app.post('/api/store-operations/open', async (req, res) => {
  try {
    const { storeId, openedBy, openedByName, openingCash, notes } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    const businessResult = await pool.query('SELECT business_id FROM business_entities LIMIT 1');
    const businessId = businessResult.rows[0]?.business_id;
    
    const existing = await pool.query(
      'SELECT * FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2',
      [storeId, today]
    );
    
    if (existing.rows.length > 0) {
      const record = existing.rows[0];
      if (record.opened_at) {
        return res.status(400).json({ 
          error: 'Store already opened today', 
          message: 'This store has already been opened today. Each store can only be opened once per day.'
        });
      }
      await pool.query(`
        UPDATE store_daily_operations 
        SET opened_at = $1, opening_notes = $2, total_cash_collected = $3, status = 'opened', updated_at = $1, opening_responsibility_accepted = true
        WHERE store_id = $4 AND operation_date = $5
      `, [now, notes || '', openingCash || 0, storeId, today]);
    } else {
      await pool.query(`
        INSERT INTO store_daily_operations (store_id, business_id, operation_date, opened_at, opening_notes, total_cash_collected, status, opening_responsibility_accepted)
        VALUES ($1, $2, $3, $4, $5, $6, 'opened', true)
      `, [storeId, businessId, today, now, notes || '', openingCash || 0]);
    }
    
    res.json({ success: true, message: 'Store opened successfully' });
  } catch (error) {
    console.error('Error opening store:', error);
    res.status(500).json({ error: 'Failed to open store' });
  }
});

app.post('/api/store-operations/close', async (req, res) => {
  try {
    const { storeId, closedBy, closedByName, closingCash, notes } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    
    const existing = await pool.query(
      'SELECT * FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2',
      [storeId, today]
    );
    
    if (existing.rows.length === 0 || !existing.rows[0].opened_at) {
      return res.status(400).json({ 
        error: 'Store not opened', 
        message: 'Cannot close a store that has not been opened today.'
      });
    }
    
    if (existing.rows[0].closed_at) {
      return res.status(400).json({ 
        error: 'Store already closed today', 
        message: 'This store has already been closed today. Each store can only be closed once per day.'
      });
    }
    
    const { closingResponsibility } = req.body;
    
    if (!closingResponsibility) {
      return res.status(400).json({ 
        error: 'Responsibility not accepted', 
        message: 'You must accept responsibility for the close out balance.'
      });
    }
    
    await pool.query(`
      UPDATE store_daily_operations 
      SET closed_at = $1, closing_notes = $2, status = 'closed', updated_at = $1,
          actual_closing_balance = $5, closing_responsibility_accepted = $6
      WHERE store_id = $3 AND operation_date = $4
    `, [now, notes || '', storeId, today, closingCash || 0, closingResponsibility === true]);
    
    res.json({ success: true, message: 'Store closed successfully' });
  } catch (error) {
    console.error('Error closing store:', error);
    res.status(500).json({ error: 'Failed to close store' });
  }
});

app.get('/api/store-operations/expected-balance/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const today = new Date().toISOString().split('T')[0];
    
    const opsResult = await pool.query(
      'SELECT total_cash_collected FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2',
      [storeId, today]
    );
    
    const openingCash = parseFloat(opsResult.rows[0]?.total_cash_collected || 0);
    
    const cashResult = await pool.query(`
      SELECT COALESCE(SUM(
        CASE WHEN payment_method = 'cash' THEN total_amount ELSE 0 END
      ), 0) as total_cash
      FROM service_history
      WHERE store_id = $1 AND DATE(end_time) = $2
    `, [storeId, today]);
    
    const todayCash = parseFloat(cashResult.rows[0]?.total_cash || 0);
    const expectedBalance = openingCash + todayCash;
    
    res.json({ expectedBalance, openingCash, todayCash });
  } catch (error) {
    console.error('Error calculating expected balance:', error);
    res.json({ expectedBalance: 0, openingCash: 0, todayCash: 0 });
  }
});

app.patch('/api/store-operations/update-cash', async (req, res) => {
  try {
    const { storeId, openingCash } = req.body;
    const today = new Date().toISOString().split('T')[0];
    
    await pool.query(`
      UPDATE store_daily_operations 
      SET total_cash_collected = $1, updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $2 AND operation_date = $3
    `, [openingCash || 0, storeId, today]);
    
    res.json({ success: true, message: 'Opening cash updated' });
  } catch (error) {
    console.error('Error updating opening cash:', error);
    res.status(500).json({ error: 'Failed to update opening cash' });
  }
});

// Health check endpoint that doesn't require database
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'salonmate-api',
      version: '1.0.0'
    }
  });
});

// SPA fallback for production
if (isProduction) {
  app.get('/{*path}', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/index.html'));
  });
}

// Error handling middleware (must be after all routes)
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
  console.log(`Environment: ${isProduction ? 'production' : 'development'}`);
});
