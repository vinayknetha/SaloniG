import { Pool } from 'pg';

// Types
interface RecurringSeries {
  seriesId: string;
  storeId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  preferredStaffId?: string;
  recurrenceType: 'weekly' | 'biweekly' | 'monthly' | 'custom';
  recurrenceInterval: number;
  recurrenceDaysOfWeek?: string[];
  dayOfMonth?: number;
  startDate: string;
  appointmentTime: string;
  durationMinutes: number;
  endType: 'never' | 'after_occurrences' | 'on_date';
  endDate?: string;
  maxOccurrences?: number;
  occurrencesCreated: number;
  services?: ServiceItem[];
  estimatedAmount?: number;
  autoCreateDaysAhead: number;
  lastGeneratedDate?: string;
  status: 'active' | 'paused' | 'cancelled' | 'completed';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface ServiceItem {
  serviceId?: string;
  serviceName: string;
  price?: number;
  duration?: number;
}

interface CreateSeriesInput {
  storeId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  preferredStaffId?: string;
  recurrenceType: 'weekly' | 'biweekly' | 'monthly' | 'custom';
  recurrenceInterval?: number;
  recurrenceDaysOfWeek?: string[];
  dayOfMonth?: number;
  startDate: string;
  appointmentTime: string;
  durationMinutes?: number;
  endType?: 'never' | 'after_occurrences' | 'on_date';
  endDate?: string;
  maxOccurrences?: number;
  services?: ServiceItem[];
  estimatedAmount?: number;
  autoCreateDaysAhead?: number;
  notes?: string;
  createdBy?: string;
}

interface GeneratedAppointment {
  appointmentDate: string;
  appointmentTime: string;
  occurrenceNumber: number;
  hasConflict?: boolean;
  conflictDetails?: string;
}

interface ConflictResult {
  date: string;
  hasConflict: boolean;
  conflicts: Array<{
    appointmentId: string;
    customerName: string;
    time: string;
    staffName?: string;
  }>;
}

interface ExceptionInput {
  seriesId: string;
  exceptionDate: string;
  exceptionType: 'skip' | 'modify' | 'cancel';
  newDate?: string;
  newTime?: string;
  newStaffId?: string;
  newDuration?: number;
  reason?: string;
  createdBy?: string;
}

// Day name to number mapping
const DAY_NAMES: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6
};

const DAY_NUMBERS: Record<number, string> = {
  0: 'sunday',
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday'
};

export class RecurringAppointmentService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Create a new recurring series
   */
  async createSeries(input: CreateSeriesInput): Promise<RecurringSeries> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const result = await client.query(`
        INSERT INTO recurring_series (
          store_id, customer_name, customer_phone, customer_email,
          preferred_staff_id, recurrence_type, recurrence_interval,
          recurrence_days_of_week, day_of_month, start_date, appointment_time,
          duration_minutes, end_type, end_date, max_occurrences,
          services, estimated_amount, auto_create_days_ahead, notes, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
        RETURNING *
      `, [
        input.storeId,
        input.customerName,
        input.customerPhone,
        input.customerEmail,
        input.preferredStaffId,
        input.recurrenceType,
        input.recurrenceInterval || 1,
        input.recurrenceDaysOfWeek ? JSON.stringify(input.recurrenceDaysOfWeek) : null,
        input.dayOfMonth,
        input.startDate,
        input.appointmentTime,
        input.durationMinutes || 60,
        input.endType || 'never',
        input.endDate,
        input.maxOccurrences,
        input.services ? JSON.stringify(input.services) : null,
        input.estimatedAmount,
        input.autoCreateDaysAhead || 30,
        input.notes,
        input.createdBy
      ]);

      const series = this.mapSeriesRow(result.rows[0]);

      // Generate initial occurrences
      const initialCount = Math.min(
        series.autoCreateDaysAhead / 7, // Roughly 1 per week
        input.maxOccurrences || 10,
        10
      );

      await this.generateOccurrencesInternal(client, series, initialCount);

      await client.query('COMMIT');

      // Return fresh series data
      return this.getSeriesById(series.seriesId) as Promise<RecurringSeries>;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get a recurring series by ID
   */
  async getSeriesById(seriesId: string): Promise<RecurringSeries | null> {
    const result = await this.pool.query(`
      SELECT * FROM recurring_series WHERE series_id = $1
    `, [seriesId]);

    if (result.rows.length === 0) return null;
    return this.mapSeriesRow(result.rows[0]);
  }

  /**
   * Get all series for a store
   */
  async getSeriesByStore(
    storeId: string,
    options: {
      status?: string;
      staffId?: string;
      customerPhone?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ series: RecurringSeries[]; total: number }> {
    let query = `
      SELECT * FROM recurring_series
      WHERE store_id = $1
    `;
    const countQuery = `
      SELECT COUNT(*) FROM recurring_series
      WHERE store_id = $1
    `;
    const params: any[] = [storeId];
    let paramIndex = 2;

    if (options.status) {
      query += ` AND status = $${paramIndex}`;
      params.push(options.status);
      paramIndex++;
    }

    if (options.staffId) {
      query += ` AND preferred_staff_id = $${paramIndex}`;
      params.push(options.staffId);
      paramIndex++;
    }

    if (options.customerPhone) {
      query += ` AND customer_phone = $${paramIndex}`;
      params.push(options.customerPhone);
      paramIndex++;
    }

    // Get total count
    const countResult = await this.pool.query(countQuery, params.slice(0, paramIndex - 1));
    const total = parseInt(countResult.rows[0].count, 10);

    // Add pagination
    query += ' ORDER BY created_at DESC';
    if (options.limit) {
      query += ` LIMIT $${paramIndex}`;
      params.push(options.limit);
      paramIndex++;
    }
    if (options.offset) {
      query += ` OFFSET $${paramIndex}`;
      params.push(options.offset);
    }

    const result = await this.pool.query(query, params);

    return {
      series: result.rows.map(row => this.mapSeriesRow(row)),
      total
    };
  }

  /**
   * Update a recurring series
   */
  async updateSeries(
    seriesId: string,
    updates: Partial<{
      preferredStaffId: string | null;
      appointmentTime: string;
      durationMinutes: number;
      endType: string;
      endDate: string | null;
      maxOccurrences: number | null;
      services: ServiceItem[];
      estimatedAmount: number;
      autoCreateDaysAhead: number;
      notes: string | null;
      status: string;
    }>
  ): Promise<RecurringSeries | null> {
    const setClauses: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    const fieldMap: Record<string, string> = {
      preferredStaffId: 'preferred_staff_id',
      appointmentTime: 'appointment_time',
      durationMinutes: 'duration_minutes',
      endType: 'end_type',
      endDate: 'end_date',
      maxOccurrences: 'max_occurrences',
      services: 'services',
      estimatedAmount: 'estimated_amount',
      autoCreateDaysAhead: 'auto_create_days_ahead',
      notes: 'notes',
      status: 'status'
    };

    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined && fieldMap[key]) {
        setClauses.push(`${fieldMap[key]} = $${paramIndex}`);
        params.push(key === 'services' ? JSON.stringify(value) : value);
        paramIndex++;
      }
    }

    if (setClauses.length === 0) {
      return this.getSeriesById(seriesId);
    }

    params.push(seriesId);

    const result = await this.pool.query(`
      UPDATE recurring_series
      SET ${setClauses.join(', ')}
      WHERE series_id = $${paramIndex}
      RETURNING *
    `, params);

    if (result.rows.length === 0) return null;
    return this.mapSeriesRow(result.rows[0]);
  }

  /**
   * Cancel a recurring series
   */
  async cancelSeries(seriesId: string, reason?: string): Promise<boolean> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      // Update series status
      await client.query(`
        UPDATE recurring_series
        SET status = 'cancelled', cancellation_reason = $2
        WHERE series_id = $1
      `, [seriesId, reason]);

      // Cancel all future pending appointments
      await client.query(`
        UPDATE appointments
        SET status = 'cancelled', notes = COALESCE(notes || ' | ', '') || 'Series cancelled'
        WHERE series_id = $1
          AND appointment_date >= CURRENT_DATE
          AND status IN ('pending', 'confirmed')
      `, [seriesId]);

      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Calculate next occurrence dates based on recurrence pattern
   */
  calculateNextDates(
    recurrenceType: string,
    recurrenceInterval: number,
    recurrenceDaysOfWeek: string[] | undefined,
    dayOfMonth: number | undefined,
    startDate: string,
    count: number,
    endDate?: string
  ): string[] {
    const dates: string[] = [];
    let currentDate = new Date(startDate + 'T00:00:00');
    const endDateObj = endDate ? new Date(endDate + 'T00:00:00') : null;

    // Normalize to start of day
    currentDate.setHours(0, 0, 0, 0);

    while (dates.length < count) {
      // Check end date
      if (endDateObj && currentDate > endDateObj) break;

      const dateStr = currentDate.toISOString().split('T')[0];
      const dayName = DAY_NUMBERS[currentDate.getDay()];

      let isValidDate = false;

      switch (recurrenceType) {
        case 'weekly':
        case 'biweekly':
        case 'custom':
          // Check if current day is in the allowed days
          if (recurrenceDaysOfWeek?.includes(dayName)) {
            isValidDate = true;
          }
          break;

        case 'monthly':
          // Check if it's the correct day of month
          if (dayOfMonth && currentDate.getDate() === dayOfMonth) {
            isValidDate = true;
          }
          break;
      }

      if (isValidDate && currentDate >= new Date(startDate + 'T00:00:00')) {
        dates.push(dateStr);
      }

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);

      // For biweekly, skip a week after completing one week
      if (recurrenceType === 'biweekly' && dates.length > 0) {
        const lastDate = new Date(dates[dates.length - 1] + 'T00:00:00');
        const daysSinceStart = Math.floor(
          (currentDate.getTime() - new Date(startDate + 'T00:00:00').getTime()) / (1000 * 60 * 60 * 24)
        );
        const weekNumber = Math.floor(daysSinceStart / 7);
        if (weekNumber % (recurrenceInterval * 2) >= recurrenceInterval) {
          // Skip this week
          continue;
        }
      }

      // Safety check - don't loop forever
      const daysSinceStart = Math.floor(
        (currentDate.getTime() - new Date(startDate + 'T00:00:00').getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSinceStart > 365 * 2) break; // Max 2 years ahead
    }

    return dates;
  }

  /**
   * Generate occurrences for a series
   */
  async generateOccurrences(
    seriesId: string,
    count: number = 10,
    fromDate?: string
  ): Promise<GeneratedAppointment[]> {
    const series = await this.getSeriesById(seriesId);
    if (!series) throw new Error('Series not found');
    if (series.status !== 'active') {
      throw new Error('Cannot generate occurrences for inactive series');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const appointments = await this.generateOccurrencesInternal(client, series, count, fromDate);
      await client.query('COMMIT');
      return appointments;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Internal method to generate occurrences
   */
  private async generateOccurrencesInternal(
    client: any,
    series: RecurringSeries,
    count: number,
    fromDate?: string
  ): Promise<GeneratedAppointment[]> {
    // Get existing occurrence count
    const existingResult = await client.query(`
      SELECT MAX(occurrence_number) as max_occurrence
      FROM appointments
      WHERE series_id = $1
    `, [series.seriesId]);

    const startOccurrence = (existingResult.rows[0].max_occurrence || 0) + 1;

    // Check if we've reached max occurrences
    if (series.maxOccurrences && startOccurrence > series.maxOccurrences) {
      // Mark series as completed
      await client.query(`
        UPDATE recurring_series SET status = 'completed' WHERE series_id = $1
      `, [series.seriesId]);
      return [];
    }

    // Get exceptions for this series
    const exceptionsResult = await client.query(`
      SELECT exception_date, exception_type, new_date, new_time, new_staff_id, new_duration
      FROM recurring_exceptions
      WHERE series_id = $1
    `, [series.seriesId]);

    const exceptions = new Map<string, any>();
    for (const row of exceptionsResult.rows) {
      exceptions.set(row.exception_date, row);
    }

    // Get existing appointment dates to avoid duplicates
    const existingDatesResult = await client.query(`
      SELECT appointment_date FROM appointments WHERE series_id = $1
    `, [series.seriesId]);

    const existingDates = new Set(
      existingDatesResult.rows.map((r: any) => r.appointment_date.toISOString().split('T')[0])
    );

    // Calculate the actual count to generate (considering max occurrences)
    const remainingOccurrences = series.maxOccurrences
      ? series.maxOccurrences - startOccurrence + 1
      : count;
    const actualCount = Math.min(count, remainingOccurrences);

    // Calculate next dates
    const effectiveFromDate = fromDate ||
      series.lastGeneratedDate ||
      series.startDate;

    const dates = this.calculateNextDates(
      series.recurrenceType,
      series.recurrenceInterval,
      series.recurrenceDaysOfWeek,
      series.dayOfMonth,
      effectiveFromDate,
      actualCount * 2, // Generate extra to account for existing/exceptions
      series.endDate
    );

    const appointments: GeneratedAppointment[] = [];
    let occurrenceNumber = startOccurrence;

    for (const date of dates) {
      if (appointments.length >= actualCount) break;
      if (existingDates.has(date)) continue;

      // Check for exceptions
      const exception = exceptions.get(date);
      if (exception?.exception_type === 'skip' || exception?.exception_type === 'cancel') {
        continue;
      }

      // Determine appointment details (may be modified by exception)
      const appointmentDate = exception?.new_date || date;
      const appointmentTime = exception?.new_time || series.appointmentTime;
      const staffId = exception?.new_staff_id || series.preferredStaffId;
      const duration = exception?.new_duration || series.durationMinutes;

      // Generate appointment number
      const appointmentNumber = `REC-${Date.now().toString(36).toUpperCase()}-${occurrenceNumber}`;

      // Create appointment
      await client.query(`
        INSERT INTO appointments (
          store_id, customer_name, customer_phone, customer_email,
          appointment_date, start_time, duration_minutes, appointment_number,
          status, booking_source, staff_id, is_recurring, series_id,
          occurrence_number, is_exception, services, estimated_amount
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      `, [
        series.storeId,
        series.customerName,
        series.customerPhone,
        series.customerEmail,
        appointmentDate,
        appointmentTime,
        duration,
        appointmentNumber,
        'confirmed',
        'recurring',
        staffId,
        true,
        series.seriesId,
        occurrenceNumber,
        !!exception,
        series.services ? JSON.stringify(series.services) : null,
        series.estimatedAmount
      ]);

      appointments.push({
        appointmentDate,
        appointmentTime,
        occurrenceNumber
      });

      occurrenceNumber++;
      existingDates.add(appointmentDate);
    }

    // Update series metadata
    if (appointments.length > 0) {
      const lastDate = appointments[appointments.length - 1].appointmentDate;
      await client.query(`
        UPDATE recurring_series
        SET occurrences_created = occurrences_created + $2,
            last_generated_date = $3
        WHERE series_id = $1
      `, [series.seriesId, appointments.length, lastDate]);
    }

    return appointments;
  }

  /**
   * Check for conflicts on given dates/times
   */
  async checkConflicts(
    storeId: string,
    staffId: string | undefined,
    dates: string[],
    time: string,
    durationMinutes: number
  ): Promise<ConflictResult[]> {
    const results: ConflictResult[] = [];

    for (const date of dates) {
      let query = `
        SELECT
          appointment_id as "appointmentId",
          customer_name as "customerName",
          start_time as "time",
          staff_id as "staffId"
        FROM appointments
        WHERE store_id = $1
          AND appointment_date = $2
          AND status NOT IN ('cancelled', 'completed', 'no_show')
      `;
      const params: any[] = [storeId, date];

      // Check time overlap
      query += `
        AND (
          (start_time <= $3 AND start_time + (duration_minutes || ' minutes')::interval > $3::time)
          OR
          (start_time < ($3::time + ($4 || ' minutes')::interval) AND start_time >= $3::time)
        )
      `;
      params.push(time, durationMinutes);

      // If staff specified, only check that staff's appointments
      if (staffId) {
        query += ` AND staff_id = $5`;
        params.push(staffId);
      }

      const result = await this.pool.query(query, params);

      results.push({
        date,
        hasConflict: result.rows.length > 0,
        conflicts: result.rows
      });
    }

    return results;
  }

  /**
   * Add an exception to a series
   */
  async addException(input: ExceptionInput): Promise<string> {
    const result = await this.pool.query(`
      INSERT INTO recurring_exceptions (
        series_id, exception_date, exception_type,
        new_date, new_time, new_staff_id, new_duration, reason, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (series_id, exception_date) DO UPDATE SET
        exception_type = EXCLUDED.exception_type,
        new_date = EXCLUDED.new_date,
        new_time = EXCLUDED.new_time,
        new_staff_id = EXCLUDED.new_staff_id,
        new_duration = EXCLUDED.new_duration,
        reason = EXCLUDED.reason
      RETURNING exception_id
    `, [
      input.seriesId,
      input.exceptionDate,
      input.exceptionType,
      input.newDate,
      input.newTime,
      input.newStaffId,
      input.newDuration,
      input.reason,
      input.createdBy
    ]);

    // If skipping, cancel any existing appointment on that date
    if (input.exceptionType === 'skip' || input.exceptionType === 'cancel') {
      await this.pool.query(`
        UPDATE appointments
        SET status = 'cancelled', notes = COALESCE(notes || ' | ', '') || $3
        WHERE series_id = $1
          AND appointment_date = $2
          AND status IN ('pending', 'confirmed')
      `, [input.seriesId, input.exceptionDate, input.reason || 'Occurrence skipped']);
    }

    return result.rows[0].exception_id;
  }

  /**
   * Skip a single occurrence
   */
  async skipOccurrence(appointmentId: string, reason?: string): Promise<boolean> {
    // Get appointment details
    const apptResult = await this.pool.query(`
      SELECT series_id, appointment_date
      FROM appointments
      WHERE appointment_id = $1 AND is_recurring = true
    `, [appointmentId]);

    if (apptResult.rows.length === 0) {
      throw new Error('Recurring appointment not found');
    }

    const { series_id, appointment_date } = apptResult.rows[0];

    // Add exception
    await this.addException({
      seriesId: series_id,
      exceptionDate: appointment_date.toISOString().split('T')[0],
      exceptionType: 'skip',
      reason
    });

    return true;
  }

  /**
   * Get series occurrences (appointments)
   */
  async getSeriesOccurrences(
    seriesId: string,
    options: { includeCompleted?: boolean; limit?: number } = {}
  ): Promise<any[]> {
    let query = `
      SELECT
        appointment_id as "appointmentId",
        appointment_date as "appointmentDate",
        start_time as "startTime",
        duration_minutes as "durationMinutes",
        status,
        occurrence_number as "occurrenceNumber",
        is_exception as "isException",
        staff_id as "staffId"
      FROM appointments
      WHERE series_id = $1
    `;
    const params: any[] = [seriesId];

    if (!options.includeCompleted) {
      query += ` AND status NOT IN ('cancelled', 'no_show')`;
    }

    query += ' ORDER BY appointment_date ASC';

    if (options.limit) {
      query += ` LIMIT $2`;
      params.push(options.limit);
    }

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  /**
   * Process auto-creation for all active series
   * This should be called by a cron job
   */
  async processAutoCreation(): Promise<{ processed: number; created: number }> {
    // Get active series that need generation
    const seriesResult = await this.pool.query(`
      SELECT series_id
      FROM recurring_series
      WHERE status = 'active'
        AND (
          last_generated_date IS NULL
          OR last_generated_date < CURRENT_DATE + (auto_create_days_ahead || ' days')::interval
        )
    `);

    let processed = 0;
    let created = 0;

    for (const row of seriesResult.rows) {
      try {
        const appointments = await this.generateOccurrences(row.series_id, 5);
        created += appointments.length;
        processed++;
      } catch (error) {
        console.error(`Error generating occurrences for series ${row.series_id}:`, error);
      }
    }

    return { processed, created };
  }

  /**
   * Map database row to RecurringSeries
   */
  private mapSeriesRow(row: any): RecurringSeries {
    return {
      seriesId: row.series_id,
      storeId: row.store_id,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      customerEmail: row.customer_email,
      preferredStaffId: row.preferred_staff_id,
      recurrenceType: row.recurrence_type,
      recurrenceInterval: row.recurrence_interval,
      recurrenceDaysOfWeek: row.recurrence_days_of_week,
      dayOfMonth: row.day_of_month,
      startDate: row.start_date?.toISOString?.().split('T')[0] || row.start_date,
      appointmentTime: row.appointment_time,
      durationMinutes: row.duration_minutes,
      endType: row.end_type,
      endDate: row.end_date?.toISOString?.().split('T')[0] || row.end_date,
      maxOccurrences: row.max_occurrences,
      occurrencesCreated: row.occurrences_created,
      services: row.services,
      estimatedAmount: row.estimated_amount ? parseFloat(row.estimated_amount) : undefined,
      autoCreateDaysAhead: row.auto_create_days_ahead,
      lastGeneratedDate: row.last_generated_date?.toISOString?.().split('T')[0] || row.last_generated_date,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}

export default RecurringAppointmentService;
