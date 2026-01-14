import React, { useState, useEffect } from 'react';
import { Store, Employee, GeofenceStatus } from '../types';
import { DoorOpen, DoorClosed, Clock, CheckCircle2, AlertCircle, Loader2, IndianRupee, MapPin, Navigation, User, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { StoreClosingBanner } from './StoreClosingBanner';

interface StoreOpenDashboardProps {
  stores: Store[];
  staff: Employee[];
  currentUser: Employee | null;
}

interface StoreStatus {
  storeId: string;
  isOpen: boolean;
  openedAt?: string;
  openedBy?: string;
  closedAt?: string;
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
}

export const StoreOpenDashboard: React.FC<StoreOpenDashboardProps> = ({ stores, staff, currentUser }) => {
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
  const [notes, setNotes] = useState<string>('');
  const [showOpenModal, setShowOpenModal] = useState<Store | null>(null);
  const [showCloseModal, setShowCloseModal] = useState<Store | null>(null);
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

  // Check if employee has permission to open/close stores
  // Any staff member can open/close unless explicitly disabled (canOpenStore === false)
  const canOpenStore = currentUser?.canOpenStore !== false;
  const canCloseStore = currentUser?.canCloseStore !== false;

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

  const managerStoreId = currentUser?.storeId && currentUser.storeId.includes('-') 
    ? currentUser.storeId 
    : null;

  const managerStores = managerStoreId 
    ? stores.filter(s => s.storeId === managerStoreId || s.id === managerStoreId)
    : stores;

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
    const weekEnd = new Date(currentWeekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    return today >= currentWeekStart && today <= weekEnd;
  };

  // Fetch weekly operations for all stores
  const fetchWeeklyOperations = async () => {
    try {
      const weekEnd = new Date(currentWeekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);

      const startDate = currentWeekStart.toISOString().split('T')[0];
      const endDate = weekEnd.toISOString().split('T')[0];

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
          const dateStr = dayDate.toISOString().split('T')[0];

          dayDate.setHours(0, 0, 0, 0);
          const isToday = dayDate.getTime() === today.getTime();
          const isFuture = dayDate > today;

          // Find operation for this day (compare just the date part)
          const operation = historyData.find((op: any) => {
            const opDate = op.operationDate?.split('T')[0];
            return opDate === dateStr;
          });

          let status: 'open' | 'closed' | 'not_opened' | 'future' = 'not_opened';
          if (isFuture) {
            status = 'future';
          } else if (operation) {
            status = operation.status === 'closed' ? 'closed' : 'open';
          }

          days.push({
            date: dateStr,
            dayName: dayNames[i],
            dayShort: dayShorts[i],
            dayNum: dayDate.getDate(),
            isToday,
            isFuture,
            openedAt: operation?.openedAt || null,
            openedBy: operation?.openedByName || null,
            openingCash: operation?.openingCash ?? null,
            closedAt: operation?.closedAt || null,
            closedBy: operation?.closedByName || null,
            closingCash: operation?.closingCash ?? null,
            status,
            autoClosed: operation?.autoClosed || false
          });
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

  useEffect(() => {
    if (managerStores.length > 0) {
      fetchWeeklyOperations();
    }
  }, [currentWeekStart, managerStores.length]);

  const fetchStoreStatuses = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/store-operations/status');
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

  const handleOpenStore = async (store: Store) => {
    const storeUuid = store.storeId || store.id;
    setActionLoading(storeUuid);
    
    try {
      const res = await fetch('/api/store-operations/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          openedBy: currentUser?.id,
          openedByName: currentUser?.name,
          openingCash: parseFloat(openingCash) || 0,
          notes
        })
      });

      if (res.ok) {
        await fetchStoreStatuses();
        await fetchWeeklyOperations();
        setShowOpenModal(null);
        setOpeningCash('');
        setNotes('');
        setOpeningResponsibility(false);
      } else {
        const error = await res.json();
        setShowOpenModal(null);
        setErrorMessage(error.message || 'Failed to open store');
      }
    } catch (error) {
      console.error('Failed to open store:', error);
      setErrorMessage('Failed to open store. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const fetchExpectedBalance = async (storeId: string) => {
    try {
      const res = await fetch(`/api/store-operations/expected-balance/${storeId}`);
      if (res.ok) {
        const data = await res.json();
        setExpectedBalance(data.expectedBalance || 0);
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
    
    const closeOutBalance = parseFloat(closingCash) || 0;
    
    try {
      const res = await fetch('/api/store-operations/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          closedBy: currentUser?.id,
          closedByName: currentUser?.name,
          closingCash: closeOutBalance,
          closingResponsibility: closingResponsibility,
          notes
        })
      });

      if (res.ok) {
        await fetchStoreStatuses();
        await fetchWeeklyOperations();
        setShowCloseModal(null);
        setClosingCash('');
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
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '--';
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const isToday = date.toDateString() === today.toDateString();
    const isYesterday = date.toDateString() === yesterday.toDateString();
    
    const timeStr = date.toLocaleTimeString('en-IN', { 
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
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex p-4 bg-indigo-500/10 rounded-2xl">
              <Calendar className="w-8 h-8 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white mb-1">Weekly Store Status</h2>
              <p className="text-slate-400">Store operations for the week</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={goToPreviousWeek}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="px-4 py-2 bg-slate-800 rounded-lg min-w-[140px] text-center">
              <span className="text-white font-bold text-sm">{getWeekDateRange()}</span>
            </div>
            <button
              onClick={goToNextWeek}
              disabled={!isCurrentWeek()}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Weekly Calendar Grid */}
        {managerStores.map(store => {
          const storeId = store.storeId || store.id;
          const status = storeStatuses[storeId];
          const weekDays = weeklyOperations[storeId] || [];
          const isOpen = status?.isOpen || false;

          return (
            <div key={storeId} className="mb-6 last:mb-0">
              {/* Store Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${isOpen ? 'bg-emerald-500/20' : 'bg-slate-700'}`}>
                    {isOpen ? (
                      <DoorOpen className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <DoorClosed className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{store.name}</h3>
                    <p className="text-sm text-slate-500">{store.address}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold ${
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

              {/* Quick Action for Today - Shows when store is not open */}
              {!isOpen && !status?.alreadyClosedToday && canOpenStore && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 mb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-emerald-400 font-bold">Store Not Open Yet</p>
                      <p className="text-slate-400 text-sm">Open the store to start today's operations</p>
                    </div>
                    <button
                      onClick={async () => {
                        const isAtLocation = await verifyLocation(storeId);
                        if (isAtLocation) {
                          setShowOpenModal(store);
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
              )}

              {/* Quick Action for Today - Shows when store is open */}
              {isOpen && canCloseStore && (
                <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4 mb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-orange-400 font-bold">Store is Open</p>
                      <p className="text-slate-400 text-sm">Opened at {formatTime(status?.openedAt)} by {status?.openedBy || 'Unknown'}</p>
                    </div>
                    <button
                      onClick={async () => {
                        const isAtLocation = await verifyLocation(storeId);
                        if (isAtLocation) {
                          openCloseModal(store);
                        }
                      }}
                      disabled={actionLoading === storeId || locationVerifying}
                      className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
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

              {/* Weekly Grid */}
              <div className="bg-slate-800 rounded-2xl overflow-hidden">
                {/* Header Row */}
                <div className="grid grid-cols-7 gap-px bg-slate-700">
                  {weekDays.map(day => (
                    <div
                      key={day.date}
                      className={`px-2 py-3 text-center ${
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
                <div className="grid grid-cols-7 gap-px bg-slate-700">
                  {weekDays.map(day => (
                    <div
                      key={`status-${day.date}`}
                      className={`p-3 ${day.isToday ? 'bg-slate-800/80' : 'bg-slate-900/50'} ${
                        day.isFuture ? 'opacity-50' : ''
                      }`}
                    >
                      {/* Status Badge */}
                      <div className="mb-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          day.status === 'closed' ? 'bg-emerald-500/20 text-emerald-400' :
                          day.status === 'open' ? 'bg-orange-500/20 text-orange-400' :
                          day.status === 'future' ? 'bg-slate-700 text-slate-500' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {day.status === 'closed' && <CheckCircle2 className="w-3 h-3" />}
                          {day.status === 'open' && <DoorOpen className="w-3 h-3" />}
                          {day.status === 'closed' ? 'Closed' :
                           day.status === 'open' ? 'Opened' :
                           day.status === 'future' ? '-' : 'Not Open'}
                        </span>
                      </div>

                      {/* Day Details - Open/Close Times and View Button */}
                      {!day.isFuture && day.status !== 'not_opened' && (
                        <div className="space-y-1.5 text-[10px]">
                          <div>
                            <div className="text-slate-500 uppercase tracking-wide">Open</div>
                            <div className="text-white font-medium truncate">
                              {formatTimeShort(day.openedAt)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500 uppercase tracking-wide">Close</div>
                            <div className="text-white font-medium truncate">
                              {day.status === 'closed' ? formatTimeShort(day.closedAt) : '-'}
                            </div>
                          </div>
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
                              setShowOpenModal(store);
                            }
                          }}
                          disabled={actionLoading === storeId || locationVerifying}
                          className="mt-2 w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
                        >
                          {locationVerifying ? 'Verifying...' : 'Open'}
                        </button>
                      )}

                      {day.isToday && day.status === 'open' && canCloseStore && (
                        <button
                          onClick={async () => {
                            const isAtLocation = await verifyLocation(storeId);
                            if (isAtLocation) {
                              openCloseModal(store);
                            }
                          }}
                          disabled={actionLoading === storeId || locationVerifying}
                          className="mt-2 w-full py-1.5 bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
                        >
                          {locationVerifying ? 'Verifying...' : 'Close'}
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
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">Cash</div>
                          <div className="text-emerald-400 font-bold">
                            {selectedDayView.day.openingCash !== null ? `₹${Number(selectedDayView.day.openingCash).toLocaleString('en-IN')}` : '-'}
                          </div>
                        </div>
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
                        <div>
                          <div className="text-slate-500 text-[10px] uppercase">Cash</div>
                          <div className="text-orange-400 font-bold">
                            {selectedDayView.day.closingCash !== null ? `₹${Number(selectedDayView.day.closingCash).toLocaleString('en-IN')}` : '-'}
                          </div>
                        </div>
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
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Today's Store Operations - Only show on current week for quick actions */}
      {isCurrentWeek() && (
      <div className="bg-slate-900/50 border border-indigo-500/20 rounded-3xl p-6 sm:p-8 mb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">Store Operations</h2>
            <p className="text-slate-400">Open or close your store for the day</p>
          </div>
          <div className="hidden sm:flex p-4 bg-indigo-500/10 rounded-2xl">
            <DoorOpen className="w-8 h-8 text-indigo-400" />
          </div>
        </div>

        <div className="grid gap-4">
          {managerStores.map(store => {
            const storeUuid = store.storeId || store.id;
            const status = storeStatuses[storeUuid];
            const isOpen = status?.isOpen || false;

            return (
              <div 
                key={storeUuid}
                className={`bg-slate-800 rounded-2xl border-2 transition-all ${
                  isOpen 
                    ? 'border-emerald-500/50 shadow-lg shadow-emerald-500/10' 
                    : 'border-slate-700'
                }`}
              >
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-xl ${isOpen ? 'bg-emerald-500/20' : 'bg-slate-700'}`}>
                        {isOpen ? (
                          <DoorOpen className="w-6 h-6 text-emerald-400" />
                        ) : (
                          <DoorClosed className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">{store.name}</h3>
                        <p className="text-sm text-slate-400">{store.address}</p>
                      </div>
                    </div>
                    <div className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide ${
                      isOpen
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-slate-700 text-slate-400'
                    }`}>
                      {isOpen ? 'Open' : status?.autoClosed ? 'Auto-Closed' : 'Closed'}
                    </div>
                  </div>

                  {/* Store Closing Banner - show when open and has closing time */}
                  {isOpen && status?.closingTime && canCloseStore && (
                    <StoreClosingBanner
                      storeName={store.name}
                      closingTime={status.closingTime}
                      storeId={storeUuid}
                      onCloseStore={async () => {
                        const isAtLocation = await verifyLocation(storeUuid);
                        if (isAtLocation) {
                          openCloseModal(store);
                        }
                      }}
                    />
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        <Clock className="w-3.5 h-3.5" />
                        {isOpen ? 'Opened At' : 'Last Closed'}
                      </div>
                      <p className="text-white font-bold text-sm">
                        {isOpen ? formatTime(status?.openedAt) : formatDateTime(status?.closedAt || status?.lastClosedAt)}
                      </p>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        <User className="w-3.5 h-3.5" />
                        {isOpen ? 'Opened By' : 'Closed By'}
                      </div>
                      <p className="text-white font-bold text-sm truncate">
                        {isOpen ? (status?.openedBy || '-') : (status?.lastClosedBy || '-')}
                      </p>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        <IndianRupee className="w-3.5 h-3.5" />
                        {isOpen ? 'Opening Cash' : 'Closing Cash'}
                      </div>
                      <p className="text-white font-bold">₹ {(isOpen ? (status?.openingCash || 0) : (status?.lastClosingCash || status?.closingCash || 0)).toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        {isOpen ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        Status
                      </div>
                      <p className={`font-bold ${isOpen ? 'text-emerald-400' : status?.lastAutoClosed ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {isOpen ? 'Operational' : status?.lastAutoClosed ? 'Auto-Closed' : 'Closed'}
                      </p>
                    </div>
                  </div>

                  {/* Show last closed info when store is currently open */}
                  {isOpen && status?.lastClosedAt && (
                    <div className="bg-slate-900/30 border border-slate-700/50 rounded-xl p-3 mb-4">
                      <div className="text-xs text-slate-400 mb-2 font-medium">Previous Session</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <div className="text-xs text-slate-500">Last Closed</div>
                          <div className="text-sm text-white font-medium">{formatDateTime(status.lastClosedAt)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Closed By</div>
                          <div className="text-sm text-white font-medium truncate">{status.lastClosedBy || '-'}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Closing Cash</div>
                          <div className="text-sm text-white font-medium">₹ {(status.lastClosingCash || 0).toLocaleString('en-IN')}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-500">Close Type</div>
                          <div className={`text-sm font-medium ${status.lastAutoClosed ? 'text-amber-400' : 'text-emerald-400'}`}>
                            {status.lastAutoClosed ? 'Auto-Closed' : 'Manual'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {status?.notes && (
                    <div className="bg-slate-900/50 rounded-xl p-3 mb-4">
                      <p className="text-sm text-slate-300">{status.notes}</p>
                    </div>
                  )}

                  <div className="flex gap-3">
                    {isOpen ? (
                      <button
                        onClick={async () => {
                          const storeIdToCheck = store.storeId || store.id;
                          const isAtLocation = await verifyLocation(storeIdToCheck);
                          if (isAtLocation) {
                            openCloseModal(store);
                          }
                        }}
                        disabled={actionLoading === storeUuid || locationVerifying || !canCloseStore}
                        className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {actionLoading === storeUuid || locationVerifying ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <>
                            <DoorClosed className="w-5 h-5" />
                            {!canCloseStore ? 'No Permission' : 'Close Store'}
                          </>
                        )}
                      </button>
                    ) : status?.alreadyClosedToday ? (
                      <div className="flex-1">
                        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 mb-3">
                          <div className="flex items-center gap-2 text-emerald-400 font-bold mb-3">
                            <CheckCircle2 className="w-5 h-5" />
                            Store Close Completed for Today
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            <div className="bg-slate-900/50 rounded-lg p-3">
                              <div className="text-slate-400 text-xs mb-1">Opened At</div>
                              <div className="text-white font-bold">{formatDateTime(status.openedAt)}</div>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                              <div className="text-slate-400 text-xs mb-1">Opened By</div>
                              <div className="text-white font-bold truncate">{status.openedBy || '-'}</div>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                              <div className="text-slate-400 text-xs mb-1">Opening Balance</div>
                              <div className="text-white font-bold">₹{(status.openingCash || 0).toLocaleString('en-IN')}</div>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                              <div className="text-slate-400 text-xs mb-1">Closed At</div>
                              <div className="text-white font-bold">{formatDateTime(status.closedAt)}</div>
                            </div>
                            <div className="bg-slate-900/50 rounded-lg p-3">
                              <div className="text-slate-400 text-xs mb-1">Closing Cash</div>
                              <div className="text-white font-bold">₹{(status.closingCash || 0).toLocaleString('en-IN')}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={async () => {
                          const storeIdToCheck = store.storeId || store.id;
                          const isAtLocation = await verifyLocation(storeIdToCheck);
                          if (isAtLocation) {
                            setShowOpenModal(store);
                          }
                        }}
                        disabled={actionLoading === storeUuid || locationVerifying || !canOpenStore}
                        className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {actionLoading === storeUuid || locationVerifying ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <>
                            <DoorOpen className="w-5 h-5" />
                            {!canOpenStore ? 'No Permission' : 'Open Store'}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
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
                <p className="text-xs text-slate-500 mt-1">Count the cash in the drawer and enter the amount</p>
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
                    <div>
                      <p className="text-red-400 font-bold text-sm">Staff Still Clocked In</p>
                      <p className="text-slate-400 text-xs mb-2">All staff must clock out before closing the store:</p>
                      <ul className="space-y-1">
                        {clockedInStaff.map(staff => (
                          <li key={staff.staffId} className="text-slate-300 text-sm flex items-center gap-2">
                            <User className="w-3 h-3 text-slate-500" />
                            {staff.name}
                            <span className="text-slate-500 text-xs">
                              (since {new Date(staff.clockInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Close Out Balance (₹)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      value={closingCash}
                      onChange={(e) => setClosingCash(e.target.value)}
                      placeholder="0"
                      className="w-full pl-10 pr-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-lg font-bold placeholder-slate-500 focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Count the physical cash in the drawer</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Closing Notes (Optional)</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any closing notes..."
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
                    I accept responsibility for this close out balance of <span className="font-bold text-white">₹{closingCash || '0'}</span>
                  </span>
                </label>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowCloseModal(null);
                    setClosingCash('');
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
                  onClick={() => handleCloseStore(showCloseModal)}
                  disabled={actionLoading !== null || !closingResponsibility || !closingCash || clockedInStaff.length > 0}
                  className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : clockedInStaff.length > 0 ? 'Clock Out Staff First' : 'Confirm & Close'}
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
    </div>
  );
};
