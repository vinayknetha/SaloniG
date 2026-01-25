import React, { useState, useEffect } from 'react';
import { Clock, MapPin, ArrowRight, CheckCircle, Building2, Loader2 } from 'lucide-react';
import { formatCurrency } from '../constants';
import { StoreSwitchRecord, ShiftStoreHours } from '../types';

interface ShiftSummaryModalProps {
  isOpen: boolean;
  staffId: string;
  clockId?: string;
  shiftStartTime?: number;
  shiftEndTime?: number;
  totalBreakTime?: number;
  totalRevenue?: number;
  totalSessions?: number;
  onClose: () => void;
}

export const ShiftSummaryModal: React.FC<ShiftSummaryModalProps> = ({
  isOpen,
  staffId,
  clockId,
  shiftStartTime,
  shiftEndTime,
  totalBreakTime = 0,
  totalRevenue = 0,
  totalSessions = 0,
  onClose
}) => {
  const [loading, setLoading] = useState(true);
  const [switches, setSwitches] = useState<StoreSwitchRecord[]>([]);
  const [storeHours, setStoreHours] = useState<ShiftStoreHours[]>([]);

  useEffect(() => {
    if (isOpen && staffId) {
      fetchSwitchHistory();
    }
  }, [isOpen, staffId, clockId]);

  const fetchSwitchHistory = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (clockId) params.append('clockId', clockId);
      
      const response = await fetch(`/api/clock/switch-history/${staffId}?${params}`);
      if (response.ok) {
        const data = await response.json();
        const result = data.data || data;
        setSwitches(result.switches || []);
        setStoreHours(result.storeHours || []);
      }
    } catch (error) {
      console.error('Error fetching switch history:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const formatTime = (timestamp?: number) => {
    if (!timestamp) return '--:--';
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDuration = (ms: number) => {
    const totalMinutes = Math.floor(ms / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) return `${minutes}m`;
    return `${hours}h ${minutes}m`;
  };

  const totalWorkTime = shiftEndTime && shiftStartTime 
    ? shiftEndTime - shiftStartTime - totalBreakTime 
    : 0;

  const hasStoreSwitches = switches.length > 0 || storeHours.length > 1;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-900/50 to-slate-900 p-6 border-b border-slate-700">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-green-500/20 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-7 h-7 text-green-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Shift Complete!</h2>
              <p className="text-slate-400 text-sm">
                {shiftStartTime && new Date(shiftStartTime).toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short'
                })}
              </p>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="p-4 border-b border-slate-700/50">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">Work Time</p>
              <p className="text-lg font-bold text-indigo-400">{formatDuration(totalWorkTime)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">Sessions</p>
              <p className="text-lg font-bold text-white">{totalSessions}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">Revenue</p>
              <p className="text-lg font-bold text-green-400">{formatCurrency(totalRevenue)}</p>
            </div>
          </div>
        </div>

        {/* Shift Timeline */}
        <div className="p-4 border-b border-slate-700/50">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <span className="text-slate-400">Clock In</span>
              <span className="font-mono font-bold text-white">{formatTime(shiftStartTime)}</span>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-600" />
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Clock Out</span>
              <span className="font-mono font-bold text-white">{formatTime(shiftEndTime)}</span>
            </div>
          </div>
          {totalBreakTime > 0 && (
            <p className="text-xs text-slate-500 mt-2 text-center">
              Break time: {formatDuration(totalBreakTime)}
            </p>
          )}
        </div>

        {/* Store Hours Breakdown - only show if worked at multiple stores */}
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
          </div>
        ) : hasStoreSwitches && (
          <div className="p-4 border-b border-slate-700/50">
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white">Hours by Store</h3>
            </div>
            <div className="space-y-2">
              {storeHours.map((store, idx) => (
                <div key={idx} className="flex items-center justify-between bg-slate-800/50 rounded-xl px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-indigo-400"></div>
                    <span className="text-sm text-slate-300">{store.storeName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-500">
                      {formatTime(store.startTime)} - {formatTime(store.endTime)}
                    </span>
                    <span className="font-mono font-bold text-indigo-400">
                      {store.hoursWorked.toFixed(1)}h
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Store Switches Timeline */}
            {switches.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-700/50">
                <p className="text-xs text-slate-500 uppercase font-bold mb-2">Store Switches</p>
                <div className="space-y-1">
                  {switches.map((sw, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-400">
                      <MapPin className="w-3 h-3" />
                      <span>{formatTime(sw.switchedAt)}</span>
                      <span className="text-slate-500">→</span>
                      <span className="text-slate-300">{sw.toStoreName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="p-4">
          <button
            onClick={onClose}
            className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors shadow-lg"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
