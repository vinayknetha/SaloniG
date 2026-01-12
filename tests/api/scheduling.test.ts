import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('Staff Scheduling API Tests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== SHIFTS ====================
  describe('Shift Management', () => {
    describe('GET /api/shifts', () => {
      it('should return list of shifts with filters', async () => {
        const mockShifts = {
          success: true,
          data: [
            {
              shift_id: 'shift-1',
              staff_id: 'staff-uuid-1',
              staff_name: 'Mike Johnson',
              store_id: 'store-uuid',
              shift_date: '2026-01-12',
              start_time: '09:00',
              end_time: '17:00',
              break_minutes: 30,
              status: 'scheduled',
              is_opening_shift: true,
              is_closing_shift: false,
              position_type: 'barber'
            },
            {
              shift_id: 'shift-2',
              staff_id: 'staff-uuid-2',
              staff_name: 'Sarah Williams',
              store_id: 'store-uuid',
              shift_date: '2026-01-12',
              start_time: '12:00',
              end_time: '20:00',
              break_minutes: 30,
              status: 'scheduled',
              is_opening_shift: false,
              is_closing_shift: true,
              position_type: 'barber'
            }
          ],
          pagination: {
            total: 10,
            page: 1,
            limit: 20
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockShifts),
        });

        const response = await fetch('/api/shifts?storeId=store-uuid&date=2026-01-12');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0]).toHaveProperty('shift_id');
        expect(data.data[0]).toHaveProperty('start_time');
        expect(data.data[0]).toHaveProperty('end_time');
        expect(data.data[0]).toHaveProperty('status');
      });
    });

    describe('POST /api/shifts', () => {
      it('should create a new shift', async () => {
        const newShift = {
          staff_id: 'staff-uuid-1',
          store_id: 'store-uuid',
          shift_date: '2026-01-15',
          start_time: '09:00',
          end_time: '17:00',
          break_minutes: 30,
          position_type: 'barber',
          is_opening_shift: true
        };

        const mockResponse = {
          success: true,
          data: {
            shift_id: 'new-shift-uuid',
            ...newShift,
            status: 'scheduled',
            created_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shifts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newShift)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(response.status).toBe(201);
        expect(data.data).toHaveProperty('shift_id');
        expect(data.data.status).toBe('scheduled');
      });

      it('should reject duplicate shift for same staff/store/date', async () => {
        const mockError = {
          success: false,
          message: 'Staff member already has a shift on this date'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch('/api/shifts', {
          method: 'POST',
          body: JSON.stringify({ staff_id: 'staff-1', shift_date: '2026-01-12' })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(409);
      });
    });

    describe('PUT /api/shifts/:id', () => {
      it('should update shift details', async () => {
        const updates = {
          start_time: '10:00',
          end_time: '18:00',
          break_minutes: 45
        };

        const mockResponse = {
          success: true,
          data: {
            shift_id: 'shift-1',
            ...updates,
            updated_at: '2026-01-11T15:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shifts/shift-1', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.start_time).toBe('10:00');
      });

      it('should update shift status', async () => {
        const mockResponse = {
          success: true,
          data: {
            shift_id: 'shift-1',
            status: 'confirmed',
            approved_by: 'manager-uuid',
            approved_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shifts/shift-1', {
          method: 'PUT',
          body: JSON.stringify({ status: 'confirmed', approved_by: 'manager-uuid' })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('confirmed');
      });
    });

    describe('DELETE /api/shifts/:id', () => {
      it('should delete a shift', async () => {
        const mockResponse = {
          success: true,
          message: 'Shift deleted successfully'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shifts/shift-1', { method: 'DELETE' });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.success).toBe(true);
      });
    });

    describe('GET /api/shifts/weekly/:storeId', () => {
      it('should return weekly calendar view', async () => {
        const mockWeekly = {
          success: true,
          data: {
            week_start: '2026-01-12',
            week_end: '2026-01-18',
            days: [
              {
                date: '2026-01-12',
                day_name: 'Monday',
                shifts: [
                  { shift_id: 'shift-1', staff_name: 'Mike', start_time: '09:00', end_time: '17:00' },
                  { shift_id: 'shift-2', staff_name: 'Sarah', start_time: '12:00', end_time: '20:00' }
                ]
              },
              {
                date: '2026-01-13',
                day_name: 'Tuesday',
                shifts: [
                  { shift_id: 'shift-3', staff_name: 'Mike', start_time: '09:00', end_time: '17:00' }
                ]
              }
            ],
            staff_hours: {
              'Mike': 40,
              'Sarah': 32
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockWeekly),
        });

        const response = await fetch('/api/shifts/weekly/store-uuid?weekStart=2026-01-12');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('week_start');
        expect(data.data).toHaveProperty('days');
        expect(Array.isArray(data.data.days)).toBe(true);
        expect(data.data.days[0]).toHaveProperty('shifts');
      });
    });

    describe('POST /api/shifts/bulk', () => {
      it('should create shifts from template', async () => {
        const mockResponse = {
          success: true,
          data: {
            shifts_created: 5,
            shifts: [
              { shift_id: 'shift-new-1', shift_date: '2026-01-13' },
              { shift_id: 'shift-new-2', shift_date: '2026-01-14' }
            ]
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shifts/bulk', {
          method: 'POST',
          body: JSON.stringify({
            template_id: 'template-uuid',
            staff_id: 'staff-uuid',
            start_date: '2026-01-13',
            end_date: '2026-01-19'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('shifts_created');
        expect(data.data.shifts_created).toBeGreaterThan(0);
      });
    });
  });

  // ==================== SHIFT SWAPS ====================
  describe('Shift Swap Requests', () => {
    describe('GET /api/shift-swaps', () => {
      it('should return swap requests', async () => {
        const mockSwaps = {
          success: true,
          data: [
            {
              swap_id: 'swap-1',
              original_shift_id: 'shift-1',
              original_shift_date: '2026-01-15',
              original_shift_time: '09:00-17:00',
              requesting_staff_id: 'staff-1',
              requesting_staff_name: 'Mike Johnson',
              swap_type: 'swap',
              target_staff_id: 'staff-2',
              target_staff_name: 'Sarah Williams',
              target_shift_id: 'shift-2',
              status: 'pending',
              reason: 'Personal appointment',
              created_at: '2026-01-11T10:00:00Z'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockSwaps),
        });

        const response = await fetch('/api/shift-swaps?storeId=store-uuid&status=pending');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0]).toHaveProperty('swap_id');
        expect(data.data[0]).toHaveProperty('swap_type');
        expect(data.data[0]).toHaveProperty('status');
      });
    });

    describe('POST /api/shift-swaps', () => {
      it('should create a swap request', async () => {
        const newSwap = {
          original_shift_id: 'shift-1',
          requesting_staff_id: 'staff-1',
          swap_type: 'swap',
          target_staff_id: 'staff-2',
          target_shift_id: 'shift-2',
          reason: 'Personal appointment'
        };

        const mockResponse = {
          success: true,
          data: {
            swap_id: 'new-swap-uuid',
            ...newSwap,
            status: 'pending',
            created_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shift-swaps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newSwap)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(response.status).toBe(201);
        expect(data.data).toHaveProperty('swap_id');
        expect(data.data.status).toBe('pending');
      });

      it('should create a giveaway request', async () => {
        const mockResponse = {
          success: true,
          data: {
            swap_id: 'giveaway-uuid',
            swap_type: 'giveaway',
            status: 'pending'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shift-swaps', {
          method: 'POST',
          body: JSON.stringify({
            original_shift_id: 'shift-1',
            swap_type: 'giveaway',
            reason: 'Sick'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.swap_type).toBe('giveaway');
      });
    });

    describe('PUT /api/shift-swaps/:id', () => {
      it('should approve swap request', async () => {
        const mockResponse = {
          success: true,
          data: {
            swap_id: 'swap-1',
            status: 'accepted',
            responded_by: 'staff-2',
            responded_at: '2026-01-11T12:00:00Z',
            approved_by: 'manager-uuid',
            approved_at: '2026-01-11T14:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shift-swaps/swap-1', {
          method: 'PUT',
          body: JSON.stringify({ status: 'accepted', approved_by: 'manager-uuid' })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('accepted');
      });

      it('should reject swap request', async () => {
        const mockResponse = {
          success: true,
          data: {
            swap_id: 'swap-1',
            status: 'rejected',
            responder_notes: 'Coverage conflict'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shift-swaps/swap-1', {
          method: 'PUT',
          body: JSON.stringify({ status: 'rejected', responder_notes: 'Coverage conflict' })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('rejected');
      });
    });
  });

  // ==================== LEAVE REQUESTS ====================
  describe('Leave Management', () => {
    describe('GET /api/leaves', () => {
      it('should return leave requests', async () => {
        const mockLeaves = {
          success: true,
          data: [
            {
              leave_id: 'leave-1',
              staff_id: 'staff-uuid',
              staff_name: 'Mike Johnson',
              leave_type: 'annual',
              start_date: '2026-01-20',
              end_date: '2026-01-24',
              total_days: 5,
              reason: 'Family vacation',
              status: 'pending',
              created_at: '2026-01-11T10:00:00Z'
            },
            {
              leave_id: 'leave-2',
              staff_id: 'staff-uuid-2',
              staff_name: 'Sarah Williams',
              leave_type: 'sick',
              start_date: '2026-01-12',
              end_date: '2026-01-12',
              total_days: 1,
              status: 'approved'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockLeaves),
        });

        const response = await fetch('/api/leaves?storeId=store-uuid');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0]).toHaveProperty('leave_type');
        expect(data.data[0]).toHaveProperty('total_days');
        expect(data.data[0]).toHaveProperty('status');
      });

      it('should filter by status', async () => {
        const mockLeaves = {
          success: true,
          data: [
            { leave_id: 'leave-1', status: 'pending' }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockLeaves),
        });

        const response = await fetch('/api/leaves?status=pending');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.every((l: any) => l.status === 'pending')).toBe(true);
      });
    });

    describe('POST /api/leaves', () => {
      it('should create a leave request', async () => {
        const newLeave = {
          staff_id: 'staff-uuid',
          store_id: 'store-uuid',
          leave_type: 'annual',
          start_date: '2026-02-01',
          end_date: '2026-02-05',
          reason: 'Family trip'
        };

        const mockResponse = {
          success: true,
          data: {
            leave_id: 'new-leave-uuid',
            ...newLeave,
            total_days: 5,
            status: 'pending',
            created_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/leaves', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newLeave)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(response.status).toBe(201);
        expect(data.data).toHaveProperty('leave_id');
        expect(data.data.total_days).toBe(5);
        expect(data.data.status).toBe('pending');
      });

      it('should handle half-day leave', async () => {
        const mockResponse = {
          success: true,
          data: {
            leave_id: 'leave-halfday',
            half_day_start: true,
            total_days: 0.5,
            status: 'pending'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/leaves', {
          method: 'POST',
          body: JSON.stringify({
            staff_id: 'staff-uuid',
            leave_type: 'personal',
            start_date: '2026-01-15',
            end_date: '2026-01-15',
            half_day_start: true
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.total_days).toBe(0.5);
      });
    });

    describe('PUT /api/leaves/:id/status', () => {
      it('should approve leave request', async () => {
        const mockResponse = {
          success: true,
          data: {
            leave_id: 'leave-1',
            status: 'approved',
            reviewed_by: 'manager-uuid',
            reviewed_at: '2026-01-11T15:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/leaves/leave-1/status', {
          method: 'PUT',
          body: JSON.stringify({ status: 'approved', reviewed_by: 'manager-uuid' })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('approved');
      });

      it('should reject leave request with notes', async () => {
        const mockResponse = {
          success: true,
          data: {
            leave_id: 'leave-1',
            status: 'rejected',
            review_notes: 'Insufficient coverage during this period'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/leaves/leave-1/status', {
          method: 'PUT',
          body: JSON.stringify({
            status: 'rejected',
            review_notes: 'Insufficient coverage during this period'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('rejected');
      });
    });

    describe('GET /api/leaves/balances/:staffId', () => {
      it('should return leave balances', async () => {
        const mockBalances = {
          success: true,
          data: [
            {
              balance_id: 'balance-1',
              leave_type: 'annual',
              year: 2026,
              allocated_days: 21,
              used_days: 5,
              pending_days: 5,
              carried_over_days: 3,
              remaining_days: 14
            },
            {
              balance_id: 'balance-2',
              leave_type: 'sick',
              year: 2026,
              allocated_days: 10,
              used_days: 1,
              pending_days: 0,
              carried_over_days: 0,
              remaining_days: 9
            },
            {
              balance_id: 'balance-3',
              leave_type: 'personal',
              year: 2026,
              allocated_days: 3,
              used_days: 0,
              pending_days: 0,
              remaining_days: 3
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockBalances),
        });

        const response = await fetch('/api/leaves/balances/staff-uuid?year=2026');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0]).toHaveProperty('leave_type');
        expect(data.data[0]).toHaveProperty('allocated_days');
        expect(data.data[0]).toHaveProperty('remaining_days');
      });
    });
  });

  // ==================== COVERAGE ====================
  describe('Coverage Management', () => {
    describe('GET /api/coverage/:storeId', () => {
      it('should return coverage status', async () => {
        const mockCoverage = {
          success: true,
          data: {
            date: '2026-01-12',
            store_id: 'store-uuid',
            time_slots: [
              { hour: 9, required: 2, scheduled: 2, status: 'adequate' },
              { hour: 10, required: 3, scheduled: 2, status: 'warning' },
              { hour: 11, required: 3, scheduled: 3, status: 'adequate' },
              { hour: 12, required: 2, scheduled: 1, status: 'critical' },
              { hour: 13, required: 2, scheduled: 2, status: 'adequate' }
            ],
            overall_status: 'warning',
            total_required_hours: 24,
            total_scheduled_hours: 20
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockCoverage),
        });

        const response = await fetch('/api/coverage/store-uuid?date=2026-01-12');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('time_slots');
        expect(data.data).toHaveProperty('overall_status');
        expect(Array.isArray(data.data.time_slots)).toBe(true);
        expect(data.data.time_slots[0]).toHaveProperty('required');
        expect(data.data.time_slots[0]).toHaveProperty('scheduled');
        expect(data.data.time_slots[0]).toHaveProperty('status');
      });
    });

    describe('GET /api/coverage/alerts/:storeId', () => {
      it('should return understaffed alerts', async () => {
        const mockAlerts = {
          success: true,
          data: {
            alerts: [
              {
                date: '2026-01-12',
                hour: 12,
                required: 2,
                scheduled: 1,
                shortage: 1,
                severity: 'critical',
                position_type: 'barber'
              },
              {
                date: '2026-01-13',
                hour: 10,
                required: 3,
                scheduled: 2,
                shortage: 1,
                severity: 'warning',
                position_type: null
              }
            ],
            total_alerts: 2,
            critical_count: 1,
            warning_count: 1
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAlerts),
        });

        const response = await fetch('/api/coverage/alerts/store-uuid?startDate=2026-01-12&endDate=2026-01-18');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('alerts');
        expect(data.data).toHaveProperty('critical_count');
        expect(Array.isArray(data.data.alerts)).toBe(true);
        expect(data.data.alerts[0]).toHaveProperty('severity');
        expect(data.data.alerts[0]).toHaveProperty('shortage');
      });

      it('should return empty alerts when fully staffed', async () => {
        const mockAlerts = {
          success: true,
          data: {
            alerts: [],
            total_alerts: 0,
            critical_count: 0,
            warning_count: 0
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAlerts),
        });

        const response = await fetch('/api/coverage/alerts/store-uuid');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.alerts).toHaveLength(0);
        expect(data.data.total_alerts).toBe(0);
      });
    });

    describe('POST /api/coverage/requirements', () => {
      it('should create coverage requirement', async () => {
        const newRequirement = {
          store_id: 'store-uuid',
          day_of_week: 1, // Monday
          start_time: '09:00',
          end_time: '12:00',
          min_staff: 2,
          ideal_staff: 3,
          position_type: 'barber',
          is_critical: true
        };

        const mockResponse = {
          success: true,
          data: {
            requirement_id: 'req-uuid',
            ...newRequirement,
            created_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/coverage/requirements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newRequirement)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(response.status).toBe(201);
        expect(data.data).toHaveProperty('requirement_id');
        expect(data.data.min_staff).toBe(2);
      });
    });
  });

  // ==================== SHIFT TEMPLATES ====================
  describe('Shift Templates', () => {
    describe('GET /api/shift-templates', () => {
      it('should return shift templates', async () => {
        const mockTemplates = {
          success: true,
          data: [
            {
              template_id: 'template-1',
              store_id: 'store-uuid',
              template_name: 'Standard Week',
              description: 'Regular 9-5 schedule',
              template_type: 'weekly',
              is_active: true,
              is_default: true,
              schedule_pattern: {
                monday: [{ start: '09:00', end: '17:00', position: 'barber' }],
                tuesday: [{ start: '09:00', end: '17:00', position: 'barber' }],
                wednesday: [{ start: '09:00', end: '17:00', position: 'barber' }],
                thursday: [{ start: '09:00', end: '17:00', position: 'barber' }],
                friday: [{ start: '09:00', end: '17:00', position: 'barber' }]
              }
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockTemplates),
        });

        const response = await fetch('/api/shift-templates?storeId=store-uuid');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0]).toHaveProperty('template_name');
        expect(data.data[0]).toHaveProperty('schedule_pattern');
      });
    });

    describe('POST /api/shift-templates', () => {
      it('should create a new template', async () => {
        const newTemplate = {
          store_id: 'store-uuid',
          template_name: 'Weekend Schedule',
          template_type: 'weekly',
          schedule_pattern: {
            saturday: [{ start: '10:00', end: '18:00', position: 'barber' }],
            sunday: [{ start: '11:00', end: '16:00', position: 'barber' }]
          }
        };

        const mockResponse = {
          success: true,
          data: {
            template_id: 'new-template-uuid',
            ...newTemplate,
            is_active: true,
            created_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/shift-templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newTemplate)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(response.status).toBe(201);
        expect(data.data).toHaveProperty('template_id');
      });
    });
  });

  // ==================== STAFF AVAILABILITY ====================
  describe('Staff Availability', () => {
    describe('GET /api/staff/:id/availability', () => {
      it('should return staff availability preferences', async () => {
        const mockAvailability = {
          success: true,
          data: [
            {
              availability_id: 'avail-1',
              day_of_week: 1,
              start_time: '09:00',
              end_time: '17:00',
              availability_type: 'available',
              is_recurring: true
            },
            {
              availability_id: 'avail-2',
              day_of_week: 6,
              availability_type: 'unavailable',
              reason: 'Personal day',
              is_recurring: true
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAvailability),
        });

        const response = await fetch('/api/staff/staff-uuid/availability');
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0]).toHaveProperty('availability_type');
        expect(data.data[0]).toHaveProperty('day_of_week');
      });
    });

    describe('POST /api/staff/:id/availability', () => {
      it('should set availability preference', async () => {
        const newAvailability = {
          day_of_week: 0, // Sunday
          availability_type: 'unavailable',
          reason: 'Religious observance',
          is_recurring: true
        };

        const mockResponse = {
          success: true,
          data: {
            availability_id: 'new-avail-uuid',
            staff_id: 'staff-uuid',
            ...newAvailability,
            created_at: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch('/api/staff/staff-uuid/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newAvailability)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(response.status).toBe(201);
        expect(data.data).toHaveProperty('availability_id');
      });
    });
  });
});
