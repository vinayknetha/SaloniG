import React from 'react';
import { IndianRupee, TrendingUp } from 'lucide-react';
import { useTodayStats } from '../src/hooks/useTodayStats';

interface TodayStatsDisplayProps {
  businessId?: string;
  storeId?: string;
  employeeId?: string;
}

/**
 * Displays today's revenue and session count.
 * Fetches data from API based on role:
 * - Manager: shows all store sessions (via storeId)
 * - Staff: shows only their sessions (via employeeId)
 */
export const TodayStatsDisplay: React.FC<TodayStatsDisplayProps> = ({ businessId, storeId, employeeId }) => {
  const { sessions, revenue, loading } = useTodayStats({ businessId, storeId, employeeId });

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="min-w-0 bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30 animate-pulse">
          <div className="h-12 bg-slate-700/50 rounded" />
        </div>
        <div className="min-w-0 bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30 animate-pulse">
          <div className="h-12 bg-slate-700/50 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3">
      <div className="min-w-0 bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="p-2 sm:p-2.5 rounded-xl bg-indigo-500/20 flex-shrink-0">
            <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70 truncate">Today's Revenue</p>
            <p className="text-lg sm:text-2xl font-black text-white mt-0.5">₹{revenue.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </div>
      <div className="min-w-0 bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/20 flex-shrink-0">
            <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70 truncate">Sessions</p>
            <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{sessions}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
