import React, { useState, useEffect } from 'react';
import { Store, Employee } from '../types';
import { DoorOpen, DoorClosed, Clock, CheckCircle2, AlertCircle, Loader2, IndianRupee } from 'lucide-react';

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
}

export const StoreOpenDashboard: React.FC<StoreOpenDashboardProps> = ({ stores, staff, currentUser }) => {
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
    
    const actualBalance = parseFloat(closingCash) || 0;
    const variance = actualBalance - expectedBalance;
    
    try {
      const res = await fetch('/api/store-operations/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: storeUuid,
          closedBy: currentUser?.id,
          closedByName: currentUser?.name,
          closingCash: actualBalance,
          expectedBalance,
          varianceAmount: variance,
          varianceReason: variance !== 0 ? varianceReason : '',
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
        setVarianceReason('');
        setExpectedBalance(0);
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

  return (
    <div className="animate-in fade-in duration-500">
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
                      {isOpen ? 'Open' : 'Closed'}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        <Clock className="w-3.5 h-3.5" />
                        {isOpen ? 'Opened At' : 'Last Closed'}
                      </div>
                      <p className="text-white font-bold text-sm">
                        {isOpen ? formatTime(status?.openedAt) : formatDateTime(status?.closedAt)}
                      </p>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        <IndianRupee className="w-3.5 h-3.5" />
                        {isOpen ? 'Opening Cash' : 'Closing Cash'}
                      </div>
                      {isOpen ? (
                        <div className="flex items-center gap-1">
                          <span className="text-white font-bold">₹</span>
                          <input
                            type="number"
                            min="0"
                            max="15000"
                            value={editableCash[storeUuid] ?? (status?.openingCash || '')}
                            onChange={(e) => {
                              let val = parseFloat(e.target.value);
                              if (val < 0) val = 0;
                              if (val > 15000) val = 15000;
                              setEditableCash(prev => ({ ...prev, [storeUuid]: isNaN(val) ? '' : String(val) }));
                            }}
                            onBlur={() => {
                              let amount = parseFloat(editableCash[storeUuid] || '0');
                              if (isNaN(amount) || amount < 0) amount = 0;
                              if (amount > 15000) amount = 15000;
                              handleUpdateOpeningCash(storeUuid, amount);
                            }}
                            placeholder="0"
                            className="w-20 bg-transparent text-white font-bold focus:outline-none focus:bg-slate-800 rounded px-1 border-b border-transparent focus:border-indigo-500"
                          />
                        </div>
                      ) : (
                        <p className="text-white font-bold">₹ {(status?.openingCash || 0).toLocaleString('en-IN')}</p>
                      )}
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
                        {isOpen ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        Status
                      </div>
                      <p className={`font-bold ${isOpen ? 'text-emerald-400' : 'text-emerald-400'}`}>
                        {isOpen ? 'Operational' : 'Successfully Closed'}
                      </p>
                    </div>
                  </div>

                  {status?.notes && (
                    <div className="bg-slate-900/50 rounded-xl p-3 mb-4">
                      <p className="text-sm text-slate-300">{status.notes}</p>
                    </div>
                  )}

                  <div className="flex gap-3">
                    {isOpen ? (
                      <button
                        onClick={() => openCloseModal(store)}
                        disabled={actionLoading === storeUuid}
                        className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {actionLoading === storeUuid ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <>
                            <DoorClosed className="w-5 h-5" />
                            Close Store
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        onClick={() => setShowOpenModal(store)}
                        disabled={actionLoading === storeUuid}
                        className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {actionLoading === storeUuid ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <>
                            <DoorOpen className="w-5 h-5" />
                            Open Store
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
            <p className="text-slate-400 mb-6">Opening {showOpenModal.name}</p>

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

      {showCloseModal && (() => {
        const actualBalance = parseFloat(closingCash) || 0;
        const variance = actualBalance - expectedBalance;
        const hasVariance = closingCash && variance !== 0;
        
        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-slate-700 my-4">
              <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <DoorClosed className="w-6 h-6 text-red-400" />
                Close Store
              </h3>
              <p className="text-slate-400 mb-6">Closing {showCloseModal.name}</p>

              <div className="space-y-4">
                <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700">
                  <div className="text-xs text-slate-400 mb-1">Expected Balance</div>
                  <div className="text-2xl font-bold text-white">₹{expectedBalance.toLocaleString('en-IN')}</div>
                  <div className="text-xs text-slate-500 mt-1">Opening cash + today's cash transactions</div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Actual Cash Balance (₹)</label>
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
                
                {closingCash && (
                  <div className={`rounded-xl p-4 border ${
                    variance === 0 
                      ? 'bg-emerald-500/10 border-emerald-500/30' 
                      : variance > 0 
                        ? 'bg-blue-500/10 border-blue-500/30'
                        : 'bg-red-500/10 border-red-500/30'
                  }`}>
                    <div className="text-xs text-slate-400 mb-1">Variance</div>
                    <div className={`text-xl font-bold ${
                      variance === 0 
                        ? 'text-emerald-400' 
                        : variance > 0 
                          ? 'text-blue-400'
                          : 'text-red-400'
                    }`}>
                      {variance === 0 ? 'No variance' : `${variance > 0 ? '+' : ''}₹${variance.toLocaleString('en-IN')}`}
                    </div>
                  </div>
                )}
                
                {hasVariance && (
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Reason for Variance *</label>
                    <textarea
                      value={varianceReason}
                      onChange={(e) => setVarianceReason(e.target.value)}
                      placeholder="Explain the difference (e.g., gave change, customer left, etc.)"
                      rows={2}
                      className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-red-500 resize-none"
                    />
                  </div>
                )}
                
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
                    I accept responsibility for this closing balance of <span className="font-bold text-white">₹{closingCash || '0'}</span>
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
                    setVarianceReason('');
                    setExpectedBalance(0);
                  }}
                  className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleCloseStore(showCloseModal)}
                  disabled={actionLoading !== null || !closingResponsibility || !closingCash || (hasVariance && !varianceReason)}
                  className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm & Close'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
