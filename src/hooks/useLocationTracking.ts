import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  LocationUpdate, 
  TrackingSession, 
  TrackingEligibility, 
  GeofenceStatus,
  TrackingConfig 
} from '../../types';

interface UseLocationTrackingOptions {
  staffId: string;
  storeId?: string;
  enabled?: boolean;
  onGeofenceExit?: (status: GeofenceStatus) => void;
  onGeofenceEnter?: (status: GeofenceStatus) => void;
  onError?: (error: GeolocationPositionError | Error) => void;
}

interface LocationTrackingState {
  isTracking: boolean;
  currentSession: TrackingSession | null;
  lastLocation: GeolocationCoordinates | null;
  geofenceStatus: GeofenceStatus | null;
  eligibility: TrackingEligibility | null;
  config: TrackingConfig | null;
  error: string | null;
  isLoading: boolean;
}

const DEFAULT_CONFIG: TrackingConfig = {
  geofenceRadiusMeters: 100,
  geofenceBufferMeters: 20,
  locationUpdateIntervalSeconds: 300, // 5 minutes
  preShiftTrackingEnabled: true,
  preShiftTrackingMinutes: 60,
  stopTrackingOnClockOut: true,
  stopTrackingOnStoreClose: true,
  gracePeriodAfterShiftMinutes: 15,
  notifyOnGeofenceExit: true,
  violationThresholdMinutes: 5
};

export function useLocationTracking(options: UseLocationTrackingOptions) {
  const { staffId, storeId, enabled = true, onGeofenceExit, onGeofenceEnter, onError } = options;
  
  const [state, setState] = useState<LocationTrackingState>({
    isTracking: false,
    currentSession: null,
    lastLocation: null,
    geofenceStatus: null,
    eligibility: null,
    config: null,
    error: null,
    isLoading: false
  });

  const watchIdRef = useRef<number | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const wasWithinGeofenceRef = useRef<boolean | null>(null);

  // Check if geolocation is available
  const isGeolocationAvailable = 'geolocation' in navigator;

  // Get device type
  const getDeviceType = (): 'android' | 'ios' | 'web' => {
    const ua = navigator.userAgent.toLowerCase();
    if (/android/.test(ua)) return 'android';
    if (/iphone|ipad|ipod/.test(ua)) return 'ios';
    return 'web';
  };

  // Fetch tracking config for store
  const fetchConfig = useCallback(async (targetStoreId: string) => {
    try {
      const response = await fetch(`/api/location/config/${targetStoreId}`);
      if (response.ok) {
        const data = await response.json();
        setState(prev => ({ ...prev, config: data.data }));
        return data.data as TrackingConfig;
      }
    } catch (error) {
      console.error('Failed to fetch tracking config:', error);
    }
    return DEFAULT_CONFIG;
  }, []);

  // Check tracking eligibility
  const checkEligibility = useCallback(async () => {
    if (!staffId) return null;

    try {
      setState(prev => ({ ...prev, isLoading: true }));
      const response = await fetch(`/api/location/tracking-eligibility/${staffId}`);
      
      if (response.ok) {
        const data = await response.json();
        const eligibility = data.data as TrackingEligibility;
        setState(prev => ({ ...prev, eligibility, isLoading: false }));
        return eligibility;
      }
    } catch (error) {
      console.error('Failed to check eligibility:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
    return null;
  }, [staffId]);

  // Get current position
  const getCurrentPosition = useCallback((): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!isGeolocationAvailable) {
        reject(new Error('Geolocation is not available'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    });
  }, [isGeolocationAvailable]);

  // Send location update to server
  const sendLocationUpdate = useCallback(async (
    position: GeolocationPosition,
    targetStoreId: string
  ) => {
    const update: LocationUpdate = {
      storeId: targetStoreId,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy || undefined,
      altitude: position.coords.altitude || undefined,
      heading: position.coords.heading || undefined,
      speed: position.coords.speed || undefined,
      deviceType: getDeviceType()
    };

    try {
      const response = await fetch(`/api/location/update/${staffId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update)
      });

      if (response.ok) {
        const data = await response.json();
        const geofenceStatus = data.data.geofenceStatus as GeofenceStatus;
        
        setState(prev => ({ 
          ...prev, 
          lastLocation: position.coords,
          geofenceStatus,
          error: null
        }));

        // Handle geofence enter/exit callbacks
        if (wasWithinGeofenceRef.current !== null) {
          if (wasWithinGeofenceRef.current && !geofenceStatus.isWithinGeofence) {
            onGeofenceExit?.(geofenceStatus);
          } else if (!wasWithinGeofenceRef.current && geofenceStatus.isWithinGeofence) {
            onGeofenceEnter?.(geofenceStatus);
          }
        }
        wasWithinGeofenceRef.current = geofenceStatus.isWithinGeofence;

        return data.data;
      }
    } catch (error) {
      console.error('Failed to send location update:', error);
      setState(prev => ({ ...prev, error: 'Failed to send location update' }));
    }
    return null;
  }, [staffId, onGeofenceExit, onGeofenceEnter]);

  // Start tracking session
  const startTracking = useCallback(async (
    reason: 'clock_in' | 'store_opening_duty' | 'manual' | 'store_switch' = 'clock_in',
    targetStoreId?: string,
    clockRecordId?: string
  ) => {
    const effectiveStoreId = targetStoreId || storeId;
    if (!staffId || !effectiveStoreId) {
      setState(prev => ({ ...prev, error: 'Staff ID and Store ID required' }));
      return false;
    }

    if (!isGeolocationAvailable) {
      setState(prev => ({ ...prev, error: 'Geolocation is not available on this device' }));
      return false;
    }

    try {
      setState(prev => ({ ...prev, isLoading: true }));

      // Fetch config for update interval
      const config = await fetchConfig(effectiveStoreId);

      // Start session on server
      const response = await fetch(`/api/location/session/start/${staffId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: effectiveStoreId,
          reason,
          clockRecordId
        })
      });

      if (!response.ok) {
        throw new Error('Failed to start tracking session');
      }

      const data = await response.json();
      const session = data.data as TrackingSession;

      // Get initial position
      const position = await getCurrentPosition();
      await sendLocationUpdate(position, effectiveStoreId);

      // Set up periodic location updates
      const updateIntervalMs = (config?.locationUpdateIntervalSeconds || 300) * 1000;
      
      intervalRef.current = setInterval(async () => {
        try {
          const pos = await getCurrentPosition();
          await sendLocationUpdate(pos, effectiveStoreId);
        } catch (error) {
          console.error('Failed to get position:', error);
          if (error instanceof GeolocationPositionError) {
            onError?.(error);
          }
        }
      }, updateIntervalMs);

      // Also watch for significant position changes
      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          // Only send update if moved significantly (> 50m from last position)
          if (state.lastLocation) {
            const distance = calculateDistance(
              state.lastLocation.latitude,
              state.lastLocation.longitude,
              pos.coords.latitude,
              pos.coords.longitude
            );
            if (distance > 50) {
              await sendLocationUpdate(pos, effectiveStoreId);
            }
          }
        },
        (error) => {
          console.error('Watch position error:', error);
          onError?.(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000
        }
      );

      setState(prev => ({
        ...prev,
        isTracking: true,
        currentSession: session,
        config,
        isLoading: false,
        error: null
      }));

      return true;
    } catch (error) {
      console.error('Failed to start tracking:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to start tracking'
      }));
      onError?.(error instanceof Error ? error : new Error('Failed to start tracking'));
      return false;
    }
  }, [staffId, storeId, isGeolocationAvailable, fetchConfig, getCurrentPosition, sendLocationUpdate, state.lastLocation, onError]);

  // Stop tracking session
  const stopTracking = useCallback(async (
    reason: 'clock_out' | 'store_closed' | 'shift_ended' | 'manual' | 'store_switch' = 'clock_out'
  ) => {
    // Clear watch and interval
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // End session on server
    if (staffId) {
      try {
        await fetch(`/api/location/session/end/${staffId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason })
        });
      } catch (error) {
        console.error('Failed to end tracking session:', error);
      }
    }

    wasWithinGeofenceRef.current = null;
    setState(prev => ({
      ...prev,
      isTracking: false,
      currentSession: null,
      geofenceStatus: null
    }));
  }, [staffId]);

  // Check geofence without tracking
  const checkGeofence = useCallback(async (targetStoreId?: string) => {
    const effectiveStoreId = targetStoreId || storeId;
    if (!effectiveStoreId) return null;

    try {
      const position = await getCurrentPosition();
      
      const response = await fetch('/api/location/geofence-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: effectiveStoreId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        })
      });

      if (response.ok) {
        const data = await response.json();
        setState(prev => ({ 
          ...prev, 
          geofenceStatus: data.data,
          lastLocation: position.coords 
        }));
        return data.data as GeofenceStatus;
      }
    } catch (error) {
      console.error('Failed to check geofence:', error);
    }
    return null;
  }, [storeId, getCurrentPosition]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Auto-check eligibility on mount
  useEffect(() => {
    if (enabled && staffId) {
      checkEligibility();
    }
  }, [enabled, staffId, checkEligibility]);

  return {
    ...state,
    isGeolocationAvailable,
    startTracking,
    stopTracking,
    checkEligibility,
    checkGeofence,
    getCurrentPosition: async () => {
      const pos = await getCurrentPosition();
      setState(prev => ({ ...prev, lastLocation: pos.coords }));
      return pos;
    }
  };
}

// Helper function to calculate distance between two points (Haversine formula)
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}
