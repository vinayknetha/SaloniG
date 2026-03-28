import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Users,
  IndianRupee,
  Heart,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  CalendarDays,
} from 'lucide-react';

interface StaffDailySummaryProps {
  employeeId?: string;
  businessId?: string;
  employeeName?: string;
  onBack?: () => void;
}

interface SummaryData {
  totalCustomers: number;
  totalRevenue: number;
  totalTips: number;
  avgTicket: number;
  cashAmount: number;
  upiAmount: number;
  onlineAmount: number;
  cardAmount: number;
  walkInCount: number;
  bookingCount: number;
  phoneBookingCount: number;
  servicesBreakdown: { serviceName?: string; name?: string; count: number; revenue: number }[];
  sessionsList: {
    time: string;
    clientName: string;
    services: string;
    amount: number;
    tip: number;
    paymentMethod: string;
    sessionType: string;
  }[];
}

const formatINR = (n: number) => `₹${(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDate = (d: Date) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const displayDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const isToday = (d: Date) => formatDate(d) === formatDate(new Date());

export const StaffDailySummary: React.FC<StaffDailySummaryProps> = ({
  employeeId,
  businessId,
  employeeName,
  onBack,
}) => {
  const [date, setDate] = useState<Date>(new Date());
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [timelineOpen, setTimelineOpen] = useState(false);

  const fetchSummary = useCallback(async () => {
    if (!employeeId || !businessId) return;
    setLoading(true);
    try {
      const dateStr = formatDate(date);
      const res = await fetch(
        `/api/reports/staff-daily-summary?employeeId=${employeeId}&businessId=${businessId}&date=${dateStr}`
      );
      if (res.ok) {
        const json = await res.json();
        setData(json.data || json);
      }
    } catch (err) {
      console.error('Failed to fetch staff daily summary', err);
    } finally {
      setLoading(false);
    }
  }, [employeeId, businessId, date]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const goDay = (offset: number) => {
    setDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + offset);
      if (d > new Date()) return prev;
      return d;
    });
  };

  const totalPayments =
    (data?.cashAmount || 0) + (data?.upiAmount || 0) + (data?.onlineAmount || 0) + (data?.cardAmount || 0);

  const pct = (v: number) => (totalPayments > 0 ? Math.round((v / totalPayments) * 100) : 0);

  const paymentPills: { label: string; amount: number; color: string; bg: string }[] = data
    ? [
        { label: 'Cash', amount: data.cashAmount, color: 'text-emerald-400', bg: 'bg-emerald-500/20' },
        { label: 'UPI', amount: data.upiAmount, color: 'text-blue-400', bg: 'bg-blue-500/20' },
        { label: 'Online', amount: data.onlineAmount, color: 'text-purple-400', bg: 'bg-purple-500/20' },
        { label: 'Card', amount: data.cardAmount, color: 'text-orange-400', bg: 'bg-orange-500/20' },
      ].filter((p) => p.amount > 0)
    : [];

  const barColors = ['bg-emerald-500', 'bg-blue-500', 'bg-purple-500', 'bg-orange-500'];

  const paymentMethodPill = (method: string) => {
    const m = method?.toUpperCase();
    if (m === 'CASH') return 'bg-emerald-500/20 text-emerald-400';
    if (m === 'UPI') return 'bg-blue-500/20 text-blue-400';
    if (m === 'CARD') return 'bg-orange-500/20 text-orange-400';
    return 'bg-purple-500/20 text-purple-400';
  };

  const servicesTotal = data?.servicesBreakdown?.reduce((s, r) => s + r.revenue, 0) || 0;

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
          <div className="min-w-0">
            <h1 className="text-lg font-black text-white truncate">My Daily Summary</h1>
            {employeeName && <p className="text-xs text-slate-500 truncate">{employeeName}</p>}
          </div>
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

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
        </div>
      ) : !data || data.totalCustomers === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
          <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center mb-4">
            <Clock className="w-10 h-10 text-slate-600" />
          </div>
          <h3 className="text-lg font-bold text-white mb-1">No sessions yet</h3>
          <p className="text-sm text-slate-500">
            {isToday(date) ? 'Start serving customers to see your daily summary here.' : 'No sessions were recorded on this date.'}
          </p>
        </div>
      ) : (
        <div className="px-4 py-4 space-y-5">
          {/* Summary Stats — 2x2 grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Customers', value: data.totalCustomers.toString(), icon: Users, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', gradient: 'from-cyan-600/20 to-cyan-900/30', border: 'border-cyan-500/30' },
              { label: 'Revenue', value: formatINR(data.totalRevenue), icon: IndianRupee, iconColor: 'text-indigo-400', iconBg: 'bg-indigo-500/20', gradient: 'from-indigo-600/20 to-indigo-900/30', border: 'border-indigo-500/30' },
              { label: 'Tips', value: formatINR(data.totalTips), icon: Heart, iconColor: 'text-rose-400', iconBg: 'bg-rose-500/20', gradient: 'from-rose-600/20 to-rose-900/30', border: 'border-rose-500/30' },
              { label: 'Avg Ticket', value: formatINR(data.avgTicket), icon: TrendingUp, iconColor: 'text-emerald-400', iconBg: 'bg-emerald-500/20', gradient: 'from-emerald-600/20 to-emerald-900/30', border: 'border-emerald-500/30' },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className={`bg-gradient-to-br ${s.gradient} rounded-2xl p-3 sm:p-4 border ${s.border}`}>
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-xl ${s.iconBg} flex-shrink-0`}>
                      <Icon className={`w-4 h-4 ${s.iconColor}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{s.label}</p>
                      <p className="text-lg sm:text-xl font-black text-white mt-0.5">{s.value}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Payment Breakdown */}
          {paymentPills.length > 0 && (
            <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Payment Breakdown</h3>
              <div className="flex flex-wrap gap-2 mb-3">
                {paymentPills.map((p) => (
                  <span key={p.label} className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${p.bg} ${p.color}`}>
                    {p.label}: {formatINR(p.amount)} ({pct(p.amount)}%)
                  </span>
                ))}
              </div>
              {/* Progress bar */}
              <div className="h-2.5 rounded-full overflow-hidden flex bg-slate-800">
                {paymentPills.map((p, i) => (
                  <div
                    key={p.label}
                    className={`${barColors[i]} transition-all duration-500`}
                    style={{ width: `${pct(p.amount)}%` }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Walk-in vs Booking */}
          {data.totalCustomers > 0 && (
            <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Session Types</h3>
              <div className="flex flex-wrap gap-2">
                {data.walkInCount > 0 && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-700/50 text-slate-300">
                    {data.walkInCount} Walk-in{data.walkInCount !== 1 ? 's' : ''}
                  </span>
                )}
                {data.bookingCount > 0 && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-400">
                    {data.bookingCount} Booking{data.bookingCount !== 1 ? 's' : ''}
                  </span>
                )}
                {data.phoneBookingCount > 0 && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-500/20 text-violet-400">
                    {data.phoneBookingCount} Phone{data.phoneBookingCount !== 1 ? ' Bookings' : ' Booking'}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Services Performed */}
          {data.servicesBreakdown && data.servicesBreakdown.length > 0 && (
            <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Services Performed</h3>
              <div className="space-y-2">
                {/* Header */}
                <div className="grid grid-cols-[1fr_50px_80px] gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 px-1">
                  <span>Service</span>
                  <span className="text-center">Qty</span>
                  <span className="text-right">Revenue</span>
                </div>
                {data.servicesBreakdown.map((svc, idx) => (
                  <div key={svc.serviceName || svc.name || idx} className="grid grid-cols-[1fr_50px_80px] gap-2 items-center px-1 py-1.5 rounded-lg hover:bg-slate-800/50">
                    <span className="text-sm text-white truncate">{svc.serviceName || svc.name}</span>
                    <span className="text-sm text-slate-400 text-center font-semibold">{svc.count}</span>
                    <span className="text-sm text-slate-300 text-right font-semibold">{formatINR(svc.revenue)}</span>
                  </div>
                ))}
                {/* Total row */}
                <div className="grid grid-cols-[1fr_50px_80px] gap-2 items-center px-1 pt-2 border-t border-slate-700/50">
                  <span className="text-sm font-bold text-white">Total</span>
                  <span className="text-sm text-slate-400 text-center font-bold">
                    {data.servicesBreakdown.reduce((s, r) => s + r.count, 0)}
                  </span>
                  <span className="text-sm text-white text-right font-bold">{formatINR(servicesTotal)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Session Timeline (collapsible) */}
          {data.sessionsList && data.sessionsList.length > 0 && (
            <div className="bg-slate-900/80 rounded-2xl border border-slate-800 overflow-hidden">
              <button
                onClick={() => setTimelineOpen((v) => !v)}
                className="w-full flex items-center justify-between p-4 hover:bg-slate-800/30 transition-colors"
              >
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Session Timeline ({data.sessionsList.length})
                </h3>
                {timelineOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {timelineOpen && (
                <div className="px-4 pb-4 space-y-2">
                  {data.sessionsList.map((sess, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/30"
                    >
                      <div className="flex-shrink-0 pt-0.5">
                        <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">{sess.time}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{sess.clientName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{sess.services}</p>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <p className="text-sm font-bold text-white">{formatINR(sess.amount)}</p>
                        {sess.tip > 0 && (
                          <p className="text-[10px] text-rose-400">+{formatINR(sess.tip)} tip</p>
                        )}
                        <span className={`inline-block mt-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${paymentMethodPill(sess.paymentMethod)}`}>
                          {sess.paymentMethod}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
