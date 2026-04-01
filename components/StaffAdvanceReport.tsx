import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  CalendarDays,
  Store as StoreIcon,
  ChevronDown,
} from 'lucide-react';
import type { Store } from '../types';
import { useFiscalPeriod } from '../src/hooks/useFiscalPeriod';

interface StaffAdvanceReportProps {
  businessId?: string;
  stores?: Store[];
  onBack?: () => void;
}

interface StaffItem {
  requesterId: string;
  requesterName: string;
  requesterRole: string;
  totalAmount: number;
  approvedAmount: number;
  pendingAmount: number;
  requestCount: number;
  approvedCount: number;
  lastRequestDate: string;
}

interface StoreItem {
  storeId: string;
  storeName: string;
  totalAmount: number;
  approvedAmount: number;
  rejectedAmount: number;
  count: number;
}

interface MonthItem {
  month: string;
  totalAmount: number;
  approvedAmount: number;
  count: number;
}

interface RecentItem {
  id: string;
  requesterName: string;
  requesterRole: string;
  storeName: string;
  amount: number;
  reason: string;
  status: string;
  requestDate: string;
  processedBy: string;
}

interface ReportData {
  totalAdvances: number;
  totalCount: number;
  approvedTotal: number;
  approvedCount: number;
  pendingTotal: number;
  pendingCount: number;
  rejectedTotal: number;
  rejectedCount: number;
  staffBreakdown: StaffItem[];
  storeBreakdown: StoreItem[];
  monthlyTrend: MonthItem[];
  recentRequests: RecentItem[];
}

const formatINR = (n: number) => `\u20B9${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDate = (d: Date) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const displayDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const displayShortDate = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

type Preset = 'today' | 'yesterday' | 'thisWeek' | 'thisMonth' | 'custom';

function getPresetDates(preset: Preset, fiscalCurrent?: { start: string; end: string } | null): { start: Date; end: Date } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (preset) {
    case 'yesterday': {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return { start: y, end: y };
    }
    case 'thisWeek': {
      const day = today.getDay();
      const mon = new Date(today);
      mon.setDate(mon.getDate() - ((day + 6) % 7));
      return { start: mon, end: today };
    }
    case 'thisMonth':
      if (fiscalCurrent) return { start: new Date(fiscalCurrent.start), end: today < new Date(fiscalCurrent.end) ? today : new Date(fiscalCurrent.end) };
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: today };
    default:
      return { start: today, end: today };
  }
}

const emptyData: ReportData = {
  totalAdvances: 0, totalCount: 0,
  approvedTotal: 0, approvedCount: 0,
  pendingTotal: 0, pendingCount: 0,
  rejectedTotal: 0, rejectedCount: 0,
  staffBreakdown: [], storeBreakdown: [],
  monthlyTrend: [], recentRequests: [],
};

function statusBadge(status: string) {
  const s = status.toUpperCase();
  if (s === 'APPROVED') return { label: 'Approved', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
  if (s === 'REJECTED') return { label: 'Rejected', cls: 'bg-red-500/20 text-red-400 border-red-500/30' };
  return { label: 'Pending', cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' };
}

export const StaffAdvanceReport: React.FC<StaffAdvanceReportProps> = ({ businessId, stores, onBack }) => {
  const { currentPeriod } = useFiscalPeriod(businessId);
  const [preset, setPreset] = useState<Preset>('thisMonth');
  const [startDate, setStartDate] = useState(() => {
    const { start } = getPresetDates('thisMonth');
    return formatDate(start);
  });
  const [endDate, setEndDate] = useState(() => formatDate(new Date()));
  const [storeId, setStoreId] = useState<string>('');
  const [data, setData] = useState<ReportData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);

  const fetchReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId, startDate, endDate });
      if (storeId) params.set('storeId', storeId);
      const res = await fetch(`/api/reports/staff-advances?${params}`);
      const json = await res.json();
      if (json.success) setData(json.data);
      else setData(emptyData);
    } catch {
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  }, [businessId, startDate, endDate, storeId]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handlePreset = (p: Preset) => {
    setPreset(p);
    if (p !== 'custom') {
      const { start, end } = getPresetDates(p, currentPeriod);
      setStartDate(formatDate(start));
      setEndDate(formatDate(end));
    }
  };

  const selectedStoreName = storeId
    ? stores?.find(s => (s.storeId || s.id) === storeId)?.name || 'Store'
    : 'All Stores';

  return (
    <div className="animate-in fade-in duration-500 space-y-4 sm:space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </button>
        )}
        <div className="flex-1">
          <h1 className="text-xl sm:text-2xl font-black text-white">Staff Advances Report</h1>
          <p className="text-slate-400 text-xs sm:text-sm">Monthly advance tracking &amp; status summary</p>
        </div>
      </div>

      {/* Date Presets */}
      <div className="flex flex-wrap gap-2">
        {([
          ['today', 'Today'],
          ['yesterday', 'Yesterday'],
          ['thisWeek', 'This Week'],
          ['thisMonth', 'This Month'],
          ['custom', 'Custom'],
        ] as [Preset, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => handlePreset(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              preset === key
                ? 'bg-amber-600 text-white'
                : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Custom Date Range + Store Filter */}
      <div className="flex flex-wrap gap-3">
        {preset === 'custom' && (
          <>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400">From</label>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400">To</label>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white"
              />
            </div>
          </>
        )}
        {stores && stores.length > 1 && (
          <div className="relative">
            <button
              onClick={() => setStoreDropdownOpen(!storeDropdownOpen)}
              className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <StoreIcon className="w-3.5 h-3.5 text-slate-400" />
              {selectedStoreName}
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {storeDropdownOpen && (
              <div className="absolute z-50 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl min-w-[180px]">
                <button
                  onClick={() => { setStoreId(''); setStoreDropdownOpen(false); }}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${!storeId ? 'text-amber-400 font-semibold' : 'text-slate-200'}`}
                >
                  All Stores
                </button>
                {stores.map(s => (
                  <button
                    key={s.storeId || s.id}
                    onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${storeId === (s.storeId || s.id) ? 'text-amber-400 font-semibold' : 'text-slate-200'}`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Date range label */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <CalendarDays className="w-3.5 h-3.5" />
        {startDate === endDate
          ? displayDate(new Date(startDate + 'T00:00:00'))
          : `${displayDate(new Date(startDate + 'T00:00:00'))} \u2014 ${displayDate(new Date(endDate + 'T00:00:00'))}`}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
        </div>
      ) : data.totalCount === 0 ? (
        /* Empty State */
        <div className="text-center py-16">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4">
            <Banknote className="w-8 h-8 text-slate-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-300 mb-1">No advance requests</h3>
          <p className="text-sm text-slate-500">No staff advance data found for the selected period</p>
        </div>
      ) : (
        <>
          {/* Summary Cards — 2x2 grid */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {/* Total Advances */}
            <div className="bg-gradient-to-br from-amber-600/20 to-amber-900/30 rounded-2xl p-3 sm:p-4 border border-amber-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/20">
                  <Banknote className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-amber-300/70">Total Advances</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalAdvances)}</p>
                  <p className="text-[10px] text-amber-400/60">{data.totalCount} request{data.totalCount !== 1 ? 's' : ''}</p>
                </div>
              </div>
            </div>

            {/* Approved */}
            <div className="bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70">Approved</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.approvedTotal)}</p>
                  <p className="text-[10px] text-emerald-400/60">{data.approvedCount} approved</p>
                </div>
              </div>
            </div>

            {/* Pending */}
            <div className="bg-gradient-to-br from-yellow-600/20 to-yellow-900/30 rounded-2xl p-3 sm:p-4 border border-yellow-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-yellow-500/20">
                  <Clock className="w-4 h-4 text-yellow-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-yellow-300/70">Pending</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.pendingTotal)}</p>
                  <p className="text-[10px] text-yellow-400/60">{data.pendingCount} pending</p>
                </div>
              </div>
            </div>

            {/* Rejected */}
            <div className="bg-gradient-to-br from-red-600/20 to-red-900/30 rounded-2xl p-3 sm:p-4 border border-red-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-red-500/20">
                  <XCircle className="w-4 h-4 text-red-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-red-300/70">Rejected</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.rejectedTotal)}</p>
                  <p className="text-[10px] text-red-400/60">{data.rejectedCount} rejected</p>
                </div>
              </div>
            </div>
          </div>

          {/* Staff Breakdown */}
          {data.staffBreakdown.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">By Staff</h2>
              <div className="space-y-2">
                {data.staffBreakdown.map(staff => {
                  const total = staff.approvedAmount + staff.pendingAmount;
                  const approvedPct = total > 0 ? (staff.approvedAmount / total) * 100 : 0;
                  return (
                    <div key={staff.requesterId} className="bg-slate-800/50 rounded-xl p-3 border border-slate-700/50">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white">{staff.requesterName}</span>
                            {staff.requesterRole && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                {staff.requesterRole}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                            <span>{staff.requestCount} request{staff.requestCount !== 1 ? 's' : ''}</span>
                            <span>&middot;</span>
                            <span>Last: {displayShortDate(staff.lastRequestDate)}</span>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-amber-400 whitespace-nowrap">{formatINR(staff.totalAmount)}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px]">
                        <span className="text-emerald-400">Approved: {formatINR(staff.approvedAmount)}</span>
                        {staff.pendingAmount > 0 && (
                          <span className="text-yellow-400">Pending: {formatINR(staff.pendingAmount)}</span>
                        )}
                      </div>
                      {total > 0 && (
                        <div className="mt-2 h-1.5 rounded-full bg-slate-700/50 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${approvedPct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monthly Trend */}
          {data.monthlyTrend.length > 1 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Monthly Trend</h2>
              <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-left px-3 py-2 text-xs text-slate-400 font-semibold">Month</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Total</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Approved</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.monthlyTrend.map(m => (
                      <tr key={m.month} className="border-b border-slate-700/50 last:border-0">
                        <td className="px-3 py-2 text-slate-200">{m.month}</td>
                        <td className="px-3 py-2 text-right text-white font-semibold">{formatINR(m.totalAmount)}</td>
                        <td className="px-3 py-2 text-right text-emerald-400">{formatINR(m.approvedAmount)}</td>
                        <td className="px-3 py-2 text-right text-slate-400">{m.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Store Breakdown */}
          {!storeId && data.storeBreakdown.length > 1 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">By Store</h2>
              <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-left px-3 py-2 text-xs text-slate-400 font-semibold">Store</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Total</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Approved</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Rejected</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.storeBreakdown.map(s => (
                      <tr key={s.storeId} className="border-b border-slate-700/50 last:border-0">
                        <td className="px-3 py-2 text-slate-200">{s.storeName}</td>
                        <td className="px-3 py-2 text-right text-white font-semibold">{formatINR(s.totalAmount)}</td>
                        <td className="px-3 py-2 text-right text-emerald-400">{formatINR(s.approvedAmount)}</td>
                        <td className="px-3 py-2 text-right text-red-400">{formatINR(s.rejectedAmount)}</td>
                        <td className="px-3 py-2 text-right text-slate-400">{s.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Recent Requests */}
          {data.recentRequests.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Recent Requests</h2>
              <div className="space-y-1.5">
                {data.recentRequests.map(req => {
                  const badge = statusBadge(req.status);
                  return (
                    <div key={req.id} className="bg-slate-800/50 rounded-xl p-3 border border-slate-700/50">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-white">{req.requesterName}</span>
                            {req.requesterRole && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400">
                                {req.requesterRole}
                              </span>
                            )}
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          {req.reason && (
                            <p className="text-xs text-slate-400 mt-0.5 truncate">{req.reason}</p>
                          )}
                          <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                            <span>{displayShortDate(req.requestDate)}</span>
                            <span>&middot;</span>
                            <span>{req.storeName}</span>
                            {req.processedBy && (
                              <>
                                <span>&middot;</span>
                                <span>By: {req.processedBy}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-bold text-amber-400 whitespace-nowrap">{formatINR(req.amount)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
