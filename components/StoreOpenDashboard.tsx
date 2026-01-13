import React, { useState, useEffect } from 'react';
import { Store, Employee, GeofenceStatus } from '../types';
import { DoorOpen, DoorClosed, Clock, CheckCircle2, AlertCircle, Loader2, IndianRupee, MapPin, Navigation, History, User } from 'lucide-react';
import { StoreOperationsHistory } from './StoreOperationsHistory';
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

export const StoreOpenDashboard: React.FC<StoreOpenDashboardProps> = ({ stores, staff, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'current' | 'history'>('current');
  const [storeStatuses, setStoreStatuses] = useState<Record<string, StoreStatus>>({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [openingCash, setOpeningCash] = useState<string>('');
  const [closingCash, setClosingCash] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [showOpenModal, setShowOpenModal] = useState<Store | null>(null);
  const [showCloseModal, setShowCloseModal] = useState<Store | null>(null);
  const [editableCash, setEditableCash] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [openingResponsibility, setOpeningResponsibility] = useState(false);
  const [closingResponsibility, setClosingResponsibility] = useState(false);
  const [varianceReason, setVarianceReason] = useState('');
  const [expectedBalance, setExpectedBalance] = useState<number>(0);
  const [locationVerifying, setLocationVerifying] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'checking' | 'verified' | 'failed'>('idle');
  const [geofenceStatus, setGeofenceStatus] = useState<GeofenceStatus | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Check if employee has permission to open/close stores
  const canOpenStore = currentUser?.canOpenStore ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Manager' ||
    currentUser?.roles?.includes('Owner') ||
    currentUser?.roles?.includes('Manager');

  const canCloseStore = currentUser?.canCloseStore ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Manager' ||
    currentUser?.roles?.includes('Owner') ||
    currentUser?.roles?.includes('Manager');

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

  useEffect(() => {
    fetchStoreStatuses();
  }, []);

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

  const openCloseModal = (store: Store) => {
    const storeUuid = store.storeId || store.id;
    setShowCloseModal(store);
    fetchExpectedBalance(storeUuid);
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

  // Render history tab
  if (activeTab === 'history') {
    return (
      <div className="animate-in fade-in duration-500">
        {/* Tab Navigation */}
        <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl w-fit mb-6">
          <button
            onClick={() => setActiveTab('current')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
              activeTab === 'current'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-700'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            Today's Status
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
              activeTab === 'history'
                ? 'bg-purple-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-700'
            }`}
          >
            <History className="w-4 h-4" />
            History
          </button>
        </div>

        <StoreOperationsHistory
          stores={stores}
          selectedStoreId={managerStoreId || undefined}
        />
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-500">
      {/* Tab Navigation */}
      <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl w-fit mb-6">
        <button
          onClick={() => setActiveTab('current')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
            activeTab === 'current'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700'
          }`}
        >
          <DoorOpen className="w-4 h-4" />
          Today's Status
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
            activeTab === 'history'
              ? 'bg-purple-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700'
          }`}
        >
          <History className="w-4 h-4" />
          History
        </button>
      </div>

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
                      onCloseStore={() => setShowCloseModal(store)}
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
                  }}
                  className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleCloseStore(showCloseModal)}
                  disabled={actionLoading !== null || !closingResponsibility || !closingCash}
                  className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm & Close'}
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
