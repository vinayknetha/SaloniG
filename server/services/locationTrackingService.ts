import { Pool } from 'pg';

interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

interface LocationUpdate {
  staffId: string;
  storeId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  deviceId?: string;
  deviceType?: string;
  batteryLevel?: number;
  isMockLocation?: boolean;
}

interface TrackingSession {
  sessionId: string;
  staffId: string;
  storeId: string;
  startedAt: Date;
  trackingReason: string;
  isPreShift: boolean;
  status: string;
}

interface TrackingEligibility {
  shouldTrack: boolean;
  reason: string;
  trackingType?: 'clock_in' | 'store_opening_duty' | 'none';
  storeId?: string;
  scheduledShiftStart?: Date;
}

interface TrackingConfig {
  geofenceRadiusMeters: number;
  geofenceBufferMeters: number;
  locationUpdateIntervalSeconds: number;
  preShiftTrackingEnabled: boolean;
  preShiftTrackingMinutes: number;
  stopTrackingOnClockOut: boolean;
  stopTrackingOnStoreClose: boolean;
  gracePeriodAfterShiftMinutes: number;
  notifyOnGeofenceExit: boolean;
  violationThresholdMinutes: number;
}

interface GeofenceStatus {
  isWithinGeofence: boolean;
  distanceFromStoreMeters: number;
  storeLocation: GeoCoordinates;
  geofenceRadiusMeters: number;
}

export class LocationTrackingService {
  private pool: Pool;
  private readonly EARTH_RADIUS_METERS = 6371000; // Earth's radius in meters

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Calculate distance between two coordinates using Haversine formula
   */
  calculateDistance(point1: GeoCoordinates, point2: GeoCoordinates): number {
    const lat1Rad = this.toRadians(point1.latitude);
    const lat2Rad = this.toRadians(point2.latitude);
    const deltaLat = this.toRadians(point2.latitude - point1.latitude);
    const deltaLng = this.toRadians(point2.longitude - point1.longitude);

    const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
              Math.cos(lat1Rad) * Math.cos(lat2Rad) *
              Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    return this.EARTH_RADIUS_METERS * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Check if a point is within the geofence of a store
   */
  async checkGeofence(
    employeeLocation: GeoCoordinates,
    storeId: string
  ): Promise<GeofenceStatus> {
    const storeResult = await this.pool.query(`
      SELECT latitude, longitude, geofence_radius_meters
      FROM stores
      WHERE store_id = $1
    `, [storeId]);

    if (storeResult.rows.length === 0) {
      throw new Error('Store not found');
    }

    const store = storeResult.rows[0];
    const storeLocation: GeoCoordinates = {
      latitude: parseFloat(store.latitude),
      longitude: parseFloat(store.longitude)
    };

    // Get config for buffer
    const config = await this.getTrackingConfig(storeId);
    const effectiveRadius = store.geofence_radius_meters + config.geofenceBufferMeters;

    const distance = this.calculateDistance(employeeLocation, storeLocation);
    
    return {
      isWithinGeofence: distance <= effectiveRadius,
      distanceFromStoreMeters: Math.round(distance * 100) / 100,
      storeLocation,
      geofenceRadiusMeters: store.geofence_radius_meters
    };
  }

  /**
   * Get tracking configuration for a store
   */
  async getTrackingConfig(storeId: string): Promise<TrackingConfig> {
    const result = await this.pool.query(`
      SELECT 
        geofence_radius_meters as "geofenceRadiusMeters",
        geofence_buffer_meters as "geofenceBufferMeters",
        location_update_interval_seconds as "locationUpdateIntervalSeconds",
        pre_shift_tracking_enabled as "preShiftTrackingEnabled",
        pre_shift_tracking_minutes as "preShiftTrackingMinutes",
        stop_tracking_on_clock_out as "stopTrackingOnClockOut",
        stop_tracking_on_store_close as "stopTrackingOnStoreClose",
        grace_period_after_shift_minutes as "gracePeriodAfterShiftMinutes",
        notify_on_geofence_exit as "notifyOnGeofenceExit",
        violation_threshold_minutes as "violationThresholdMinutes"
      FROM location_tracking_config
      WHERE store_id = $1 AND is_enabled = TRUE
    `, [storeId]);

    if (result.rows.length > 0) {
      return result.rows[0];
    }

    // Return defaults if no config exists
    return {
      geofenceRadiusMeters: 100,
      geofenceBufferMeters: 20,
      locationUpdateIntervalSeconds: 300,
      preShiftTrackingEnabled: true,
      preShiftTrackingMinutes: 60,
      stopTrackingOnClockOut: true,
      stopTrackingOnStoreClose: true,
      gracePeriodAfterShiftMinutes: 15,
      notifyOnGeofenceExit: true,
      violationThresholdMinutes: 5
    };
  }

  /**
   * Check if employee should be tracked based on clock-in status or store opening duty
   */
  async checkTrackingEligibility(staffId: string): Promise<TrackingEligibility> {
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0=Sunday

    // Check if employee is clocked in
    const clockedInResult = await this.pool.query(`
      SELECT ecr.clock_id, ecr.store_id, ecr.clock_in_time, s.operational_status
      FROM employee_clock_records ecr
      JOIN stores s ON s.store_id = ecr.store_id
      WHERE ecr.staff_id = $1
        AND ecr.status = 'clocked_in'
        AND ecr.clock_in_time IS NOT NULL
        AND ecr.clock_out_time IS NULL
    `, [staffId]);

    if (clockedInResult.rows.length > 0) {
      const record = clockedInResult.rows[0];
      
      // Don't track if store is closed
      if (record.operational_status === 'closed' || record.operational_status === 'permanently_closed') {
        return {
          shouldTrack: false,
          reason: 'Store is closed',
          trackingType: 'none'
        };
      }

      return {
        shouldTrack: true,
        reason: 'Employee is clocked in',
        trackingType: 'clock_in',
        storeId: record.store_id
      };
    }

    // Check if employee has store opening duty today
    const openingDutyResult = await this.pool.query(`
      SELECT 
        sod.store_id,
        sod.pre_shift_tracking_minutes,
        st.default_shift_start,
        s.operational_status,
        s.operating_hours
      FROM store_opening_duties sod
      JOIN staff st ON st.staff_id = sod.staff_id
      JOIN stores s ON s.store_id = sod.store_id
      WHERE sod.staff_id = $1 
        AND sod.day_of_week = $2
        AND sod.is_active = TRUE
        AND (sod.effective_until IS NULL OR sod.effective_until >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date)
        AND sod.effective_from <= (NOW() AT TIME ZONE 'Asia/Kolkata')::date
    `, [staffId, dayOfWeek]);

    if (openingDutyResult.rows.length > 0) {
      const duty = openingDutyResult.rows[0];
      
      // Calculate if we're within pre-shift window
      const preShiftMinutes = duty.pre_shift_tracking_minutes || 60;
      let shiftStart: Date;

      if (duty.default_shift_start) {
        // Use employee's default shift start
        const [hours, minutes] = duty.default_shift_start.split(':').map(Number);
        shiftStart = new Date();
        shiftStart.setHours(hours, minutes, 0, 0);
      } else if (duty.operating_hours) {
        // Use store's operating hours
        const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const dayName = dayNames[dayOfWeek];
        const dayHours = duty.operating_hours[dayName];
        
        if (dayHours && !dayHours.is_closed && dayHours.open) {
          const [hours, minutes] = dayHours.open.split(':').map(Number);
          shiftStart = new Date();
          shiftStart.setHours(hours, minutes, 0, 0);
        } else {
          return {
            shouldTrack: false,
            reason: 'Store is closed today',
            trackingType: 'none'
          };
        }
      } else {
        return {
          shouldTrack: false,
          reason: 'No shift schedule found',
          trackingType: 'none'
        };
      }

      const preShiftStart = new Date(shiftStart.getTime() - preShiftMinutes * 60 * 1000);
      
      // Check if current time is within pre-shift tracking window
      if (now >= preShiftStart && now <= shiftStart) {
        return {
          shouldTrack: true,
          reason: `Pre-shift tracking for store opening duty (${preShiftMinutes} mins before shift)`,
          trackingType: 'store_opening_duty',
          storeId: duty.store_id,
          scheduledShiftStart: shiftStart
        };
      }
    }

    return {
      shouldTrack: false,
      reason: 'Not clocked in and no active store opening duty',
      trackingType: 'none'
    };
  }

  /**
   * Log employee location update
   */
  async logLocation(update: LocationUpdate): Promise<{
    logId: string;
    geofenceStatus: GeofenceStatus;
    violation?: { violationId: string; isNew: boolean };
  }> {
    const employeeLocation: GeoCoordinates = {
      latitude: update.latitude,
      longitude: update.longitude
    };

    // Check geofence status
    const geofenceStatus = await this.checkGeofence(employeeLocation, update.storeId);

    // Get active tracking session
    const sessionResult = await this.pool.query(`
      SELECT session_id FROM employee_tracking_sessions
      WHERE staff_id = $1 AND status = 'active'
      ORDER BY started_at DESC LIMIT 1
    `, [update.staffId]);

    const sessionId = sessionResult.rows[0]?.session_id;

    // Insert location log
    const logResult = await this.pool.query(`
      INSERT INTO employee_location_logs (
        staff_id, store_id, latitude, longitude, accuracy_meters,
        altitude, heading, speed, is_within_geofence, distance_from_store_meters,
        device_id, device_type, battery_level, is_mock_location
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING log_id
    `, [
      update.staffId,
      update.storeId,
      update.latitude,
      update.longitude,
      update.accuracy,
      update.altitude,
      update.heading,
      update.speed,
      geofenceStatus.isWithinGeofence,
      geofenceStatus.distanceFromStoreMeters,
      update.deviceId,
      update.deviceType,
      update.batteryLevel,
      update.isMockLocation || false
    ]);

    // Update session statistics
    if (sessionId) {
      await this.pool.query(`
        UPDATE employee_tracking_sessions
        SET total_locations_logged = total_locations_logged + 1,
            updated_at = CURRENT_TIMESTAMP
        WHERE session_id = $1
      `, [sessionId]);
    }

    // Handle geofence violations
    let violation;
    if (!geofenceStatus.isWithinGeofence) {
      violation = await this.handleGeofenceViolation(
        update.staffId,
        update.storeId,
        sessionId,
        employeeLocation,
        geofenceStatus.distanceFromStoreMeters
      );
    } else {
      // Resolve any active violations
      await this.resolveActiveViolation(
        update.staffId,
        employeeLocation
      );
    }

    return {
      logId: logResult.rows[0].log_id,
      geofenceStatus,
      violation
    };
  }

  /**
   * Handle geofence violation
   */
  private async handleGeofenceViolation(
    staffId: string,
    storeId: string,
    sessionId: string | null,
    location: GeoCoordinates,
    distance: number
  ): Promise<{ violationId: string; isNew: boolean }> {
    // Check for existing active violation
    const existingResult = await this.pool.query(`
      SELECT violation_id FROM geofence_violations
      WHERE staff_id = $1 AND status = 'active'
      ORDER BY started_at DESC LIMIT 1
    `, [staffId]);

    if (existingResult.rows.length > 0) {
      return {
        violationId: existingResult.rows[0].violation_id,
        isNew: false
      };
    }

    // Create new violation
    const result = await this.pool.query(`
      INSERT INTO geofence_violations (
        staff_id, store_id, tracking_session_id,
        started_at, exit_latitude, exit_longitude, exit_distance_meters
      ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4, $5, $6)
      RETURNING violation_id
    `, [staffId, storeId, sessionId, location.latitude, location.longitude, distance]);

    // Also create tracking_anomalies record for the UI to display
    try {
      // Determine severity based on distance
      let severity = 'low';
      if (distance > 1000) severity = 'high';
      else if (distance > 500) severity = 'medium';

      await this.pool.query(`
        INSERT INTO tracking_anomalies (
          staff_id, store_id, tracking_session_id,
          anomaly_type, latitude, longitude, distance_from_store_meters,
          severity, status
        ) VALUES ($1, $2, $3, 'geofence_exit', $4, $5, $6, $7, 'active')
      `, [staffId, storeId, sessionId, location.latitude, location.longitude, distance, severity]);
    } catch (anomalyError) {
      console.error('Error creating tracking anomaly (non-fatal):', anomalyError);
    }

    return {
      violationId: result.rows[0].violation_id,
      isNew: true
    };
  }

  /**
   * Resolve active geofence violation when employee returns
   */
  private async resolveActiveViolation(
    staffId: string,
    location: GeoCoordinates
  ): Promise<void> {
    await this.pool.query(`
      UPDATE geofence_violations
      SET
        ended_at = CURRENT_TIMESTAMP,
        duration_minutes = EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - started_at)) / 60,
        return_latitude = $2,
        return_longitude = $3,
        status = 'resolved'
      WHERE staff_id = $1 AND status = 'active'
    `, [staffId, location.latitude, location.longitude]);

    // Also resolve tracking anomalies
    try {
      await this.pool.query(`
        UPDATE tracking_anomalies
        SET
          resolved_at = CURRENT_TIMESTAMP,
          duration_minutes = EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - detected_at)) / 60,
          status = 'resolved'
        WHERE staff_id = $1 AND status = 'active' AND anomaly_type = 'geofence_exit'
      `, [staffId]);
    } catch (anomalyError) {
      console.error('Error resolving tracking anomaly (non-fatal):', anomalyError);
    }
  }

  /**
   * Start a tracking session
   */
  async startTrackingSession(
    staffId: string,
    storeId: string,
    reason: 'clock_in' | 'store_opening_duty' | 'manual',
    clockRecordId?: string,
    scheduledShiftStart?: Date
  ): Promise<TrackingSession> {
    // End any existing active sessions
    await this.endTrackingSession(staffId, 'new_session_started');

    const isPreShift = reason === 'store_opening_duty';

    const result = await this.pool.query(`
      INSERT INTO employee_tracking_sessions (
        staff_id, store_id, clock_record_id, tracking_reason,
        is_pre_shift, scheduled_shift_start, status
      ) VALUES ($1, $2, $3, $4, $5, $6, 'active')
      RETURNING 
        session_id as "sessionId",
        staff_id as "staffId",
        store_id as "storeId",
        started_at as "startedAt",
        tracking_reason as "trackingReason",
        is_pre_shift as "isPreShift",
        status
    `, [staffId, storeId, clockRecordId, reason, isPreShift, scheduledShiftStart]);

    return result.rows[0];
  }

  /**
   * End a tracking session
   */
  async endTrackingSession(
    staffId: string,
    endReason: 'clock_out' | 'store_closed' | 'shift_ended' | 'manual' | 'new_session_started'
  ): Promise<void> {
    await this.pool.query(`
      UPDATE employee_tracking_sessions
      SET 
        ended_at = CURRENT_TIMESTAMP,
        status = 'ended',
        end_reason = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE staff_id = $1 AND status = 'active'
    `, [staffId, endReason]);

    // Also resolve any active violations
    await this.pool.query(`
      UPDATE geofence_violations
      SET 
        ended_at = CURRENT_TIMESTAMP,
        duration_minutes = EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - started_at)) / 60,
        status = 'resolved'
      WHERE staff_id = $1 AND status = 'active'
    `, [staffId]);
  }

  /**
   * Get active tracking session for employee
   */
  async getActiveSession(staffId: string): Promise<TrackingSession | null> {
    const result = await this.pool.query(`
      SELECT 
        session_id as "sessionId",
        staff_id as "staffId",
        store_id as "storeId",
        started_at as "startedAt",
        tracking_reason as "trackingReason",
        is_pre_shift as "isPreShift",
        status
      FROM employee_tracking_sessions
      WHERE staff_id = $1 AND status = 'active'
      ORDER BY started_at DESC LIMIT 1
    `, [staffId]);

    return result.rows[0] || null;
  }

  /**
   * Get location history for an employee
   */
  async getLocationHistory(
    staffId: string,
    startDate: Date,
    endDate: Date,
    limit: number = 100
  ): Promise<any[]> {
    const result = await this.pool.query(`
      SELECT 
        log_id as "logId",
        latitude, longitude,
        accuracy_meters as "accuracyMeters",
        is_within_geofence as "isWithinGeofence",
        distance_from_store_meters as "distanceFromStoreMeters",
        recorded_at as "recordedAt"
      FROM employee_location_logs
      WHERE staff_id = $1 
        AND recorded_at >= $2 
        AND recorded_at <= $3
      ORDER BY recorded_at DESC
      LIMIT $4
    `, [staffId, startDate, endDate, limit]);

    return result.rows;
  }

  /**
   * Get violation summary for an employee
   */
  async getViolationSummary(
    staffId: string,
    startDate: Date,
    endDate: Date
  ): Promise<{
    totalViolations: number;
    totalDurationMinutes: number;
    violations: any[];
  }> {
    const result = await this.pool.query(`
      SELECT 
        violation_id as "violationId",
        started_at as "startedAt",
        ended_at as "endedAt",
        duration_minutes as "durationMinutes",
        exit_distance_meters as "exitDistanceMeters",
        status,
        acknowledged
      FROM geofence_violations
      WHERE staff_id = $1 
        AND started_at >= $2 
        AND started_at <= $3
      ORDER BY started_at DESC
    `, [staffId, startDate, endDate]);

    const totalDurationMinutes = result.rows.reduce(
      (sum, v) => sum + (v.durationMinutes || 0), 0
    );

    return {
      totalViolations: result.rows.length,
      totalDurationMinutes: Math.round(totalDurationMinutes),
      violations: result.rows
    };
  }

  /**
   * Assign store opening duty to an employee
   */
  async assignStoreOpeningDuty(
    staffId: string,
    storeId: string,
    dayOfWeek: number,
    preShiftMinutes: number = 60
  ): Promise<{ dutyId: string }> {
    const result = await this.pool.query(`
      INSERT INTO store_opening_duties (
        staff_id, store_id, day_of_week, pre_shift_tracking_minutes
      ) VALUES ($1, $2, $3, $4)
      ON CONFLICT (staff_id, store_id, day_of_week, effective_from)
      DO UPDATE SET 
        pre_shift_tracking_minutes = EXCLUDED.pre_shift_tracking_minutes,
        is_active = TRUE,
        updated_at = CURRENT_TIMESTAMP
      RETURNING duty_id as "dutyId"
    `, [staffId, storeId, dayOfWeek, preShiftMinutes]);

    return result.rows[0];
  }

  /**
   * Update tracking configuration for a store
   */
  async updateTrackingConfig(
    storeId: string,
    config: Partial<TrackingConfig>
  ): Promise<TrackingConfig> {
    const existing = await this.getTrackingConfig(storeId);
    const merged = { ...existing, ...config };

    await this.pool.query(`
      INSERT INTO location_tracking_config (
        store_id, geofence_radius_meters, geofence_buffer_meters,
        location_update_interval_seconds, pre_shift_tracking_enabled,
        pre_shift_tracking_minutes, stop_tracking_on_clock_out,
        stop_tracking_on_store_close, grace_period_after_shift_minutes,
        notify_on_geofence_exit, violation_threshold_minutes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (store_id) DO UPDATE SET
        geofence_radius_meters = EXCLUDED.geofence_radius_meters,
        geofence_buffer_meters = EXCLUDED.geofence_buffer_meters,
        location_update_interval_seconds = EXCLUDED.location_update_interval_seconds,
        pre_shift_tracking_enabled = EXCLUDED.pre_shift_tracking_enabled,
        pre_shift_tracking_minutes = EXCLUDED.pre_shift_tracking_minutes,
        stop_tracking_on_clock_out = EXCLUDED.stop_tracking_on_clock_out,
        stop_tracking_on_store_close = EXCLUDED.stop_tracking_on_store_close,
        grace_period_after_shift_minutes = EXCLUDED.grace_period_after_shift_minutes,
        notify_on_geofence_exit = EXCLUDED.notify_on_geofence_exit,
        violation_threshold_minutes = EXCLUDED.violation_threshold_minutes,
        updated_at = CURRENT_TIMESTAMP
    `, [
      storeId,
      merged.geofenceRadiusMeters,
      merged.geofenceBufferMeters,
      merged.locationUpdateIntervalSeconds,
      merged.preShiftTrackingEnabled,
      merged.preShiftTrackingMinutes,
      merged.stopTrackingOnClockOut,
      merged.stopTrackingOnStoreClose,
      merged.gracePeriodAfterShiftMinutes,
      merged.notifyOnGeofenceExit,
      merged.violationThresholdMinutes
    ]);

    return merged;
  }

  /**
   * Get live locations of all actively tracked employees for a store (Owner view)
   */
  async getLiveEmployeeLocations(storeId: string): Promise<{
    storeInfo: {
      storeId: string;
      storeName: string;
      latitude: number;
      longitude: number;
      geofenceRadiusMeters: number;
    };
    employees: Array<{
      staffId: string;
      employeeName: string;
      employeeCode: string;
      designation: string;
      photoUrl: string | null;
      latitude: number;
      longitude: number;
      accuracy: number | null;
      isWithinGeofence: boolean;
      distanceFromStoreMeters: number;
      lastUpdated: Date;
      trackingReason: string;
      sessionStartedAt: Date;
      hasActiveViolation: boolean;
    }>;
  }> {
    // Get store info
    const storeResult = await this.pool.query(`
      SELECT 
        store_id as "storeId",
        store_name as "storeName",
        latitude,
        longitude,
        COALESCE(geofence_radius_meters, 100) as "geofenceRadiusMeters"
      FROM stores
      WHERE store_id = $1
    `, [storeId]);

    if (storeResult.rows.length === 0) {
      throw new Error('Store not found');
    }

    const storeInfo = {
      ...storeResult.rows[0],
      latitude: parseFloat(storeResult.rows[0].latitude),
      longitude: parseFloat(storeResult.rows[0].longitude)
    };

    // Get all active tracking sessions for this store with latest location
    const employeesResult = await this.pool.query(`
      SELECT DISTINCT ON (ets.staff_id)
        ets.staff_id as "staffId",
        COALESCE(u.first_name || ' ' || u.last_name, s.employee_code) as "employeeName",
        s.employee_code as "employeeCode",
        s.designation,
        s.photo_url as "photoUrl",
        ell.latitude,
        ell.longitude,
        ell.accuracy_meters as "accuracy",
        ell.is_within_geofence as "isWithinGeofence",
        ell.distance_from_store_meters as "distanceFromStoreMeters",
        ell.recorded_at as "lastUpdated",
        ets.tracking_reason as "trackingReason",
        ets.started_at as "sessionStartedAt",
        CASE WHEN gv.violation_id IS NOT NULL THEN TRUE ELSE FALSE END as "hasActiveViolation"
      FROM employee_tracking_sessions ets
      JOIN staff s ON s.staff_id = ets.staff_id
      LEFT JOIN users u ON u.user_id = s.user_id
      LEFT JOIN employee_location_logs ell ON ell.staff_id = ets.staff_id
      LEFT JOIN geofence_violations gv ON gv.staff_id = ets.staff_id AND gv.status = 'active'
      WHERE ets.store_id = $1 
        AND ets.status = 'active'
        AND ell.recorded_at IS NOT NULL
      ORDER BY ets.staff_id, ell.recorded_at DESC
    `, [storeId]);

    return {
      storeInfo,
      employees: employeesResult.rows.map(emp => ({
        ...emp,
        latitude: parseFloat(emp.latitude),
        longitude: parseFloat(emp.longitude),
        distanceFromStoreMeters: parseFloat(emp.distanceFromStoreMeters) || 0
      }))
    };
  }

  /**
   * Get live locations for all stores (Owner with multiple stores)
   */
  async getLiveLocationsAllStores(storeIds: string[]): Promise<Array<{
    storeId: string;
    storeName: string;
    latitude: number;
    longitude: number;
    geofenceRadiusMeters: number;
    activeEmployees: number;
    employeesOutsideGeofence: number;
  }>> {
    if (storeIds.length === 0) return [];

    const result = await this.pool.query(`
      SELECT 
        s.store_id as "storeId",
        s.store_name as "storeName",
        s.latitude,
        s.longitude,
        COALESCE(s.geofence_radius_meters, 100) as "geofenceRadiusMeters",
        COUNT(DISTINCT ets.staff_id) as "activeEmployees",
        COUNT(DISTINCT CASE WHEN ell.is_within_geofence = FALSE THEN ets.staff_id END) as "employeesOutsideGeofence"
      FROM stores s
      LEFT JOIN employee_tracking_sessions ets ON ets.store_id = s.store_id AND ets.status = 'active'
      LEFT JOIN employee_location_logs ell ON ell.staff_id = ets.staff_id
        AND ell.recorded_at = (
          SELECT MAX(recorded_at) 
          FROM employee_location_logs 
          WHERE staff_id = ets.staff_id
        )
      WHERE s.store_id = ANY($1)
      GROUP BY s.store_id, s.store_name, s.latitude, s.longitude, s.geofence_radius_meters
    `, [storeIds]);

    return result.rows.map(row => ({
      ...row,
      latitude: parseFloat(row.latitude),
      longitude: parseFloat(row.longitude),
      activeEmployees: parseInt(row.activeEmployees) || 0,
      employeesOutsideGeofence: parseInt(row.employeesOutsideGeofence) || 0
    }));
  }
}
