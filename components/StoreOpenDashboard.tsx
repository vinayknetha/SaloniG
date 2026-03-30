import React, { useState, useEffect, useMemo } from 'react';
import { Store, Employee, GeofenceStatus } from '../types';
import { DoorOpen, DoorClosed, Clock, CheckCircle2, AlertCircle, AlertTriangle, Loader2, IndianRupee, MapPin, Navigation, User, Calendar, ChevronLeft, ChevronRight, LogOut, Banknote } from 'lucide-react';
import { DEFAULT_TIMEZONE } from '../utils/date';
import { useTimezone } from '../src/hooks';
import { StoreClosingBanner } from './StoreClosingBanner';
import { PreCloseReview } from './PreCloseReview';

interface StoreOpenDashboardProps {
  stores: Store[];
  staff: Employee[];
  currentUser: Employee | null;
  initialStoreId?: string;
}

interface StoreStatus {
  storeId: string;
  isOpen: boolean;
  openedAt?: string;
  openedBy?: string;
  closedAt?: string;
  closedBy?: string;
  openingCash?: number;
  closingCash?: number;
  notes?: string;
  operationDate?: string;
  status?: string;
  alreadyOpenedToday?: boolean;
  alreadyClosedToday?: boolean;
  closingTime?: string;
  openingTime?: string;
  autoClosed?: boolean;
  lastClosedAt?: string;
  lastClosedDate?: string;
  lastClosingCash?: number;
  lastClosedBy?: string;
  lastAutoClosed?: boolean;
  startingCash?: number;
  hasTransactions?: boolean;
}

interface DayOperation {
  date: string;
  dayName: string;
  dayShort: string;
  dayNum: number;
  isToday: boolean;
  isFuture: boolean;
  openedAt: string | null;
  openedBy: string | null;
  openingCash: number | null;
  closedAt: string | null;
  closedBy: string | null;
  closingCash: number | null;
  status: 'open' | 'closed' | 'not_opened' | 'future';
  autoClosed: boolean;
  crossesMidnight?: boolean;      // This session closes on the next calendar day
  continuedFromPrev?: boolean;     // This day shows the close of a previous day's session
  prevDayClosingCash?: number | null;
  prevDayClosedAt?: string | null;
}

export const StoreOpenDashboard: React.FC<StoreOpenDashboardProps> = ({ stores, staff, currentUser, initialStoreId }) => {
  const { tz } = useTimezone();
  const [storeStatuses, setStoreStatuses] = useState<Record<string, StoreStatus>>({});
  const [weeklyOperations, setWeeklyOperations] = useState<Record<string, DayOperation[]>>({});
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    // Get current week's Monday
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
    return new Date(today.setDate(diff));
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [openingCash, setOpeningCash] = useState<string>('');
  const [closingCash, setClosingCash] = useState<string>('');
  const [actualCash, setActualCash] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [showOpenModal, setShowOpenModal] = useState<Store | null>(null);
  const [showCloseModal, setShowCloseModal] = useState<Store | null>(null);
  const [showPreCloseReview, setShowPreCloseReview] = useState<Store | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [openingResponsibility, setOpeningResponsibility] = useState(false);
  const [closingResponsibility, setClosingResponsibility] = useState(false);
  const [expectedBalance, setExpectedBalance] = useState<number>(0);
  const [locationVerifying, setLocationVerifying] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'checking' | 'verified' | 'failed'>('idle');
  const [geofenceStatus, setGeofenceStatus] = useState<GeofenceStatus | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [clockedInStaff, setClockedInStaff] = useState<Array<{staffId: string; name: string; clockInTime: string}>>([]);
  const [selectedDayView, setSelectedDayView] = useState<{storeId: string; day: DayOperation} | null>(null);
  const [showStartingCashModal, setShowStartingCashModal] = useState<Store | null>(null);
  const [startingCashAmount, setStartingCashAmount] = useState<string>('');
  const [startingCashLoading, setStartingCashLoading] = useState(false);
  const [staleStoreInfo, setStaleStoreInfo] = useState<{store: Store; carryForwardCash: number; staleDate: string; message: string} | null>(null);
  const [confirmStaleClose, setConfirmStaleClose] = useState(false);
  const [showReverseCloseModal, setShowReverseCloseModal] = useState<Store | null>(null);
  const [reverseCloseReason, setReverseCloseReason] = useState<string>('');
  const [reverseCloseLoading, setReverseCloseLoading] = useState(false);

  // Check if employee has permission to open/close stores
  const canOpenStore = currentUser?.canOpenStore ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Manager' ||
    currentUser?.roles?.includes('Owner') ||
    currentUser?.roles?.includes('Manager');
  const canCloseStore = currentUser?.canCloseStore !== false;

  // Check if user can view cash amounts (Store Manager, Owner, Admin only)
  const canViewCashAmounts = (() => {
    if (!currentUser) return false;
    const role = currentUser.role?.toLowerCase() || '';
    const roles = (currentUser.roles || []).map(r => r.toLowerCase());
    const designation = currentUser.designation?.toLowerCase() || '';
    
    // Owner, Admin, or Manager roles
    if (role === 'owner' || role === 'admin' || role === 'manager' || 
        roles.includes('owner') || roles.includes('admin') || roles.includes('manager')) {
      return true;
    }
    // Store Manager or Store Incharge designation
    if (designation.includes('manager') || designation.includes('incharge') || designation.includes('head')) {
      return true;
    }
    return false;
  })();

  // Verify location before store operations
  const verifyLocation = async (storeId: string): Promise<boolean> => {
    setLocationVerifying(true);
    setLocationStatus('checking');
    setLocationError(null);

    try {
      // First check if geofencing is required
      const settingsResponse = await fetch('/api/settings/notifications');
      if (settingsResponse.ok) {
        const settingsData = await settingsResponse.json();
        const isGeofenceRequired = settingsData.data?.geofenceRequiredForStoreOpen ?? true;

        // If geofence is not required, skip location check
        if (!isGeofenceRequired) {
          setLocationStatus('verified');
          setLocationVerifying(false);
          return true;
        }
      }
    } catch (error) {
      console.error('Failed to fetch settings, proceeding with geofence check:', error);
    }

    if (!('geolocation' in navigator)) {
      setLocationError('Location services are not available');
      setLocationVerifying(false);
      return false;
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        });
      });

      const response = await fetch('/api/location/geofence-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        })
      });

      if (response.ok) {
        const data = await response.json();
        const status = data.data as GeofenceStatus;
        setGeofenceStatus(status);

        if (status.isWithinGeofence) {
          setLocationStatus('verified');
          return true;
        } else {
          setLocationStatus('failed');
          setLocationError(`You are ${Math.round(status.distanceFromStoreMeters)}m away from the store. Please be at the store location to perform this operation.`);
          return false;
        }
      } else {
        throw new Error('Failed to verify location');
      }
    } catch (error) {
      setLocationStatus('failed');
      if (error instanceof GeolocationPositionError) {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setLocationError('Location permission denied. Please enable location access.');
            break;
          case error.POSITION_UNAVAILABLE:
            setLocationError('Location unavailable. Please try again.');
            break;
          case error.TIMEOUT:
            setLocationError('Location request timed out. Please try again.');
            break;
          default:
            setLocationError('Failed to get location.');
        }
      } else {
        setLocationError('Failed to verify location.');
      }
      return false;
    } finally {
      setLocationVerifying(false);
    }
  };

  const normalizedRole = currentUser?.role?.toLowerCase() || '';
  const normalizedRoles = (currentUser?.roles || []).map(r => r.toLowerCase());
  const isOwnerOrAdmin =
    normalizedRole === 'owner' ||
    normalizedRole === 'admin' ||
    normalizedRole === 'superadmin' ||
    normalizedRoles.includes('owner') ||
    normalizedRoles.includes('admin') ||
    normalizedRoles.includes('superadmin');

  const isOwner = normalizedRole === 'owner' || normalizedRoles.includes('owner');

  const managerStoreId =
    !isOwnerOrAdmin && currentUser?.storeId && currentUser.storeId.includes('-')
      ? currentUser.storeId
      : null;

  const managerStores = managerStoreId 
    ? stores.filter(s => s.storeId === managerStoreId || s.id === managerStoreId)
    : stores;

  const orderedStores = useMemo(() => {
    if (!initialStoreId || managerStores.length <= 1) {
      return managerStores;
    }

    const selectedIndex = managerStores.findIndex(
      s => (s.storeId || s.id) === initialStoreId
    );

    if (selectedIndex <= 0) {
      return managerStores;
    }

    const selectedStore = managerStores[selectedIndex];
    return [
      selectedStore,
      ...managerStores.slice(0, selectedIndex),
      ...managerStores.slice(selectedIndex + 1)
    ];
  }, [managerStores, initialStoreId]);

  // Get week date range for display
  const getWeekDateRange = () => {
    const start = new Date(currentWeekStart);
    const end = new Date(currentWeekStart);
    end.setDate(end.getDate() + 6);

    const formatDate = (d: Date) => d.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric'
    });

    return `${formatDate(start)} - ${formatDate(end)}`;
  };

  // Navigate to previous week
  const goToPreviousWeek = () => {
    const newStart = new Date(currentWeekStart);
    newStart.setDate(newStart.getDate() - 7);
    setCurrentWeekStart(newStart);
  };

  // Navigate to next week
  const goToNextWeek = () => {
    const newStart = new Date(currentWeekStart);
    newStart.setDate(newStart.getDate() + 7);
    setCurrentWeekStart(newStart);
  };

  // Check if current week contains today
  const isCurrentWeek = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekEnd = new Date(currentWeekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return today >= currentWeekStart && today <= weekEnd;
  };

  // Check if we can go to next week (not already at current week)
  const canGoToNextWeek = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayWeekStart = new Date(today);
    const day = todayWeekStart.getDay();
    const diff = todayWeekStart.getDate() - day + (day === 0 ? -6 : 1);
    todayWeekStart.setDate(diff);
    todayWeekStart.setHours(0, 0, 0, 0);
    
    // Allow navigation if we're viewing a week before the current week
    return currentWeekStart < todayWeekStart;
  };

  // Fetch weekly operations for all stores
  const fetchWeeklyOperations = async () => {
    try {
      const weekEnd = new Date(currentWeekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);

      // Use local date strings to avoid UTC timezone shift (toISOString shifts date back for IST)
      const toLocalDateStr = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const startDate = toLocalDateStr(currentWeekStart);
      const endDate = toLocalDateStr(weekEnd);

      const weekOps: Record<string, DayOperation[]> = {};
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      for (const store of managerStores) {
        const storeId = store.storeId || store.id;
        const params = new URLSearchParams({
          storeId,
          startDate,
          endDate,
          limit: '7'
        });

        const response = await fetch(`/api/store-operations/history?${params}`);
        const historyData = response.ok ? (await response.json()).data || [] : [];

        // Create day operations for each day of the week
        const days: DayOperation[] = [];
        const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const dayShorts = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

        for (let i = 0; i < 7; i++) {
          const dayDate = new Date(currentWeekStart);
          dayDate.setDate(dayDate.getDate() + i);
          const dateStr = toLocalDateStr(dayDate);

          dayDate.setHours(0, 0, 0, 0);
          const isToday = dayDate.getTime() === today.getTime();
          const isFuture = dayDate > today;

          // Find operation for this day (compare just the date part)
          const operation = historyData.find((op: any) => {
            const opDate = op.operationDate?.split('T')[0];
            return opDate === dateStr;
          });

          // For today, use live status data instead of history (more accurate)
          const liveStatus = storeStatuses[storeId];
          const useLiveData = isToday && liveStatus;

          // Check if live status operation_date matches this day
          // Prevents stale Mar 19 session from showing as Mar 20's data
          const liveOpDate = liveStatus?.operationDate?.split('T')[0];
          const liveMatchesThisDay = liveOpDate === dateStr;

          let status: 'open' | 'closed' | 'not_opened' | 'future' = 'not_opened';
          if (isFuture) {
            status = 'future';
          } else if (useLiveData && liveStatus.isOpen && liveMatchesThisDay) {
            // Store is currently open AND the live session belongs to this day
            status = 'open';
          } else if (operation) {
            // Use history data (handles timezone mismatches between server and browser)
            status = operation.status === 'closed' ? 'closed' : 'open';
          } else if (useLiveData && liveMatchesThisDay) {
            // No history record - fall back to live status only if it matches this day
            if (liveStatus.alreadyClosedToday) {
              status = 'closed';
            } else {
              status = 'not_opened';
            }
          }

          // Use live data only when store is currently open for THIS day and no history record
          const useHistoryData = !!operation && !(useLiveData && liveStatus.isOpen && liveMatchesThisDay);

          days.push({
            date: dateStr,
            dayName: dayNames[i],
            dayShort: dayShorts[i],
            dayNum: dayDate.getDate(),
            isToday,
            isFuture,
            openedAt: useHistoryData ? (operation.openedAt || null) : (useLiveData ? (liveStatus.openedAt || null) : (operation?.openedAt || null)),
            openedBy: useHistoryData ? (operation.openedByName || null) : (useLiveData ? (liveStatus.openedBy || null) : (operation?.openedByName || null)),
            openingCash: useHistoryData ? (operation.openingCash ?? null) : (useLiveData ? (liveStatus.openingCash ?? null) : (operation?.openingCash ?? null)),
            closedAt: useHistoryData ? (operation.closedAt || null) : (useLiveData ? (liveStatus.closedAt || null) : (operation?.closedAt || null)),
            closedBy: useHistoryData ? (operation.closedByName || null) : (useLiveData ? (liveStatus.closedBy || null) : (operation?.closedByName || null)),
            closingCash: useHistoryData ? (operation.closingCash ?? null) : (useLiveData ? (liveStatus.closingCash ?? null) : (operation?.closingCash ?? null)),
            status,
            autoClosed: useHistoryData ? (operation.autoClosed || false) : (useLiveData ? (liveStatus.autoClosed || false) : (operation?.autoClosed || false))
          });
        }

        // Detect cross-midnight sessions: only when closedAt is on a DIFFERENT date than openedAt
        // AND the session was legitimately configured to cross midnight (not just left open/stale)
        // Check store's configured hours to determine if cross-midnight is intentional
        const liveStatusForCross = storeStatuses[storeId];
        const storeClosingTime = (store.closingTime || liveStatusForCross?.closingTime || '')?.slice(0, 5) || '';
        const storeOpeningTime = (store.openingTime || liveStatusForCross?.openingTime || '09:00')?.slice(0, 5) || '09:00';
        const isConfiguredCrossMidnight = storeClosingTime && storeOpeningTime && storeClosingTime < storeOpeningTime;

        for (let j = 0; j < days.length; j++) {
          const day = days[j];
          if (day.openedAt && day.closedAt) {
            const openDate = new Date(day.openedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const closeDate = new Date(day.closedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            if (openDate !== closeDate) {
              // Closed on a different day — this is a genuine cross-midnight session
              day.crossesMidnight = true;
              if (j + 1 < days.length && !days[j + 1].isFuture) {
                days[j + 1].continuedFromPrev = true;
                days[j + 1].prevDayClosingCash = day.closingCash;
                days[j + 1].prevDayClosedAt = day.closedAt;
              }
            }
          } else if (day.openedAt && !day.closedAt && day.status === 'open' && isConfiguredCrossMidnight) {
            // Currently open AND store is configured to close after midnight
            // Only show cross-midnight indicator if within the expected window
            const openDate = new Date(day.openedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const nowDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            if (openDate !== nowDate) {
              day.crossesMidnight = true;
              if (j + 1 < days.length && !days[j + 1].isFuture) {
                days[j + 1].continuedFromPrev = true;
              }
            }
          }
          // Note: unclosed sessions from previous days that are NOT configured for cross-midnight
          // are simply shown as "Opened" (stale) — the normal stale handling applies
        }

        weekOps[storeId] = days;
      }

      setWeeklyOperations(weekOps);
    } catch (error) {
      console.error('Failed to fetch weekly operations:', error);
    }
  };

  useEffect(() => {
    fetchStoreStatuses();
  }, []);

  // Re-fetch weekly operations when store statuses change (to get live data for today)
  const storeStatusesJson = JSON.stringify(storeStatuses);
  useEffect(() => {
    if (managerStores.length > 0 && Object.keys(storeStatuses).length > 0) {
      fetchWeeklyOperations();
    }
  }, [currentWeekStart, managerStores.length, storeStatusesJson]);

  const fetchStoreStatuses = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/store-operations/status?businessId=${currentUser?.businessId || ''}`);
      if (res.ok) {
        const data = await res.json();
        const statusMap: Record<string, StoreStatus> = {};
        data.forEach((status: StoreStatus) => {
          statusMap[status.storeId] = status;
        });
        setStoreStatuses(statusMap);
      }
    } catch (error) {
      console.error('Failed to fetch store statuses:', error);
    } finally {
      setLoading(false);
    }
  };

  const openStoreModalWithPreset = (store: Store, storeId: string) => {
    const status = storeStatuses[storeId];
    // Priority: last closing cash (carry-forward) > lifetime starting cash > daily preset
    const lastClosing = status?.lastClosingCash != null ? Number(status.lastClosingCash) : null;
    const lifetimeCash = status?.startingCash != null ? Number(status.startingCash) : null;
    const dailyPreset = status?.openingCash != null && status.openingCash > 0 && !status.openedAt
      ? status.openingCash : null;
    const presetCash = lastClosing ?? lifetimeCash ?? dailyPreset;

    setOpeningCash(presetCash != null ? String(presetCash) : '');
    setNotes('');
    setOpeningResponsibility(false);
    setConfirmStaleClose(false);
    setShowOpenModal(store);
  };

  const handleOpenStore = async (store: Store) => {
    const storeUuid = store.storeId || store.id;
    setActionLoading(storeUuid);

    const openingCashValue = parseFloat(openingCash) || 0;

    try {
      const res = await fetch('/api/store-operations/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          openedBy: currentUser?.id,
          openedByName: currentUser?.name,
          openingCash: openingCashValue,
          notes,
          businessId: currentUser?.businessId,
          confirmStaleClose
        })
      });

      if (res.ok) {
        await fetchStoreStatuses();
        await fetchWeeklyOperations();
        setShowOpenModal(null);
        setStaleStoreInfo(null);
        setConfirmStaleClose(false);
        setOpeningCash('');
        setNotes('');
        setOpeningResponsibility(false);
      } else {
        const error = await res.json();
        if (res.status === 409 && error.error === 'previous_day_not_closed') {
          setShowOpenModal(null);
          setStaleStoreInfo({
            store,
            carryForwardCash: error.carryForwardCash,
            staleDate: error.staleDate,
            message: error.message
          });
        } else {
          setShowOpenModal(null);
          setErrorMessage(error.message || 'Failed to open store');
        }
      }
    } catch (error) {
      console.error('Failed to open store:', error);
      setErrorMessage('Failed to open store. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmStaleClose = (useCarryForwardCash: boolean) => {
    if (!staleStoreInfo) return;
    setConfirmStaleClose(true);
    setOpeningCash(useCarryForwardCash ? String(staleStoreInfo.carryForwardCash) : '');
    setOpeningResponsibility(false);
    setNotes('');
    setShowOpenModal(staleStoreInfo.store);
    setStaleStoreInfo(null);
  };

  const handleSetStartingCash = async (store: Store) => {
    const storeUuid = store.storeId || store.id;
    const amount = parseFloat(startingCashAmount);
    if (isNaN(amount) || amount < 0) {
      setErrorMessage('Please enter a valid cash amount');
      return;
    }
    setStartingCashLoading(true);
    try {
      const res = await fetch('/api/store-operations/set-starting-cash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          amount,
          setBy: currentUser?.id,
          setByName: currentUser?.name
        })
      });
      if (res.ok) {
        await fetchStoreStatuses();
        setShowStartingCashModal(null);
        setStartingCashAmount('');
      } else {
        const error = await res.json();
        setShowStartingCashModal(null);
        setErrorMessage(error.message || 'Failed to set starting cash');
      }
    } catch (error) {
      console.error('Failed to set starting cash:', error);
      setErrorMessage('Failed to set starting cash. Please try again.');
    } finally {
      setStartingCashLoading(false);
    }
  };

  const fetchExpectedBalance = async (storeId: string) => {
    try {
      const res = await fetch(`/api/store-operations/expected-balance/${storeId}`);
      if (res.ok) {
        const data = await res.json();
        const balance = data.expectedBalance || 0;
        setExpectedBalance(balance);
        // Pre-fill the closing cash with the expected balance (Net Cash in Drawer)
        setClosingCash(balance > 0 ? String(balance) : '');
      }
    } catch (error) {
      console.error('Failed to fetch expected balance:', error);
    }
  };

  const openCloseModal = async (store: Store) => {
    const storeUuid = store.storeId || store.id;
    setShowCloseModal(store);
    fetchExpectedBalance(storeUuid);

    // Fetch clocked-in staff for this store
    try {
      const res = await fetch(`/api/store-operations/clocked-in-staff/${storeUuid}`);
      if (res.ok) {
        const staff = await res.json();
        setClockedInStaff(staff);
      } else {
        setClockedInStaff([]);
      }
    } catch (error) {
      console.error('Failed to fetch clocked-in staff:', error);
      setClockedInStaff([]);
    }
  };

  const handleCloseStore = async (store: Store) => {
    const storeUuid = store.storeId || store.id;
    setActionLoading(storeUuid);
    
    const actualCashAmount = parseFloat(actualCash) || 0;
    const expectedCashAmount = parseFloat(closingCash) || 0;
    const cashVariance = actualCashAmount - expectedCashAmount;
    
    try {
      const res = await fetch('/api/store-operations/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          closedBy: currentUser?.id,
          closedByName: currentUser?.name,
          closingCash: actualCashAmount, // Actual counted cash
          expectedClosingBalance: expectedCashAmount,
          cashVariance: cashVariance,
          closingResponsibility: closingResponsibility,
          notes,
          businessId: currentUser?.businessId
        })
      });

      if (res.ok) {
        await fetchStoreStatuses();
        await fetchWeeklyOperations();
        // Update the selected day view if it's showing today for this store
        if (selectedDayView && selectedDayView.storeId === storeUuid && selectedDayView.day.isToday) {
          setSelectedDayView(prev => prev ? {
            ...prev,
            day: {
              ...prev.day,
              status: 'closed',
              closedAt: new Date().toISOString(),
              closedBy: currentUser?.name || '',
              closingCash: actualCashAmount
            }
          } : null);
        }
        setShowCloseModal(null);
        setClosingCash('');
        setActualCash('');
        setNotes('');
        setClosingResponsibility(false);
      } else {
        const error = await res.json();
        setShowCloseModal(null);
        setErrorMessage(error.message || 'Failed to close store');
      }
    } catch (error) {
      console.error('Failed to close store:', error);
      setErrorMessage('Failed to close store. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReverseClose = async (store: Store) => {
    const storeUuid = store.storeId || store.id;
    if (!reverseCloseReason.trim()) {
      setErrorMessage('Please provide a reason for reversing the closure.');
      return;
    }
    setReverseCloseLoading(true);
    try {
      const res = await fetch('/api/store-operations/reverse-close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          reversedBy: currentUser?.id,
          reversedByName: currentUser?.name,
          reason: reverseCloseReason.trim()
        })
      });

      if (res.ok) {
        const data = await res.json();
        await fetchStoreStatuses();
        await fetchWeeklyOperations();
        setShowReverseCloseModal(null);
        setReverseCloseReason('');
        setErrorMessage(null);
      } else {
        const error = await res.json();
        setShowReverseCloseModal(null);
        setReverseCloseReason('');
        setErrorMessage(error.message || 'Failed to reverse store closure');
      }
    } catch (error) {
      console.error('Failed to reverse store closure:', error);
      setErrorMessage('Failed to reverse store closure. Please try again.');
    } finally {
      setReverseCloseLoading(false);
    }
  };

  const handleUpdateOpeningCash = async (storeId: string, amount: number) => {
    try {
      const res = await fetch('/api/store-operations/update-cash', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, openingCash: amount })
      });
      if (res.ok) {
        setStoreStatuses(prev => ({
          ...prev,
          [storeId]: { ...prev[storeId], openingCash: amount }
        }));
      }
    } catch (error) {
      console.error('Failed to update opening cash:', error);
    }
  };

  const formatTime = (dateStr?: string) => {
    if (!dateStr) return '--';
    return new Date(dateStr).toLocaleTimeString('en-IN', { 
      timeZone: tz,
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '--';
    const date = new Date(dateStr);
    const now = new Date();
    
    // Compare dates in store timezone to handle cross-midnight correctly
    const dateInTz = date.toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD
    const todayInTz = now.toLocaleDateString('en-CA', { timeZone: tz });
    const yesterdayDate = new Date(now.getTime() - 86400000);
    const yesterdayInTz = yesterdayDate.toLocaleDateString('en-CA', { timeZone: tz });
    
    const isToday = dateInTz === todayInTz;
    const isYesterday = dateInTz === yesterdayInTz;
    
    const timeStr = date.toLocaleTimeString('en-IN', { 
      timeZone: tz,
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
    
    if (isToday) {
      return `Today, ${timeStr}`;
    } else if (isYesterday) {
      return `Yesterday, ${timeStr}`;
    } else {
      const dateFormatted = date.toLocaleDateString('en-IN', {
        timeZone: tz,
        day: 'numeric',
        month: 'short'
      });
      return `${dateFormatted}, ${timeStr}`;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  // Format time helper
  const formatTimeShort = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  // Get ordinal suffix for day number (1st, 2nd, 3rd, etc.)
  const getOrdinalSuffix = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  };

  return (
    <div className="animate-in fade-in duration-500">
      {/* Week Navigation Header */}
      <div className="bg-slate-900/50 border border-indigo-500/20 rounded-3xl p-6 sm:p-8 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-3 sm:gap-4 self-center sm:self-auto">
            <div className="hidden sm:flex p-4 bg-indigo-500/10 rounded-2xl">
              <Calendar className="w-8 h-8 text-indigo-400" />
            </div>
            <div className="text-center sm:text-left">
              <h2 className="text-2xl sm:text-3xl font-black text-white mb-0.5">Weekly Store Status</h2>
              <p className="text-slate-400 text-sm sm:text-base">Store operations for the week</p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-center sm:self-auto">
            <button
              onClick={goToPreviousWeek}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="px-3 py-2 bg-slate-800 rounded-lg min-w-[120px] sm:min-w-[140px] text-center">
              <span className="text-white font-bold text-xs sm:text-sm">{getWeekDateRange()}</span>
            </div>
            <button
              onClick={goToNextWeek}
              disabled={!canGoToNextWeek()}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Weekly Calendar Grid */}
        {orderedStores.map(store => {
          const storeId = store.storeId || store.id;
          const status = storeStatuses[storeId];
          const weekDays = weeklyOperations[storeId] || [];
          const isOpen = status?.isOpen || false;

          return (
            <div key={storeId} className="mb-6 last:mb-0">
              {/* Store Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2 rounded-xl flex-shrink-0 ${isOpen ? 'bg-emerald-500/20' : 'bg-slate-700'}`}>
                    {isOpen ? (
                      <DoorOpen className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <DoorClosed className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-white truncate">{store.name}</h3>
                    <p className="text-sm text-slate-500 truncate">{store.address}</p>
                  </div>
                </div>
                <div className={`self-start sm:self-auto ml-11 sm:ml-0 px-3 py-1 rounded-full text-xs font-bold flex-shrink-0 ${
                  isOpen ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'
                }`}>
                  {isOpen ? 'Currently Open' : 'Closed'}
                </div>
              </div>

              {/* Store Closing Banner */}
              {isOpen && status?.closingTime && canCloseStore && (
                <StoreClosingBanner
                  storeName={store.name}
                  closingTime={status.closingTime}
                  storeId={storeId}
                  onCloseStore={async () => {
                    const isAtLocation = await verifyLocation(storeId);
                    if (isAtLocation) {
                      openCloseModal(store);
                    }
                  }}
                />
              )}

              {/* Close Store Action - when store is open */}
              {isOpen && canCloseStore && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-center sm:text-left">
                      <p className="text-red-400 font-bold">Store Currently Open</p>
                      <p className="text-slate-400 text-sm">Close the store when done for the day</p>
                    </div>
                    <button
                      onClick={async () => {
                        const isAtLocation = await verifyLocation(storeId);
                        if (isAtLocation) {
                          openCloseModal(store);
                        }
                      }}
                      disabled={actionLoading === storeId || locationVerifying}
                      className="w-full sm:w-auto px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {locationVerifying ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <DoorClosed className="w-5 h-5" />
                          Close Store
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Reverse Close - Owner only, when store was closed today */}
              {!isOpen && status?.alreadyClosedToday && isOwner && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-amber-400 font-bold">Accidentally closed?</p>
                      <p className="text-slate-400 text-sm">You can reverse the closure and reopen the store</p>
                    </div>
                    <button
                      onClick={() => {
                        setReverseCloseReason('');
                        setShowReverseCloseModal(store);
                      }}
                      disabled={reverseCloseLoading}
                      className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {reverseCloseLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <DoorOpen className="w-5 h-5" />
                          Reverse Close
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Action for Today - Shows when store is not open */}
              {!isOpen && !status?.alreadyClosedToday && canOpenStore && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 mb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="text-center sm:text-left">
                      <p className="text-emerald-400 font-bold">Store Not Open Yet</p>
                      <p className="text-slate-400 text-sm">Open the store to start today's operations</p>
                    </div>
                    <div className="flex items-center justify-center sm:justify-end gap-2 flex-shrink-0">
                      {/* Starting Cash - read-only display visible to all cash-authorized roles, Set Cash button only for owners */}
                      {status?.startingCash != null && canViewCashAmounts && (
                        <div className="px-4 py-3 bg-slate-700/50 border border-slate-600/50 rounded-xl flex items-center gap-2 text-sm">
                          <Banknote className="w-5 h-5 text-emerald-400" />
                          <div className="hidden sm:block">
                            <p className="text-slate-400 text-xs leading-none">Starting Cash</p>
                            <p className="text-emerald-400 font-bold leading-tight">₹{Number(status.startingCash).toLocaleString('en-IN')}</p>
                          </div>
                        </div>
                      )}
                      {status?.startingCash == null && !status?.hasTransactions && isOwnerOrAdmin && (
                        <button
                          onClick={() => {
                            setStartingCashAmount('');
                            setShowStartingCashModal(store);
                          }}
                          disabled={actionLoading === storeId || startingCashLoading}
                          className="px-4 py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2 text-sm"
                        >
                          <Banknote className="w-5 h-5" />
                          <span className="hidden sm:inline">Set Cash</span>
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          const isAtLocation = await verifyLocation(storeId);
                          if (isAtLocation) {
                            openStoreModalWithPreset(store, storeId);
                          }
                        }}
                        disabled={actionLoading === storeId || locationVerifying}
                        className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
                      >
                        {locationVerifying ? (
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
              )}


              {/* Weekly Grid */}
              <div className="bg-slate-800 rounded-2xl overflow-hidden overflow-x-auto sm:overflow-x-hidden no-scrollbar"
                ref={el => {
                  // Auto-scroll to today on mobile
                  if (el && window.innerWidth < 640) {
                    const todayEl = el.querySelector('[data-today="true"]');
                    if (todayEl) {
                      todayEl.scrollIntoView({ inline: 'center', block: 'nearest' });
                    }
                  }
                }}
              >
                {/* Header Row */}
                <div className="flex sm:grid sm:grid-cols-7 gap-px bg-slate-700">
                  {weekDays.map(day => (
                    <div
                      key={day.date}
                      data-today={day.isToday || undefined}
                      className={`min-w-[5.5rem] flex-shrink-0 sm:min-w-0 sm:flex-shrink px-2 py-3 text-center ${
                        day.isToday ? 'bg-indigo-600' : 'bg-slate-800'
                      }`}
                    >
                      <div className={`text-xs font-bold ${day.isToday ? 'text-white' : 'text-slate-400'}`}>
                        {day.dayShort}
                      </div>
                      <div className={`text-lg font-black ${day.isToday ? 'text-white' : 'text-slate-300'}`}>
                        {day.dayNum}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Status Row */}
                <div className="flex sm:grid sm:grid-cols-7 gap-px bg-slate-700">
                  {weekDays.map(day => (
                    <div
                      key={`status-${day.date}`}
                      className={`min-w-[5.5rem] flex-shrink-0 sm:min-w-0 sm:flex-shrink p-3 ${day.isToday ? 'bg-slate-800/80' : 'bg-slate-900/50'} ${
                        day.isFuture ? 'opacity-50' : ''
                      }`}
                    >
                      {/* Status Badge */}
                      <div className="mb-2">
                        {day.continuedFromPrev && !day.openedAt ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-400">
                            ← {day.prevDayClosedAt ? 'Closed' : 'Open'}
                          </span>
                        ) : (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          day.status === 'closed' ? 'bg-emerald-500/20 text-emerald-400' :
                          day.status === 'open' && day.crossesMidnight ? 'bg-indigo-500/20 text-indigo-400' :
                          day.status === 'open' ? 'bg-orange-500/20 text-orange-400' :
                          day.status === 'future' ? 'bg-slate-700 text-slate-500' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {day.status === 'closed' && <CheckCircle2 className="w-3 h-3" />}
                          {day.status === 'open' && <DoorOpen className="w-3 h-3" />}
                          {day.status === 'closed' ? 'Closed' :
                           day.status === 'open' && day.crossesMidnight ? 'Open →' :
                           day.status === 'open' ? 'Opened' :
                           day.status === 'future' ? '-' : 'Not Open'}
                        </span>
                        )}
                      </div>

                      {/* Continued from previous day (cross-midnight close) */}
                      {day.continuedFromPrev && !day.openedAt && (
                        <div className="space-y-1.5 text-[10px]">
                          <div>
                            <div className="text-indigo-400 uppercase tracking-wide">← Prev Day Close</div>
                            <div className="text-white font-medium truncate">
                              {day.prevDayClosedAt ? formatTimeShort(day.prevDayClosedAt) : 'Still open'}
                            </div>
                            {day.prevDayClosingCash != null && (
                              <div className="text-amber-400 font-bold">₹{Number(day.prevDayClosingCash).toLocaleString('en-IN')}</div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Day Details - Open/Close Times, Cash and View Button */}
                      {!day.isFuture && day.status !== 'not_opened' && !(day.continuedFromPrev && !day.openedAt) && (
                        <div className="space-y-1.5 text-[10px]">
                          <div>
                            <div className="text-slate-500 uppercase tracking-wide">Open</div>
                            <div className="text-white font-medium truncate">
                              {formatTimeShort(day.openedAt)}
                            </div>
                            {day.openingCash != null && (
                              <div className="text-emerald-400 font-bold">₹{Number(day.openingCash).toLocaleString('en-IN')}</div>
                            )}
                          </div>
                          <div>
                            <div className="text-slate-500 uppercase tracking-wide">Close</div>
                            <div className="text-white font-medium truncate">
                              {day.status === 'closed' ? (
                                <>
                                  {formatTimeShort(day.closedAt)}
                                  {day.crossesMidnight && <span className="text-indigo-400 ml-0.5">+1d</span>}
                                </>
                              ) : '-'}
                            </div>
                            {day.status === 'closed' && day.closingCash != null && (
                              <div className="text-amber-400 font-bold">₹{Number(day.closingCash).toLocaleString('en-IN')}</div>
                            )}
                          </div>
                          {day.autoClosed && (
                            <div className="text-amber-500 text-[9px] font-medium">Auto-closed</div>
                          )}
                          {day.crossesMidnight && day.status === 'open' && (
                            <div className="text-indigo-400 text-[9px] font-medium animate-pulse">→ Next day</div>
                          )}
                          <button
                            onClick={() => setSelectedDayView({ storeId, day })}
                            className="w-full mt-1 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded transition-colors"
                          >
                            View
                          </button>
                        </div>
                      )}

                      {/* Today's Action Button */}
                      {day.isToday && day.status === 'not_opened' && canOpenStore && (
                        <button
                          onClick={async () => {
                            const isAtLocation = await verifyLocation(storeId);
                            if (isAtLocation) {
                              openStoreModalWithPreset(store, storeId);
                            }
                          }}
                          disabled={actionLoading === storeId || locationVerifying}
                          className="mt-2 w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
                        >
                          {locationVerifying ? 'Verifying...' : 'Open'}
                        </button>
                      )}


                      {/* Future day placeholder */}
                      {day.isFuture && (
                        <div className="text-center py-4">
                          <span className="text-slate-600 text-[10px]">Upcoming</span>
                        </div>
                      )}

                      {/* Not opened day */}
                      {!day.isFuture && day.status === 'not_opened' && !day.isToday && (
                        <div className="text-center py-4">
                          <span className="text-slate-600 text-[10px]">No record</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Expandable Day Details Section */}
              {selectedDayView && selectedDayView.storeId === storeId && (
                <div className="mt-4 bg-slate-800/80 border border-indigo-500/30 rounded-xl p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-lg font-bold text-white">
                      Store Operations {selectedDayView.day.dayName} {selectedDayView.day.dayNum}{getOrdinalSuffix(selectedDayView.day.dayNum)} {new Date(selectedDayView.day.date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                    </h4>
                    <button
                      onClick={() => setSelectedDayView(null)}
                      className="p-1 hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      <AlertCircle className="w-5 h-5 text-slate-400 rotate-45" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {/* Opening Details */}
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-emerald-400 text-xs mb-2">
                        <DoorOpen className="w-4 h-4" />
                        <span className="font-semibold">Opening</span>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">Time</div>
                          <div className="text-white font-bold">{formatTimeShort(selectedDayView.day.openedAt)}</div>
                        </div>
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">By</div>
                          <div className="text-white font-medium text-sm">{selectedDayView.day.openedBy || '-'}</div>
                        </div>
                        {canViewCashAmounts && (
                          <div>
                            <div className="text-slate-500 text-[10px] uppercase">Cash</div>
                            <div className="text-emerald-400 font-bold">
                              {selectedDayView.day.openingCash !== null ? `₹${Number(selectedDayView.day.openingCash).toLocaleString('en-IN')}` : '-'}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Closing Details */}
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-orange-400 text-xs mb-2">
                        <DoorClosed className="w-4 h-4" />
                        <span className="font-semibold">Closing</span>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">Time</div>
                          <div className="text-white font-bold">
                            {selectedDayView.day.status === 'closed' ? formatTimeShort(selectedDayView.day.closedAt) : '-'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">By</div>
                          <div className="text-white font-medium text-sm">
                            {selectedDayView.day.status === 'closed' ? (selectedDayView.day.closedBy || '-') : '-'}
                          </div>
                        </div>
                        {canViewCashAmounts && (
                          <div>
                            <div className="text-slate-500 text-[10px] uppercase">Cash</div>
                            <div className="text-orange-400 font-bold">
                              {selectedDayView.day.closingCash !== null ? `₹${Number(selectedDayView.day.closingCash).toLocaleString('en-IN')}` : '-'}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status */}
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-indigo-400 text-xs mb-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span className="font-semibold">Status</span>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">State</div>
                          <div className={`font-bold ${
                            selectedDayView.day.status === 'closed' ? 'text-emerald-400' :
                            selectedDayView.day.status === 'open' ? 'text-orange-400' : 'text-slate-400'
                          }`}>
                            {selectedDayView.day.status === 'closed' ? 'Closed' :
                             selectedDayView.day.status === 'open' ? 'Open' : 'Not Opened'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">Close Type</div>
                          <div className="text-white font-medium text-sm">
                            {selectedDayView.day.status === 'closed' ? (selectedDayView.day.autoClosed ? 'Auto' : 'Manual') : '-'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Duration */}
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-cyan-400 text-xs mb-2">
                        <Clock className="w-4 h-4" />
                        <span className="font-semibold">Duration</span>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">Hours Open</div>
                          <div className="text-white font-bold">
                            {selectedDayView.day.openedAt && selectedDayView.day.closedAt ? (
                              (() => {
                                const open = new Date(selectedDayView.day.openedAt);
                                const close = new Date(selectedDayView.day.closedAt);
                                const hours = Math.round((close.getTime() - open.getTime()) / (1000 * 60 * 60) * 10) / 10;
                                return `${hours} hrs`;
                              })()
                            ) : selectedDayView.day.status === 'open' ? 'In Progress' : '-'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Today's Actions */}
                  {selectedDayView.day.isToday && (
                    <div className="mt-4 pt-4 border-t border-slate-700">
                      {(() => {
                        const liveStatus = storeStatuses[storeId];
                        const isOpen = liveStatus?.isOpen;
                        
                        if (isOpen) {
                          return (
                            <div className="flex items-center justify-center gap-2 py-3 text-emerald-400 font-bold">
                              <CheckCircle2 className="w-5 h-5" />
                              Store is currently open
                            </div>
                          );
                        } else if (liveStatus?.alreadyClosedToday) {
                          return (
                            <div className="text-center py-3">
                              <div className="flex items-center justify-center gap-2 text-emerald-400 font-bold">
                                <CheckCircle2 className="w-5 h-5" />
                                Store operations completed for today
                              </div>
                              {isOwner && (
                                <button
                                  onClick={() => {
                                    setReverseCloseReason('');
                                    setShowReverseCloseModal(store);
                                  }}
                                  className="mt-2 text-amber-400 hover:text-amber-300 text-xs font-medium underline underline-offset-2 transition-colors"
                                >
                                  Reverse Close (Owner)
                                </button>
                              )}
                            </div>
                          );
                        } else if (canOpenStore) {
                          return (
                            <button
                              onClick={async () => {
                                const isAtLocation = await verifyLocation(storeId);
                                if (isAtLocation) {
                                  openStoreModalWithPreset(store, storeId);
                                }
                              }}
                              disabled={actionLoading === storeId || locationVerifying}
                              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                              {actionLoading === storeId || locationVerifying ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                              ) : (
                                <>
                                  <DoorOpen className="w-5 h-5" />
                                  Open Store
                                </>
                              )}
                            </button>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  )}

                  {/* Previous Session Info - Show for today when store is open */}
                  {selectedDayView.day.isToday && storeStatuses[storeId]?.isOpen && storeStatuses[storeId]?.lastClosedAt && (
                    <div className="mt-4 bg-slate-900/30 border border-slate-700/50 rounded-xl p-3">
                      <div className="text-xs text-slate-400 mb-2 font-medium">Previous Session</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <div className="text-xs text-slate-500">Last Closed</div>
                          <div className="text-sm text-white font-medium">{formatDateTime(storeStatuses[storeId].lastClosedAt)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Closed By</div>
                          <div className="text-sm text-white font-medium truncate">{storeStatuses[storeId].lastClosedBy || '-'}</div>
                        </div>
                        {canViewCashAmounts && (
                          <div>
                            <div className="text-xs text-slate-500">Closing Cash</div>
                            <div className="text-sm text-white font-medium">₹{(storeStatuses[storeId].lastClosingCash || 0).toLocaleString('en-IN')}</div>
                          </div>
                        )}
                        <div>
                          <div className="text-xs text-slate-500">Close Type</div>
                          <div className={`text-sm font-medium ${storeStatuses[storeId].lastAutoClosed ? 'text-amber-400' : 'text-emerald-400'}`}>
                            {storeStatuses[storeId].lastAutoClosed ? 'Auto' : 'Manual'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Stale Store Confirmation Modal */}
      {staleStoreInfo && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-amber-500/50">
            <h3 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-amber-400" />
              Previous Day Not Closed
            </h3>
            <p className="text-slate-300 mb-4">{staleStoreInfo.message}</p>
            <div className="bg-slate-900/50 rounded-xl p-4 mb-5 border border-slate-700">
              <p className="text-sm text-slate-400 mb-1">Cash balance from previous day</p>
              <p className="text-2xl font-bold text-amber-400">₹{staleStoreInfo.carryForwardCash.toLocaleString('en-IN')}</p>
            </div>
            <p className="text-sm text-slate-400 mb-5">
              The previous day will be auto-closed. Would you like to carry forward this cash balance as today's opening cash?
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => handleConfirmStaleClose(true)}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Yes, use ₹{staleStoreInfo.carryForwardCash.toLocaleString('en-IN')} as opening cash
              </button>
              <button
                onClick={() => handleConfirmStaleClose(false)}
                className="w-full py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
              >
                No, I'll enter a different amount
              </button>
              <button
                onClick={() => { setStaleStoreInfo(null); setConfirmStaleClose(false); }}
                className="w-full py-2 px-4 text-slate-400 hover:text-white text-sm transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {showOpenModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <DoorOpen className="w-6 h-6 text-emerald-400" />
              Open Store
            </h3>
            <p className="text-slate-400 mb-4">Opening {showOpenModal.name}</p>

            {/* Previous day auto-close notice */}
            {confirmStaleClose && (
              <div className="bg-amber-900/20 border border-amber-500/30 rounded-xl p-3 mb-4 flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
                <p className="text-amber-300 text-sm">Previous day will be auto-closed when you open the store.</p>
              </div>
            )}

            {/* Location Verified Indicator */}
            {locationStatus === 'verified' && geofenceStatus && (
              <div className="bg-emerald-900/20 border border-emerald-500/30 rounded-xl p-3 mb-4 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                <div>
                  <p className="text-emerald-400 font-bold text-sm">Location Verified</p>
                  <p className="text-slate-400 text-xs">
                    {Math.round(geofenceStatus.distanceFromStoreMeters)}m from store center
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Opening Cash Balance (₹)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    placeholder="0"
                    className="w-full pl-10 pr-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-lg font-bold placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                {showOpenModal && storeStatuses[showOpenModal.storeId || showOpenModal.id]?.lastClosingCash != null ? (
                  <p className="text-xs text-blue-300 mt-1">Auto-filled from last closing cash (₹{Number(storeStatuses[showOpenModal.storeId || showOpenModal.id]?.lastClosingCash).toLocaleString('en-IN')})</p>
                ) : (
                  <p className="text-xs text-slate-500 mt-1">Count the cash in the drawer and enter the amount</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Notes (Optional)</label>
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
                  checked={openingResponsibility}
                  onChange={(e) => setOpeningResponsibility(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-slate-600 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-slate-800"
                />
                <span className="text-sm text-slate-300">
                  I accept responsibility for this opening balance of <span className="font-bold text-white">₹{openingCash || '0'}</span>
                </span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowOpenModal(null);
                  setOpeningCash('');
                  setNotes('');
                  setOpeningResponsibility(false);
                  setConfirmStaleClose(false);
                  setLocationStatus('idle');
                  setGeofenceStatus(null);
                }}
                className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleOpenStore(showOpenModal)}
                disabled={actionLoading !== null || !openingResponsibility || !openingCash}
                className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm & Open'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Set Starting Cash Modal */}
      {showStartingCashModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <Banknote className="w-6 h-6 text-amber-400" />
              Set Starting Cash
            </h3>
            <p className="text-slate-400 mb-4">Pre-set the opening cash for {showStartingCashModal.name} before the store opens.</p>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Starting Cash Amount (₹)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                <input
                  type="number"
                  value={startingCashAmount}
                  onChange={(e) => setStartingCashAmount(e.target.value)}
                  placeholder="0"
                  className="w-full pl-10 pr-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-lg font-bold placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  autoFocus
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">This amount will be pre-filled when the store is opened</p>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowStartingCashModal(null);
                  setStartingCashAmount('');
                }}
                className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSetStartingCash(showStartingCashModal)}
                disabled={startingCashLoading || !startingCashAmount || parseFloat(startingCashAmount) < 0}
                className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {startingCashLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Set Cash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCloseModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700 my-4">
              <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <DoorClosed className="w-6 h-6 text-red-400" />
                Close Store
              </h3>
              <p className="text-slate-400 mb-4">Closing {showCloseModal.name}</p>

              {/* Location Verified Indicator */}
              {locationStatus === 'verified' && geofenceStatus && (
                <div className="bg-emerald-900/20 border border-emerald-500/30 rounded-xl p-3 mb-4 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                  <div>
                    <p className="text-emerald-400 font-bold text-sm">Location Verified</p>
                    <p className="text-slate-400 text-xs">
                      {Math.round(geofenceStatus.distanceFromStoreMeters)}m from store center
                    </p>
                  </div>
                </div>
              )}

              {/* Clocked-In Staff Warning */}
              {clockedInStaff.length > 0 && (
                <div className="bg-red-900/20 border border-red-500/30 rounded-xl p-4 mb-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-red-400 font-bold text-sm">Staff Still Clocked In</p>
                      <p className="text-slate-400 text-xs mb-2">All staff must clock out before closing the store:</p>
                      <ul className="space-y-1 mb-3">
                        {clockedInStaff.map(staff => (
                          <li key={staff.staffId} className="text-slate-300 text-sm flex items-center gap-2">
                            <User className="w-3 h-3 text-slate-500" />
                            {staff.name}
                            <span className="text-slate-500 text-xs">
                              (since {new Date(staff.clockInTime).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true })})
                            </span>
                          </li>
                        ))}
                      </ul>
                      <button
                        onClick={async () => {
                          if (!showCloseModal) return;
                          const storeUuid = showCloseModal.storeId || showCloseModal.id;
                          try {
                            const res = await fetch(`/api/store-operations/force-clockout-all/${storeUuid}`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                forcedBy: currentUser?.id,
                                forcedByName: currentUser?.name
                              })
                            });
                            if (res.ok) {
                              setClockedInStaff([]);
                            } else {
                              const error = await res.json();
                              setErrorMessage(error.message || 'Failed to force logout staff');
                            }
                          } catch (error) {
                            console.error('Error forcing logout:', error);
                            setErrorMessage('Failed to force logout staff');
                          }
                        }}
                        className="w-full py-2 px-3 bg-red-600 hover:bg-red-500 text-white text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Force Logout All Staff ({clockedInStaff.length})
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {/* Expected Balance (Read-only) */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Expected Cash in Drawer (₹)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="text"
                      value={closingCash}
                      readOnly
                      className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl text-white text-lg font-bold cursor-not-allowed opacity-70"
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Opening + Sales Cash - Advances - Expenses</p>
                </div>

                {/* Actual Cash (Editable) */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Actual Cash Counted (₹) *</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      value={actualCash}
                      onChange={(e) => setActualCash(e.target.value)}
                      placeholder="Enter actual cash"
                      className={`w-full pl-10 pr-4 py-3 bg-slate-900 border rounded-xl text-white text-lg font-bold placeholder-slate-500 focus:outline-none ${
                        actualCash && closingCash
                          ? parseFloat(actualCash) === parseFloat(closingCash)
                            ? 'border-green-500 focus:border-green-500'
                            : parseFloat(actualCash) > parseFloat(closingCash)
                              ? 'border-green-500 focus:border-green-500'
                              : 'border-red-500 focus:border-red-500'
                          : 'border-slate-700 focus:border-indigo-500'
                      }`}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Count the physical cash in the drawer</p>
                </div>

                {/* Discrepancy Warning */}
                {actualCash && closingCash && parseFloat(actualCash) !== parseFloat(closingCash) && (
                  <div className={`p-3 rounded-xl border ${parseFloat(actualCash) > parseFloat(closingCash) ? 'bg-green-900/20 border-green-500/30' : 'bg-red-900/20 border-red-500/30'}`}>
                    <div className="flex items-center gap-2">
                      <AlertCircle className={`w-4 h-4 ${parseFloat(actualCash) > parseFloat(closingCash) ? 'text-green-400' : 'text-red-400'}`} />
                      <span className={`text-sm font-bold ${parseFloat(actualCash) > parseFloat(closingCash) ? 'text-green-400' : 'text-red-400'}`}>
                        Cash {parseFloat(actualCash) > parseFloat(closingCash) ? 'Surplus' : 'Shortage'}: ₹{Math.abs(parseFloat(actualCash) - parseFloat(closingCash)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Closing Notes {actualCash && closingCash && parseFloat(actualCash) !== parseFloat(closingCash) ? <span className="text-red-400">*</span> : '(Optional)'}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={actualCash && closingCash && parseFloat(actualCash) !== parseFloat(closingCash) ? "Explain the discrepancy..." : "Any closing notes..."}
                    rows={2}
                    className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-red-500 resize-none"
                  />
                </div>
                
                <label className="flex items-start gap-3 cursor-pointer bg-slate-900/50 p-4 rounded-xl border border-slate-700">
                  <input
                    type="checkbox"
                    checked={closingResponsibility}
                    onChange={(e) => setClosingResponsibility(e.target.checked)}
                    className="mt-0.5 w-5 h-5 rounded border-slate-600 text-red-500 focus:ring-red-500 focus:ring-offset-slate-800"
                  />
                  <span className="text-sm text-slate-300">
                    I accept responsibility for this close out balance of <span className="font-bold text-white">₹{actualCash || '0'}</span>
                  </span>
                </label>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowCloseModal(null);
                    setClosingCash('');
                    setActualCash('');
                    setNotes('');
                    setClosingResponsibility(false);
                    setLocationStatus('idle');
                    setGeofenceStatus(null);
                    setClockedInStaff([]);
                  }}
                  className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => { setShowPreCloseReview(showCloseModal); }}
                  disabled={
                    actionLoading !== null ||
                    !closingResponsibility ||
                    !actualCash ||
                    clockedInStaff.length > 0 ||
                    (actualCash && closingCash && parseFloat(actualCash) !== parseFloat(closingCash) && !notes.trim())
                  }
                  className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : clockedInStaff.length > 0 ? 'Clock Out Staff First' : 'Review & Close'}
                </button>
              </div>
            </div>
          </div>
      )}

      {/* Reverse Close Confirmation Modal */}
      {showReverseCloseModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-amber-500/30">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <DoorOpen className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Reverse Store Closure</h3>
              <p className="text-slate-400 text-sm">
                This will reopen <span className="text-white font-semibold">{showReverseCloseModal.name}</span> and restore any employee shifts that were force-clocked-out during the closure.
              </p>
            </div>
            <div className="mb-4">
              <label className="block text-slate-300 text-sm font-medium mb-2">
                Reason for reversal <span className="text-red-400">*</span>
              </label>
              <textarea
                value={reverseCloseReason}
                onChange={(e) => setReverseCloseReason(e.target.value)}
                placeholder="e.g., Accidentally closed the store"
                rows={3}
                className="w-full bg-slate-900 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowReverseCloseModal(null);
                  setReverseCloseReason('');
                }}
                disabled={reverseCloseLoading}
                className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleReverseClose(showReverseCloseModal)}
                disabled={reverseCloseLoading || !reverseCloseReason.trim()}
                className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {reverseCloseLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm Reversal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {locationError && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-8 h-8 text-orange-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Location Required</h3>
              <p className="text-slate-400">{locationError}</p>
              {geofenceStatus && !geofenceStatus.isWithinGeofence && (
                <div className="mt-4 bg-slate-900/50 rounded-xl p-3">
                  <div className="flex items-center justify-center gap-2 text-orange-400 font-bold">
                    <Navigation className="w-4 h-4" />
                    {Math.round(geofenceStatus.distanceFromStoreMeters)}m from store
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={() => {
                setLocationError(null);
                setLocationStatus('idle');
                setGeofenceStatus(null);
              }}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors"
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Cannot Complete Action</h3>
              <p className="text-slate-400">{errorMessage}</p>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors"
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}

      {/* Pre-Close Review */}
      {showPreCloseReview && showCloseModal && (
        <PreCloseReview
          storeId={showPreCloseReview.storeId || showPreCloseReview.id}
          businessId={currentUser?.businessId || ''}
          storeName={showPreCloseReview.name || showPreCloseReview.storeName || ''}
          onConfirmClose={(physicalCash) => {
            setActualCash(String(physicalCash));
            setShowPreCloseReview(null);
            handleCloseStore(showCloseModal);
          }}
          onCancel={() => setShowPreCloseReview(null)}
        />
      )}
    </div>
  );
};
