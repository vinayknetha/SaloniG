import React, { useState, useEffect } from 'react';
import { Store } from '../types';
import { DoorOpen, DoorClosed, Clock, Loader2 } from 'lucide-react';

interface StoreStatusWidgetProps {
  stores: Store[];
  onViewDetails?: () => void;
  onStoreClick?: (storeId: string) => void;
}

interface StoreStatus {
  storeId: string;
  isOpen: boolean;
  openedAt?: string;
  closedAt?: string;
  openedBy?: string;
}

export const StoreStatusWidget: React.FC<StoreStatusWidgetProps> = ({ stores, onViewDetails, onStoreClick }) => {
  const [storeStatuses, setStoreStatuses] = useState<Record<string, StoreStatus>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStoreStatuses();
    // Refresh every 2 minutes
    const interval = setInterval(fetchStoreStatuses, 120000);
    return () => clearInterval(interval);
  }, []);

  const fetchStoreStatuses = async () => {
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

  const formatTime = (dateStr?: string) => {
    if (!dateStr) return '--';
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const openStores = stores.filter(s => {
    const storeId = s.storeId || s.id;
    return storeStatuses[storeId]?.isOpen;
  });

  const closedStores = stores.filter(s => {
    const storeId = s.storeId || s.id;
    return !storeStatuses[storeId]?.isOpen;
  });

  if (loading) {
    return (
      <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
        <div className="flex items-center justify-center py-4">
          <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <DoorOpen className="w-5 h-5 text-indigo-400" />
          Store Status
        </h3>
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-full">
            {openStores.length} Open
          </span>
          <span className="px-2 py-1 bg-slate-600/50 text-slate-400 text-xs font-bold rounded-full">
            {closedStores.length} Closed
          </span>
        </div>
      </div>

      <div className="space-y-2">
        {stores.map(store => {
          const storeId = store.storeId || store.id;
          const status = storeStatuses[storeId];
          const isOpen = status?.isOpen || false;

          return (
            <div
              key={storeId}
              onClick={() => onStoreClick?.(storeId)}
              className={`flex items-center justify-between p-3 rounded-xl transition-all ${
                onStoreClick ? 'cursor-pointer hover:ring-2 hover:ring-indigo-500/50 active:scale-[0.98]' : ''
              } ${
                isOpen
                  ? 'bg-emerald-500/10 border border-emerald-500/30'
                  : 'bg-slate-900/50 border border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isOpen ? 'bg-emerald-500/20' : 'bg-slate-700'}`}>
                  {isOpen ? (
                    <DoorOpen className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <DoorClosed className="w-4 h-4 text-slate-500" />
                  )}
                </div>
                <div>
                  <p className="font-semibold text-white text-sm">{store.name}</p>
                  {isOpen && status?.openedAt && (
                    <p className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Opened at {formatTime(status.openedAt)}
                    </p>
                  )}
                  {!isOpen && (
                    <p className="text-xs text-amber-400">Yet to open today</p>
                  )}
                </div>
              </div>
              <div className={`px-2 py-1 rounded-full text-xs font-bold ${
                isOpen
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/20 text-amber-400'
              }`}>
                {isOpen ? 'OPEN' : 'CLOSED'}
              </div>
            </div>
          );
        })}
      </div>

      {onViewDetails && (
        <button
          onClick={onViewDetails}
          className="w-full mt-4 py-2 text-sm text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
        >
          View Store Operations →
        </button>
      )}
    </div>
  );
};
