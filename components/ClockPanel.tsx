import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { BarberStatus, BarberState, GeofenceStatus, StoreAssignment } from '../types';
import { formatDuration } from '../utils/time';
import { isSameDay, formatTimeIST } from '../utils/date';
import { formatCurrency } from '../constants';
import { Clock, Coffee, LogOut, Play, Calendar, CheckCircle, MapPin, AlertTriangle, Navigation } from 'lucide-react';
import { useToast } from '../src/contexts';
import { useLocationTracking } from '../src/hooks';
import { StoreSwitcher } from './StoreSwitcher';

interface ClockPanelProps {
  state: BarberState;
  onClockIn: () => void;
  onClockOut: () => void;
  onToggleBreak: (breakReason?: string) => void;
  onStoreSwitched?: (newStoreId: string, newStoreName: string) => void;
}

export const ClockPanel: React.FC<ClockPanelProps> = ({ state, onClockIn, onClockOut, onToggleBreak, onStoreSwitched }) => {
  const { t } = useTranslation(['dashboard', 'common', 'toasts']);
  const toast = useToast();
  const [elapsed, setElapsed] = useState(0);
  const [breakElapsed, setBreakElapsed] = useState(0);
  const [showBreakPicker, setShowBreakPicker] = useState(false);

  // Get staff ID and store ID from state
  const staffId = state.currentUser?.id || '';
  // Use currentWorkingStoreId if available (multi-store support), fallback to primary storeId
  const currentWorkingStoreId = state.currentUser?.currentWorkingStoreId || state.currentUser?.storeId || state.stores?.[0]?.id || '';
  const currentWorkingStoreName = state.currentUser?.currentWorkingStoreName || state.currentUser?.storeName || state.stores?.[0]?.name || '';
  const storeId = currentWorkingStoreId; // For location tracking
  
  // Get employee's assigned stores for store switching
  const assignedStores: StoreAssignment[] = state.currentUser?.stores || [];
  const hasMultipleStores = assignedStores.length > 1;
  const hasActiveSession = !!state.activeSession;
  const hasParkedSessions = state.parkedSessions?.length > 0;
  const hasAnySessions = hasActiveSession || hasParkedSessions;

  // Handle geofence exit
  const handleGeofenceExit = useCallback((status: GeofenceStatus) => {
    toast.warning(
      t('location.outsideWorkArea'),
      t('location.awayFromStore', { distance: Math.round(status.distanceFromStoreMeters), radius: status.geofenceRadiusMeters })
    );
  }, [toast, t]);

  // Handle geofence enter
  const handleGeofenceEnter = useCallback((_status: GeofenceStatus) => {
    toast.success(t('location.backInWorkArea'), t('location.withinGeofence'));
  }, [toast, t]);

  // Handle location tracking errors
  const handleLocationError = useCallback((error: GeolocationPositionError | Error) => {
    if (error instanceof GeolocationPositionError) {
      switch (error.code) {
        case error.PERMISSION_DENIED:
          toast.error(t('location.locationAccessDenied'), t('location.enableLocationAccess'));
          break;
        case error.POSITION_UNAVAILABLE:
          toast.warning(t('location.locationUnavailable'), t('location.unableToDetermineLocation'));
          break;
        case error.TIMEOUT:
          toast.warning(t('location.locationTimeout'), t('location.locationRequestTimeout'));
          break;
      }
    }
  }, [toast, t]);

  // Location tracking hook
  const {
    isTracking,
    geofenceStatus,
    isGeolocationAvailable,
    startTracking,
    stopTracking,
    checkGeofence,
    eligibility,
    error: locationError
  } = useLocationTracking({
    staffId,
    storeId,
    enabled: state.status !== BarberStatus.IDLE,
    onGeofenceExit: handleGeofenceExit,
    onGeofenceEnter: handleGeofenceEnter,
    onError: handleLocationError
  });

  // Handle store switch completion (must be after useLocationTracking hook)
  const handleStoreSwitched = useCallback((newStoreId: string, newStoreName: string) => {
    onStoreSwitched?.(newStoreId, newStoreName);
    // Restart location tracking for new store
    if (isTracking) {
      stopTracking('store_switch').then(() => {
        startTracking('store_switch', newStoreId);
      });
    }
  }, [onStoreSwitched, isTracking, stopTracking, startTracking]);

  useEffect(() => {
    let interval: number;

    // Function to update elapsed times
    const updateElapsed = () => {
      if (state.shiftStartTime) {
        setElapsed(Date.now() - state.shiftStartTime - state.totalBreakTime);
      }
      if (state.status === BarberStatus.ON_BREAK && state.breakStartTime) {
        setBreakElapsed(state.totalBreakTime + (Date.now() - state.breakStartTime));
      } else {
        setBreakElapsed(state.totalBreakTime);
      }
    };

    // Handle visibility change - update immediately when tab becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden && state.status !== BarberStatus.IDLE) {
        updateElapsed();
      }
    };

    if (state.status !== BarberStatus.IDLE) {
      // Initial update
      updateElapsed();
      // Update every second
      interval = window.setInterval(updateElapsed, 1000);
      // Also update when tab becomes visible again
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [state.status, state.shiftStartTime, state.totalBreakTime, state.breakStartTime]);

  const hasFinishedToday = state.lastShiftCompletionTime && isSameDay(state.lastShiftCompletionTime, Date.now());

  const breakReasonOptions = [
    { group: 'Official', items: [
      { value: 'official_work', label: 'Work Errand' },
      { value: 'official_meeting', label: 'Meeting' },
    ]},
    { group: 'Personal', items: [
      { value: 'personal_lunch', label: 'Lunch' },
      { value: 'personal_prayer', label: 'Prayer' },
      { value: 'personal_errand', label: 'Personal Errand' },
      { value: 'other', label: 'Other' },
    ]},
  ];

  const breakReasonLabels: Record<string, string> = {
    official_work: 'Work Errand',
    official_meeting: 'Meeting',
    personal_lunch: 'Lunch',
    personal_prayer: 'Prayer',
    personal_errand: 'Personal',
    other: 'Other',
  };

  const handleBreakClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasAnySessions) {
      toast.warning(t('warnings.sessionActive'), hasParkedSessions ? 'Complete or cancel all parked sessions first.' : t('warnings.cannotBreakWithSession'));
      return;
    }
    if (state.status === BarberStatus.ON_BREAK) {
      onToggleBreak(); // Resume — no reason needed
    } else {
      setShowBreakPicker(true); // Show reason picker before starting break
    }
  };

  const handleBreakReasonSelect = (reason: string) => {
    setShowBreakPicker(false);
    onToggleBreak(reason);
  };

  const handleClockOutClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (hasAnySessions) {
      toast.warning(t('warnings.sessionActive'), hasParkedSessions ? 'Complete or cancel all active and parked sessions first.' : t('warnings.cannotClockOutWithSession'));
      return;
    }
    onClockOut();
  };

  // Start location tracking when clocked in
  useEffect(() => {
    if (state.status !== BarberStatus.IDLE && staffId && storeId && isGeolocationAvailable && !isTracking) {
      // Auto-start tracking when clocked in
      startTracking('clock_in', storeId).then(success => {
        if (success) {
          console.log('Location tracking started');
        }
      });
    }
  }, [state.status, staffId, storeId, isGeolocationAvailable, isTracking, startTracking]);

  // Stop location tracking when clocking out
  useEffect(() => {
    if (state.status === BarberStatus.IDLE && isTracking) {
      stopTracking('clock_out');
    }
  }, [state.status, isTracking, stopTracking]);

  if (state.status === BarberStatus.IDLE) {
    if (hasFinishedToday) {
      const todayHistory = state.history.filter(s => s.endTime && isSameDay(s.endTime, Date.now()));
      const todayTotal = todayHistory.reduce((acc, s) => acc + s.totalAmount + (s.tipAmount || 0), 0);

      return (
        <div className="bg-slate-900 border border-slate-800 p-4 sm:p-6 rounded-3xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 mx-2 sm:mx-4 animate-in fade-in duration-700">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-500/10 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-500" />
            </div>
            <div>
              <p className="text-xs font-black text-slate-500 uppercase tracking-widest">{t('clock.shiftCompleted')}</p>
              <h3 className="text-lg sm:text-xl font-bold text-white">{t('clock.doneForToday')}</h3>
            </div>
          </div>
          <div className="flex gap-8">
            <div className="text-center">
              <p className="text-[10px] font-black text-slate-500 uppercase mb-1">{t('clock.totalRevenue')}</p>
              <p className="text-lg font-mono font-bold text-indigo-400">{formatCurrency(todayTotal)}</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-black text-slate-500 uppercase mb-1">{t('clock.sessions')}</p>
              <p className="text-lg font-mono font-bold text-white">{todayHistory.length}</p>
            </div>
          </div>
          <div className="bg-slate-800/50 px-4 py-2 rounded-xl text-xs font-bold text-slate-400 w-full md:w-auto text-center">
            {t('clock.nextShift')}
          </div>
        </div>
      );
    }

    return (
      <div className="bg-slate-800 p-6 sm:p-8 rounded-[2.5rem] shadow-2xl border border-slate-700 text-center max-w-md mx-auto my-8 sm:my-12 animate-in zoom-in-95 duration-500">
        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-indigo-600/20 transform rotate-3">
          <Clock className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white mb-2">{t('clock.welcomeBack')}</h1>
        <p className="text-slate-400 font-medium mb-8 text-sm sm:text-base">{t('clock.readyToStart')}</p>
        <button
          onClick={onClockIn}
          type="button"
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 sm:py-5 px-6 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-3 shadow-xl shadow-indigo-600/30 text-base sm:text-lg"
        >
          <Play className="w-5 h-5 sm:w-6 sm:h-6" /> {t('clock.startShift')}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 p-3 sm:p-4 rounded-3xl shadow-2xl border border-slate-700 flex flex-col md:flex-row gap-4 items-center justify-between sticky top-2 sm:top-4 z-40 mb-6 mx-2 sm:mx-4">
      <div className="flex gap-4 sm:gap-6 items-center w-full md:w-auto p-1 justify-between md:justify-start">
        <div className="flex flex-col">
          <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">{t('clock.shiftActive')}</span>
          <span className="text-xl sm:text-2xl font-mono text-indigo-400 font-bold">{formatDuration(elapsed)}</span>
          {/* Role + Store */}
          <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1 mt-0.5">
            <span className={`px-1.5 py-0 rounded text-[9px] font-bold ${
              state.currentUser?.role === 'Manager' || state.currentUser?.role === 'Owner' || state.currentUser?.role === 'ShopIncharge'
                ? 'bg-indigo-900/50 text-indigo-400'
                : 'bg-slate-700 text-slate-300'
            }`}>{state.currentUser?.role || 'Staff'}</span>
            <span className="text-slate-500 truncate max-w-[120px] sm:max-w-none">{currentWorkingStoreName}</span>
          </span>
        </div>
        <div className="h-10 w-px bg-slate-700 hidden sm:block" />
        <div className="flex flex-col">
          <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">{t('clock.breakTime')}</span>
          <span className="text-xl sm:text-2xl font-mono text-orange-400 font-bold">{formatDuration(breakElapsed)}</span>
          {state.status === BarberStatus.ON_BREAK && state.breakStartTime && (
            <span className="text-[10px] text-slate-400 font-medium">
              {t('clock.startedAt')} {formatTimeIST(state.breakStartTime)}
            </span>
          )}
        </div>
        <div className="h-10 w-px bg-slate-700 hidden md:block" />
        <div className="flex flex-col items-end md:items-start">
          <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">{t('common:labels.status')}</span>
          <span className={`text-[9px] sm:text-[10px] font-black px-2 sm:px-3 py-1 rounded-full uppercase tracking-tighter mt-1 ${state.status === BarberStatus.ON_BREAK ? 'bg-orange-900/50 text-orange-400' : 'bg-green-900/50 text-green-400'}`}>
            {state.status === BarberStatus.ON_BREAK ? t('common:status.onBreak') : t('common:status.clockedIn')}
          </span>
          {state.status === BarberStatus.ON_BREAK && state.breakReason && (
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full mt-1 bg-orange-900/30 text-orange-300">
              {breakReasonLabels[state.breakReason] || state.breakReason}
            </span>
          )}
        </div>
        {/* Location tracking indicator */}
        {isTracking && geofenceStatus && (
          <div className="flex flex-col items-end md:items-start">
            <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">{t('common:labels.location')}</span>
            <span className={`text-[9px] sm:text-[10px] font-black px-2 sm:px-3 py-1 rounded-full uppercase tracking-tighter mt-1 flex items-center gap-1 ${
              geofenceStatus.isWithinGeofence
                ? 'bg-green-900/50 text-green-400'
                : 'bg-orange-900/50 text-orange-400'
            }`}>
              {geofenceStatus.isWithinGeofence ? (
                <><MapPin className="w-3 h-3" /> {t('common:labels.inside')}</>
              ) : (
                <><AlertTriangle className="w-3 h-3" /> <span className="hidden sm:inline">{Math.round(geofenceStatus.distanceFromStoreMeters)}m</span> {t('common:labels.away')}</>
              )}
            </span>
          </div>
        )}
        
        {/* Store Switcher for multi-store employees */}
        {hasMultipleStores && (
          <div className="hidden md:block h-10 w-px bg-slate-700" />
        )}
        {hasMultipleStores && (
          <div className="hidden md:block">
            <StoreSwitcher
              staffId={staffId}
              currentWorkingStoreId={currentWorkingStoreId}
              currentWorkingStoreName={currentWorkingStoreName}
              stores={assignedStores}
              hasActiveSession={hasActiveSession}
              onSwitchComplete={handleStoreSwitched}
              disabled={state.status === BarberStatus.ON_BREAK}
            />
          </div>
        )}
      </div>

      {/* Store Switcher - Mobile (full width below other controls) */}
      {hasMultipleStores && (
        <div className="w-full md:hidden">
          <StoreSwitcher
            staffId={staffId}
            currentWorkingStoreId={currentWorkingStoreId}
            currentWorkingStoreName={currentWorkingStoreName}
            stores={assignedStores}
            hasActiveSession={hasActiveSession}
            onSwitchComplete={handleStoreSwitched}
            disabled={state.status === BarberStatus.ON_BREAK}
          />
        </div>
      )}

      {/* Break Reason Picker */}
      {showBreakPicker && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center" onClick={() => setShowBreakPicker(false)}>
          <div className="bg-slate-800 rounded-t-2xl sm:rounded-2xl p-4 w-full sm:max-w-sm border border-slate-700 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-black text-white mb-3">Why are you taking a break?</h3>
            {breakReasonOptions.map(group => (
              <div key={group.group} className="mb-3">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">{group.group}</p>
                <div className="flex flex-wrap gap-2">
                  {group.items.map(item => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => handleBreakReasonSelect(item.value)}
                      className="px-3 py-2 bg-slate-700 hover:bg-orange-600 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition-all active:scale-95"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setShowBreakPicker(false)}
              className="w-full mt-2 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-3 w-full md:w-auto mt-0 md:mt-0">
        <button
          onClick={handleBreakClick}
          type="button"
          className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-4 rounded-2xl font-black transition-all text-xs sm:text-sm shadow-lg whitespace-nowrap ${
            hasAnySessions ? 'opacity-50 cursor-not-allowed' : ''
          } ${
            state.status === BarberStatus.ON_BREAK
            ? 'bg-green-600 hover:bg-green-500 text-white shadow-green-600/20'
            : 'bg-orange-600 hover:bg-orange-500 text-white shadow-orange-600/20'
          }`}
        >
          {state.status === BarberStatus.ON_BREAK ? <Play className="w-4 h-4" /> : <Coffee className="w-4 h-4" />}
          {state.status === BarberStatus.ON_BREAK ? t('clock.resume') : t('clock.takeBreak')}
        </button>
        <button
          onClick={handleClockOutClick}
          type="button"
          className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-4 bg-red-600/10 hover:bg-red-600 text-red-500 hover:text-white rounded-2xl font-black transition-all text-xs sm:text-sm border border-red-500/20 whitespace-nowrap ${
             hasAnySessions ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          <LogOut className="w-4 h-4" /> {t('clock.clockOut')}
        </button>
      </div>
    </div>
  );
};
