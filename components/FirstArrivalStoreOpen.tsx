import React, { useState, useEffect } from 'react';
import { DoorOpen, MapPin, Loader2, AlertCircle, CheckCircle2, Navigation, IndianRupee } from 'lucide-react';
import { Store, Employee, GeofenceStatus } from '../types';

interface FirstArrivalStoreOpenProps {
  store: Store;
  currentUser: Employee;
  onOpenStore: (openingCash: number, notes: string) => Promise<boolean>;
  onCancel: () => void;
  onClockInAfterOpen?: () => void;
}

type VerificationState = 'checking' | 'at_location' | 'not_at_location' | 'error' | 'no_permission' | 'geofence_disabled';

export const FirstArrivalStoreOpen: React.FC<FirstArrivalStoreOpenProps> = ({
  store,
  currentUser,
  onOpenStore,
  onCancel,
  onClockInAfterOpen
}) => {
  const [verificationState, setVerificationState] = useState<VerificationState>('checking');
  const [geofenceStatus, setGeofenceStatus] = useState<GeofenceStatus | null>(null);
  const [openingCash, setOpeningCash] = useState('');
  const [notes, setNotes] = useState('');
  const [acceptResponsibility, setAcceptResponsibility] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clockInAfterOpen, setClockInAfterOpen] = useState(true);
  const [geofenceRequired, setGeofenceRequired] = useState(true);

  const storeId = store.storeId || store.id;

  // Check if employee has permission to open store
  const canOpenStore = currentUser.canOpenStore ||
    currentUser.role === 'Owner' ||
    currentUser.role === 'Manager' ||
    currentUser.roles?.includes('Owner') ||
    currentUser.roles?.includes('Manager');

  // Verify location on mount
  useEffect(() => {
    const verifyLocation = async () => {
      // First check permission
      if (!canOpenStore) {
        setVerificationState('no_permission');
        return;
      }

      // Check if geofence is required from settings
      try {
        const settingsResponse = await fetch('/api/settings/notifications');
        if (settingsResponse.ok) {
          const settingsData = await settingsResponse.json();
          const isGeofenceRequired = settingsData.data?.geofenceRequiredForStoreOpen ?? true;
          setGeofenceRequired(isGeofenceRequired);

          // If geofence is not required, skip to the opening form
          if (!isGeofenceRequired) {
            setVerificationState('at_location');
            return;
          }
        }
      } catch (error) {
        console.error('Failed to fetch settings, defaulting to geofence required:', error);
      }

      // Check if geolocation is available
      if (!('geolocation' in navigator)) {
        setVerificationState('error');
        setErrorMessage('Location services are not available on this device');
        return;
      }

      try {
        // Get current position
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
          });
        });

        // Check geofence with backend
        const response = await fetch('/api/location/geofence-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId: storeId,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          })
        });

        if (response.ok) {
          const data = await response.json();
          const status = data.data as GeofenceStatus;
          setGeofenceStatus(status);

          if (status.isWithinGeofence) {
            setVerificationState('at_location');
          } else {
            setVerificationState('not_at_location');
          }
        } else {
          throw new Error('Failed to verify location');
        }
      } catch (error) {
        console.error('Location verification failed:', error);
        setVerificationState('error');

        if (error instanceof GeolocationPositionError) {
          switch (error.code) {
            case error.PERMISSION_DENIED:
              setErrorMessage('Location permission denied. Please enable location access to open the store.');
              break;
            case error.POSITION_UNAVAILABLE:
              setErrorMessage('Location information is unavailable. Please try again.');
              break;
            case error.TIMEOUT:
              setErrorMessage('Location request timed out. Please try again.');
              break;
            default:
              setErrorMessage('Failed to get your location. Please try again.');
          }
        } else {
          setErrorMessage('Failed to verify your location. Please try again.');
        }
      }
    };

    verifyLocation();
  }, [storeId, canOpenStore]);

  const handleSubmit = async () => {
    if (!acceptResponsibility || !openingCash) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const success = await onOpenStore(parseFloat(openingCash) || 0, notes);

      if (success) {
        // If user wants to clock in after opening
        if (clockInAfterOpen && onClockInAfterOpen) {
          onClockInAfterOpen();
        }
      }
    } catch (error) {
      console.error('Failed to open store:', error);
      setErrorMessage('Failed to open store. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const retryLocationCheck = () => {
    setVerificationState('checking');
    setErrorMessage(null);
    // Re-trigger the useEffect by forcing a re-render
    window.location.reload();
  };

  // Render checking state
  if (verificationState === 'checking') {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-3xl p-8 w-full max-w-md border border-slate-700 text-center">
          <div className="w-20 h-20 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Verifying Location</h3>
          <p className="text-slate-400">
            Checking if you're at {store.name}...
          </p>
          <p className="text-slate-500 text-sm mt-4">
            Please allow location access when prompted
          </p>
        </div>
      </div>
    );
  }

  // Render no permission state
  if (verificationState === 'no_permission') {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-3xl p-8 w-full max-w-md border border-slate-700 text-center">
          <div className="w-20 h-20 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-amber-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Cannot Open Store</h3>
          <p className="text-slate-400 mb-6">
            You don't have permission to open stores. Please contact a Manager or Owner.
          </p>
          <button
            onClick={onCancel}
            className="w-full py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  // Render not at location state
  if (verificationState === 'not_at_location') {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-3xl p-8 w-full max-w-md border border-slate-700 text-center">
          <div className="w-20 h-20 bg-orange-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <MapPin className="w-10 h-10 text-orange-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Not at Store Location</h3>
          <p className="text-slate-400 mb-4">
            You need to be at {store.name} to open it.
          </p>

          {geofenceStatus && (
            <div className="bg-slate-900/50 rounded-xl p-4 mb-6">
              <div className="flex items-center justify-center gap-2 text-orange-400 font-bold">
                <Navigation className="w-4 h-4" />
                {Math.round(geofenceStatus.distanceFromStoreMeters)}m away
              </div>
              <p className="text-slate-500 text-sm mt-1">
                Store geofence: {geofenceStatus.geofenceRadiusMeters}m radius
              </p>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
            >
              Go Back
            </button>
            <button
              onClick={retryLocationCheck}
              className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render error state
  if (verificationState === 'error') {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-3xl p-8 w-full max-w-md border border-slate-700 text-center">
          <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Location Error</h3>
          <p className="text-slate-400 mb-6">
            {errorMessage || 'Failed to verify your location.'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
            >
              Go Back
            </button>
            <button
              onClick={retryLocationCheck}
              className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render at location - show opening form
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700 my-4">
        {/* Success header */}
        <div className="text-center mb-6">
          <div className={`w-16 h-16 ${geofenceRequired ? 'bg-emerald-500/20' : 'bg-indigo-500/20'} rounded-full flex items-center justify-center mx-auto mb-4`}>
            <CheckCircle2 className={`w-8 h-8 ${geofenceRequired ? 'text-emerald-400' : 'text-indigo-400'}`} />
          </div>
          <h3 className="text-xl font-bold text-white mb-1">
            {geofenceRequired ? `You're at ${store.name}!` : `Open ${store.name}`}
          </h3>
          <p className="text-slate-400 text-sm">
            You're the first to arrive. Open the store to start the day.
          </p>
        </div>

        {/* Location confirmation */}
        {geofenceRequired ? (
          <div className="bg-emerald-900/20 border border-emerald-500/30 rounded-xl p-3 mb-6 flex items-center gap-3">
            <MapPin className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            <div>
              <p className="text-emerald-400 font-bold text-sm">Location Verified</p>
              <p className="text-slate-400 text-xs">
                {geofenceStatus && `${Math.round(geofenceStatus.distanceFromStoreMeters)}m from store center`}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-blue-900/20 border border-blue-500/30 rounded-xl p-3 mb-6 flex items-center gap-3">
            <MapPin className="w-5 h-5 text-blue-400 flex-shrink-0" />
            <div>
              <p className="text-blue-400 font-bold text-sm">Location Check Disabled</p>
              <p className="text-slate-400 text-xs">Geofence verification is turned off in settings</p>
            </div>
          </div>
        )}

        {/* Opening form */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Opening Cash Balance
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                <IndianRupee className="w-4 h-4" />
              </span>
              <input
                type="number"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                placeholder="0"
                className="w-full pl-10 pr-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-lg font-bold placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Count the cash in the drawer and enter the amount
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes for today..."
              rows={2}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <label className="flex items-start gap-3 cursor-pointer bg-slate-900/50 p-4 rounded-xl border border-slate-700">
            <input
              type="checkbox"
              checked={acceptResponsibility}
              onChange={(e) => setAcceptResponsibility(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded border-slate-600 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-slate-800"
            />
            <span className="text-sm text-slate-300">
              I accept responsibility for this opening balance of{' '}
              <span className="font-bold text-white">
                {openingCash ? `₹${parseFloat(openingCash).toLocaleString('en-IN')}` : '₹0'}
              </span>
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={clockInAfterOpen}
              onChange={(e) => setClockInAfterOpen(e.target.checked)}
              className="w-5 h-5 rounded border-slate-600 text-indigo-500 focus:ring-indigo-500 focus:ring-offset-slate-800"
            />
            <span className="text-sm text-slate-300">
              Clock in automatically after opening
            </span>
          </label>
        </div>

        {errorMessage && (
          <div className="mt-4 p-3 bg-red-900/20 border border-red-500/30 rounded-xl text-red-400 text-sm">
            {errorMessage}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !acceptResponsibility || !openingCash}
            className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <DoorOpen className="w-5 h-5" />
                Open Store
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
