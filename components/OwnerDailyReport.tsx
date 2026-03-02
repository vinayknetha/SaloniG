import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  IndianRupee,
  Users,
  Heart,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  CalendarDays,
  Store as StoreIcon,
  Banknote,
  Smartphone,
  Globe,
  CreditCard,
  Coins,
  UserCheck,
  Phone,
  Footprints,
  Crown,
} from 'lucide-react';
import { Store } from '../types';

interface OwnerDailyReportProps {
  businessId?: string;
  stores?: Store[];
  onBack?: () => void;
}

interface StaffEntry {
  employeeId: string;
  employeeName: string;
  revenue: number;
  sessions: number;
  tips: number;
  avgTicket: number;
  cash: number;
  upi: number;
  online: number;
  card: number;
  credit: number;
  walkIns: number;
  bookings: number;
  phoneBookings: number;
  topServices: { name: string; count: number }[];
}

interface StoreEntry {
  storeId: string;
  storeName: string;
  revenue: number;
  sessions: number;
  staffCount: number;
  cash: number;
  upi: number;
  online: number;
  card: number;
  credit: number;
}

interface ReportData {
  totalRevenue: number;
  totalSessions: number;
  totalTips: number;
  avgTicket: number;
  cashAmount: number;
  upiAmount: number;
  onlineAmount: number;
  cardAmount: number;
  creditAmount: number;
  walkInCount: number;
  bookingCount: number;
  phoneBookingCount: number;
  staffBreakdown: StaffEntry[];
  storeBreakdown: StoreEntry[];
}

const formatINR = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDate = (d: Date) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const displayDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const isToday = (d: Date) => formatDate(d) === formatDate(new Date());

export const OwnerDailyReport: React.FC<OwnerDailyReportProps> = ({
  businessId,
  stores,
  onBack,
}) => {
  const [date, setDate] = useState<Date>(new Date());
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [storeId, setStoreId] = useState('');
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [expandedStaff, setExpandedStaff] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    setData(null);
    try {
      const params = new URLSearchParams({ businessId, date: formatDate(date) });
      if (storeId) params.set('storeId', storeId);
      const res = await fetch(`/api/reports/owner-daily-report?${params}`);
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      }
    } catch (err) {
      console.error('Failed to fetch owner daily report', err);
    } finally {
      setLoading(false);
    }
  }, [businessId, date, storeId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const goDay = (offset: number) => {
    setDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + offset);
      if (d > new Date()) return prev;
      return d;
    });
  };

  const selectedStoreName = storeId
    ? stores?.find((s) => (s.storeId || s.id) === storeId)?.name || 'Store'
    : 'All Stores';

  const totalPayments =
    (data?.cashAmount || 0) + (data?.upiAmount || 0) + (data?.onlineAmount || 0) + (data?.cardAmount || 0) + (data?.creditAmount || 0);
  const pct = (v: number) => (totalPayments > 0 ? Math.round((v / totalPayments) * 100) : 0);

  const topStaffId = data?.staffBreakdown?.[0]?.employeeId;

  return (
    <div className="min-h-screen bg-slate-950 pb-20">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/50 px-4 py-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button onClick={onBack} className="p-2 -ml-2 rounded-xl hover:bg-slate-800 transition-colors">
              <ArrowLeft className="w-5 h-5 text-slate-400" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-black text-white truncate">Daily Report</h1>
            <p className="text-xs text-slate-500">Staff performance & revenue</p>
          </div>
          {/* Store Filter */}
          {stores && stores.length > 1 && (
            <div className="relative">
              <button
                onClick={() => setStoreDropdownOpen(!storeDropdownOpen)}
                className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <StoreIcon className="w-3.5 h-3.5 text-slate-400" />
                <span className="max-w-[100px] truncate">{selectedStoreName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              {storeDropdownOpen && (
                <div className="absolute right-0 z-50 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl min-w-[180px]">
                  <button
                    onClick={() => { setStoreId(''); setStoreDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors rounded-t-lg ${!storeId ? 'text-cyan-400 font-semibold' : 'text-slate-200'}`}
                  >
                    All Stores
                  </button>
                  {stores.map((s) => (
                    <button
                      key={s.storeId || s.id}
                      onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors last:rounded-b-lg ${storeId === (s.storeId || s.id) ? 'text-cyan-400 font-semibold' : 'text-slate-200'}`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Date picker row */}
        <div className="flex items-center justify-between mt-3">
          <button onClick={() => goDay(-1)} className="p-2 rounded-lg hover:bg-slate-800 transition-colors">
            <ChevronLeft className="w-5 h-5 text-slate-400" />
          </button>
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-semibold text-white">{displayDate(date)}</span>
            {isToday(date) && (
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                Today
              </span>
            )}
          </div>
          <button
            onClick={() => goDay(1)}
            disabled={isToday(date)}
            className="p-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-30"
          >
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pt-4 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
        ) : !data || data.totalSessions === 0 ? (
          /* Empty State */
          <div className="text-center py-20">
            <CalendarDays className="w-12 h-12 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-400 font-semibold">No sessions found</p>
            <p className="text-slate-600 text-sm mt-1">No completed sessions for {displayDate(date)}</p>
          </div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-900/80 rounded-xl p-3 border border-indigo-500/20">
                <div className="flex items-center gap-2 mb-1">
                  <IndianRupee className="w-4 h-4 text-indigo-400" />
                  <span className="text-[10px] uppercase tracking-wider text-indigo-400 font-bold">Revenue</span>
                </div>
                <p className="text-xl font-black text-white">{formatINR(data.totalRevenue)}</p>
              </div>
              <div className="bg-slate-900/80 rounded-xl p-3 border border-blue-500/20">
                <div className="flex items-center gap-2 mb-1">
                  <Users className="w-4 h-4 text-blue-400" />
                  <span className="text-[10px] uppercase tracking-wider text-blue-400 font-bold">Sessions</span>
                </div>
                <p className="text-xl font-black text-white">{data.totalSessions}</p>
              </div>
              <div className="bg-slate-900/80 rounded-xl p-3 border border-pink-500/20">
                <div className="flex items-center gap-2 mb-1">
                  <Heart className="w-4 h-4 text-pink-400" />
                  <span className="text-[10px] uppercase tracking-wider text-pink-400 font-bold">Tips</span>
                </div>
                <p className="text-xl font-black text-white">{formatINR(data.totalTips)}</p>
              </div>
              <div className="bg-slate-900/80 rounded-xl p-3 border border-amber-500/20">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                  <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">Avg Ticket</span>
                </div>
                <p className="text-xl font-black text-white">{formatINR(data.avgTicket)}</p>
              </div>
            </div>

            {/* Payment Breakdown */}
            <div className="bg-slate-900/80 rounded-xl border border-slate-800/50 p-4">
              <h3 className="text-sm font-bold text-white mb-3">Payment Breakdown</h3>
              {/* Stacked progress bar */}
              {totalPayments > 0 && (
                <div className="flex h-2 rounded-full overflow-hidden mb-3">
                  {data.cashAmount > 0 && <div className="bg-emerald-500" style={{ width: `${pct(data.cashAmount)}%` }} />}
                  {data.upiAmount > 0 && <div className="bg-blue-500" style={{ width: `${pct(data.upiAmount)}%` }} />}
                  {data.onlineAmount > 0 && <div className="bg-purple-500" style={{ width: `${pct(data.onlineAmount)}%` }} />}
                  {data.cardAmount > 0 && <div className="bg-orange-500" style={{ width: `${pct(data.cardAmount)}%` }} />}
                  {data.creditAmount > 0 && <div className="bg-amber-500" style={{ width: `${pct(data.creditAmount)}%` }} />}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Cash', amount: data.cashAmount, icon: Banknote, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
                  { label: 'UPI', amount: data.upiAmount, icon: Smartphone, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
                  { label: 'Online', amount: data.onlineAmount, icon: Globe, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
                  { label: 'Card', amount: data.cardAmount, icon: CreditCard, color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
                  { label: 'Credit', amount: data.creditAmount || 0, icon: Coins, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
                ].map((pm) => {
                  const Icon = pm.icon;
                  return (
                    <div key={pm.label} className={`${pm.bg} rounded-lg p-2.5 border ${pm.border}`}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <Icon className={`w-3.5 h-3.5 ${pm.color}`} />
                        <span className={`text-[10px] uppercase tracking-wider font-bold ${pm.color}`}>{pm.label}</span>
                        {totalPayments > 0 && (
                          <span className="text-[10px] text-slate-500 ml-auto">{pct(pm.amount)}%</span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-white">{formatINR(pm.amount)}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Session Types */}
            {(data.walkInCount > 0 || data.bookingCount > 0 || data.phoneBookingCount > 0) && (
              <div className="flex flex-wrap gap-2">
                {data.walkInCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300">
                    <Footprints className="w-3.5 h-3.5 text-slate-400" />
                    Walk-in: {data.walkInCount}
                  </span>
                )}
                {data.bookingCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300">
                    <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                    Booking: {data.bookingCount}
                  </span>
                )}
                {data.phoneBookingCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300">
                    <Phone className="w-3.5 h-3.5 text-green-400" />
                    Phone: {data.phoneBookingCount}
                  </span>
                )}
              </div>
            )}

            {/* Staff Performance */}
            {data.staffBreakdown.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-white mb-3">Staff Performance</h3>
                <div className="space-y-2">
                  {data.staffBreakdown.map((staff, idx) => {
                    const isTop = staff.employeeId === topStaffId && data.staffBreakdown.length > 1;
                    const isExpanded = expandedStaff === staff.employeeId;
                    const staffTotal = staff.cash + staff.upi + staff.online + staff.card;

                    return (
                      <div
                        key={staff.employeeId}
                        className={`bg-slate-900/80 rounded-xl border transition-colors ${isTop ? 'border-cyan-500/40' : 'border-slate-800/50'}`}
                      >
                        <button
                          onClick={() => setExpandedStaff(isExpanded ? null : staff.employeeId)}
                          className="w-full text-left p-3"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-2 min-w-0">
                              {isTop && <Crown className="w-4 h-4 text-cyan-400 flex-shrink-0" />}
                              <div className="min-w-0">
                                <p className="font-bold text-white text-sm truncate">{staff.employeeName || 'Unknown'}</p>
                                <p className="text-[10px] text-slate-500">{staff.sessions} session{staff.sessions !== 1 ? 's' : ''}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <div className="text-right">
                                <p className="text-base font-black text-white">{formatINR(staff.revenue)}</p>
                                {staff.tips > 0 && (
                                  <p className="text-[10px] text-pink-400">+{formatINR(staff.tips)} tips</p>
                                )}
                              </div>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-slate-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-500" />
                              )}
                            </div>
                          </div>

                          {/* Payment pills */}
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {staff.cash > 0 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                                Cash {formatINR(staff.cash)}
                              </span>
                            )}
                            {staff.upi > 0 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">
                                UPI {formatINR(staff.upi)}
                              </span>
                            )}
                            {staff.online > 0 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400">
                                Online {formatINR(staff.online)}
                              </span>
                            )}
                            {staff.card > 0 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400">
                                Card {formatINR(staff.card)}
                              </span>
                            )}
                          </div>
                        </button>

                        {/* Expanded details */}
                        {isExpanded && (
                          <div className="px-3 pb-3 pt-0 border-t border-slate-800/50 mt-0">
                            <div className="pt-3 space-y-2">
                              {/* Session type breakdown */}
                              <div className="flex flex-wrap gap-1.5">
                                {staff.walkIns > 0 && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                                    Walk-in: {staff.walkIns}
                                  </span>
                                )}
                                {staff.bookings > 0 && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                                    Booking: {staff.bookings}
                                  </span>
                                )}
                                {staff.phoneBookings > 0 && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                                    Phone: {staff.phoneBookings}
                                  </span>
                                )}
                              </div>
                              {/* Avg ticket */}
                              <p className="text-[11px] text-slate-500">
                                Avg ticket: <span className="text-slate-300 font-semibold">{formatINR(staff.avgTicket)}</span>
                              </p>
                              {/* Top services */}
                              {staff.topServices && staff.topServices.length > 0 && (
                                <div>
                                  <p className="text-[10px] uppercase tracking-wider text-slate-600 font-bold mb-1">Top Services</p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {staff.topServices.map((svc, i) => (
                                      <span key={i} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                        {svc.name} x{svc.count}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Store Breakdown — only when "All Stores" and multiple stores */}
            {!storeId && data.storeBreakdown.length > 1 && (
              <div>
                <h3 className="text-sm font-bold text-white mb-3">Store Breakdown</h3>
                <div className="overflow-x-auto -mx-4 px-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="text-left py-2 pr-2 text-slate-500 font-semibold">Store</th>
                        <th className="text-right py-2 px-1 text-slate-500 font-semibold">Revenue</th>
                        <th className="text-right py-2 px-1 text-emerald-500/70 font-semibold">Cash</th>
                        <th className="text-right py-2 px-1 text-blue-500/70 font-semibold">UPI</th>
                        <th className="text-right py-2 px-1 text-purple-500/70 font-semibold">Online</th>
                        <th className="text-right py-2 px-1 text-orange-500/70 font-semibold">Card</th>
                        <th className="text-right py-2 px-1 text-slate-500 font-semibold">Sess.</th>
                        <th className="text-right py-2 pl-1 text-slate-500 font-semibold">Staff</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.storeBreakdown.map((store) => (
                        <tr key={store.storeId} className="border-b border-slate-800/50">
                          <td className="py-2 pr-2 text-white font-semibold truncate max-w-[100px]">{store.storeName}</td>
                          <td className="py-2 px-1 text-right text-white font-bold">{formatINR(store.revenue)}</td>
                          <td className="py-2 px-1 text-right text-emerald-400">{formatINR(store.cash)}</td>
                          <td className="py-2 px-1 text-right text-blue-400">{formatINR(store.upi)}</td>
                          <td className="py-2 px-1 text-right text-purple-400">{formatINR(store.online)}</td>
                          <td className="py-2 px-1 text-right text-orange-400">{formatINR(store.card)}</td>
                          <td className="py-2 px-1 text-right text-slate-300">{store.sessions}</td>
                          <td className="py-2 pl-1 text-right text-slate-300">{store.staffCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
