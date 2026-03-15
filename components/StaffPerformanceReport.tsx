import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Loader2,
  CalendarDays,
  Store as StoreIcon,
  ChevronDown,
  IndianRupee,
  Users,
  Receipt,
  TrendingUp,
  Clock,
  UserCheck,
  Banknote,
  CreditCard,
  Smartphone,
  Globe,
  Target,
  Lightbulb,
  Award,
  Zap,
} from 'lucide-react';
import type { Store, Employee } from '../types';

interface StaffPerformanceReportProps {
  businessId?: string;
  stores?: Store[];
  staff?: Employee[];
  onBack?: () => void;
}

interface ServiceItem {
  name: string;
  count: number;
  revenue: number;
}

interface DailyItem {
  date: string;
  displayDate: string;
  sessions: number;
  revenue: number;
  tips: number;
}

interface SessionItem {
  clientName: string;
  services: string;
  amount: number;
  tip: number;
  paymentMethod: string;
  date: string;
  time: string;
  sessionType: string;
}

interface AttendanceSummary {
  daysPresent: number;
  totalHours: number;
  avgHoursPerDay: number;
  lateCount: number;
  onTimeCount: number;
  earlyDepartureCount: number;
}

interface ReportData {
  totalSessions: number;
  totalRevenue: number;
  totalTips: number;
  avgTicket: number;
  uniqueClients: number;
  activeDays: number;
  cashAmount: number;
  upiAmount: number;
  onlineAmount: number;
  cardAmount: number;
  walkInCount: number;
  bookingCount: number;
  servicesBreakdown: ServiceItem[];
  dailyData: DailyItem[];
  attendanceSummary: AttendanceSummary;
  recentSessions: SessionItem[];
}

interface SalaryAnalysis {
  payType: string;
  baseSalary: number;
  dailyRate: number | null;
  hourlyRate: number | null;
  effectiveSalaryCost: number;
  commissionEnabled: boolean;
  commissionType: string;
  commissionTarget: number;
  currentCommissionRate: number;
  commissionRateAboveTarget: number;
  commissionRateBelowTarget: number;
  commissionEarned: number;
  commissionPending: number;
  commissionApproved: number;
  commissionPaid: number;
  monthToDateRevenue: number;
  targetAchievement: number;
  daysRemainingInMonth: number;
  requiredDailyForTarget: number;
  previousPeriodRevenue: number;
  daysInRange: number;
  daysPresent: number;
  totalHoursWorked: number;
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

type Preset = 'today' | 'yesterday' | 'thisWeek' | 'thisMonth' | 'custom';

function getPresetDates(preset: Preset): { start: Date; end: Date } {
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
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: today };
    default:
      return { start: today, end: today };
  }
}

const emptyData: ReportData = {
  totalSessions: 0, totalRevenue: 0, totalTips: 0, avgTicket: 0,
  uniqueClients: 0, activeDays: 0,
  cashAmount: 0, upiAmount: 0, onlineAmount: 0, cardAmount: 0,
  walkInCount: 0, bookingCount: 0,
  servicesBreakdown: [], dailyData: [],
  attendanceSummary: { daysPresent: 0, totalHours: 0, avgHoursPerDay: 0, lateCount: 0, onTimeCount: 0, earlyDepartureCount: 0 },
  recentSessions: [],
};

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export const StaffPerformanceReport: React.FC<StaffPerformanceReportProps> = ({ businessId, stores, staff, onBack }) => {
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [preset, setPreset] = useState<Preset>('thisMonth');
  const [startDate, setStartDate] = useState(() => {
    const { start } = getPresetDates('thisMonth');
    return formatDate(start);
  });
  const [endDate, setEndDate] = useState(() => formatDate(new Date()));
  const [storeId, setStoreId] = useState<string>('');
  const [data, setData] = useState<ReportData>(emptyData);
  const [loading, setLoading] = useState(false);
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [salaryData, setSalaryData] = useState<SalaryAnalysis | null>(null);

  const selectedStaff = staff?.find(s => (s.staffId || s.id) === selectedStaffId);

  const fetchReport = useCallback(async () => {
    if (!businessId || !selectedStaffId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ staffId: selectedStaffId, businessId, startDate, endDate });
      if (storeId) params.set('storeId', storeId);
      const [perfRes, salaryRes] = await Promise.all([
        fetch(`/api/reports/staff-performance?${params}`),
        fetch(`/api/reports/staff-salary-analysis?${params}`),
      ]);
      const perfJson = await perfRes.json();
      if (perfJson.success) setData(perfJson.data);
      else setData(emptyData);
      const salaryJson = await salaryRes.json();
      if (salaryJson.success) setSalaryData(salaryJson.data);
      else setSalaryData(null);
    } catch {
      setData(emptyData);
      setSalaryData(null);
    } finally {
      setLoading(false);
    }
  }, [businessId, selectedStaffId, startDate, endDate, storeId]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handlePreset = (p: Preset) => {
    setPreset(p);
    if (p !== 'custom') {
      const { start, end } = getPresetDates(p);
      setStartDate(formatDate(start));
      setEndDate(formatDate(end));
    }
  };

  const selectedStoreName = storeId
    ? stores?.find(s => (s.storeId || s.id) === storeId)?.name || 'Store'
    : 'All Stores';

  const maxServiceCount = data.servicesBreakdown.length > 0
    ? Math.max(...data.servicesBreakdown.map(s => s.count))
    : 0;

  const hasAttendance = data.attendanceSummary.daysPresent > 0;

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
          <h1 className="text-xl sm:text-2xl font-black text-white">Staff Performance Report</h1>
          <p className="text-slate-400 text-xs sm:text-sm">Individual staff analytics &amp; breakdown</p>
        </div>
      </div>

      {/* Staff Selector */}
      <div>
        <label className="text-xs text-slate-400 mb-2 block">Select Staff Member</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {staff?.map(member => {
            const id = member.staffId || member.id;
            const isActive = selectedStaffId === id;
            return (
              <button
                key={id}
                onClick={() => setSelectedStaffId(id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-all text-left ${
                  isActive
                    ? 'bg-violet-600/20 border-violet-500/50 ring-1 ring-violet-500/30'
                    : 'bg-slate-800/60 border-slate-700/50 hover:bg-slate-700/60 hover:border-slate-600'
                }`}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  isActive ? 'bg-violet-600 text-white' : 'bg-slate-700 text-slate-300'
                }`}>
                  {getInitials(member.name)}
                </div>
                <div className="min-w-0">
                  <div className={`text-sm font-semibold truncate ${isActive ? 'text-violet-300' : 'text-white'}`}>
                    {member.name}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{member.designation || member.role}</div>
                </div>
              </button>
            );
          })}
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
                ? 'bg-violet-600 text-white'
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
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${!storeId ? 'text-violet-400 font-semibold' : 'text-slate-200'}`}
                >
                  All Stores
                </button>
                {stores.map(s => (
                  <button
                    key={s.storeId || s.id}
                    onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${storeId === (s.storeId || s.id) ? 'text-violet-400 font-semibold' : 'text-slate-200'}`}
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
      {selectedStaffId && (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <CalendarDays className="w-3.5 h-3.5" />
          {startDate === endDate
            ? displayDate(new Date(startDate + 'T00:00:00'))
            : `${displayDate(new Date(startDate + 'T00:00:00'))} \u2014 ${displayDate(new Date(endDate + 'T00:00:00'))}`}
        </div>
      )}

      {/* No staff selected */}
      {!selectedStaffId && (
        <div className="text-center py-16">
          <UserCheck className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Select a staff member above to view their performance report</p>
        </div>
      )}

      {/* Loading */}
      {selectedStaffId && loading && (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
        </div>
      )}

      {/* Report Content */}
      {selectedStaffId && !loading && (
        <>
          {data.totalSessions === 0 ? (
            <div className="text-center py-16">
              <Receipt className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No sessions found for {selectedStaff?.name || 'this staff member'} in this period</p>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gradient-to-br from-violet-600/20 to-violet-700/10 rounded-2xl border border-violet-500/20 p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <IndianRupee className="w-4 h-4 text-violet-400" />
                    <span className="text-xs text-violet-300/70">Total Revenue</span>
                  </div>
                  <div className="text-xl font-black text-white">{formatINR(data.totalRevenue)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{data.totalSessions} sessions &middot; {data.activeDays} active days</div>
                </div>
                <div className="bg-gradient-to-br from-blue-600/20 to-blue-700/10 rounded-2xl border border-blue-500/20 p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="w-4 h-4 text-blue-400" />
                    <span className="text-xs text-blue-300/70">Customers</span>
                  </div>
                  <div className="text-xl font-black text-white">{data.uniqueClients}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{data.walkInCount} walk-in &middot; {data.bookingCount} bookings</div>
                </div>
                <div className="bg-gradient-to-br from-emerald-600/20 to-emerald-700/10 rounded-2xl border border-emerald-500/20 p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs text-emerald-300/70">Avg Ticket</span>
                  </div>
                  <div className="text-xl font-black text-white">{formatINR(data.avgTicket)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">per session</div>
                </div>
                <div className="bg-gradient-to-br from-amber-600/20 to-amber-700/10 rounded-2xl border border-amber-500/20 p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Receipt className="w-4 h-4 text-amber-400" />
                    <span className="text-xs text-amber-300/70">Tips</span>
                  </div>
                  <div className="text-xl font-black text-white">{formatINR(data.totalTips)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">total tips earned</div>
                </div>
              </div>

              {/* Payment Breakdown */}
              <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
                <h3 className="text-sm font-bold text-white mb-3">Payment Breakdown</h3>
                <div className="grid grid-cols-4 gap-2">
                  <div className="text-center">
                    <Banknote className="w-4 h-4 text-green-400 mx-auto mb-1" />
                    <div className="text-xs font-bold text-white">{formatINR(data.cashAmount)}</div>
                    <div className="text-[10px] text-slate-500">Cash</div>
                  </div>
                  <div className="text-center">
                    <Smartphone className="w-4 h-4 text-purple-400 mx-auto mb-1" />
                    <div className="text-xs font-bold text-white">{formatINR(data.upiAmount)}</div>
                    <div className="text-[10px] text-slate-500">UPI</div>
                  </div>
                  <div className="text-center">
                    <Globe className="w-4 h-4 text-blue-400 mx-auto mb-1" />
                    <div className="text-xs font-bold text-white">{formatINR(data.onlineAmount)}</div>
                    <div className="text-[10px] text-slate-500">Online</div>
                  </div>
                  <div className="text-center">
                    <CreditCard className="w-4 h-4 text-orange-400 mx-auto mb-1" />
                    <div className="text-xs font-bold text-white">{formatINR(data.cardAmount)}</div>
                    <div className="text-[10px] text-slate-500">Card</div>
                  </div>
                </div>
              </div>

              {/* Services Breakdown */}
              {data.servicesBreakdown.length > 0 && (
                <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
                  <h3 className="text-sm font-bold text-white mb-3">Services Breakdown</h3>
                  <div className="space-y-2.5">
                    {data.servicesBreakdown.map((svc, i) => (
                      <div key={i}>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs text-slate-200 font-medium truncate mr-2">{svc.name}</span>
                          <span className="text-xs text-slate-400 whitespace-nowrap">{svc.count}x &middot; {formatINR(svc.revenue)}</span>
                        </div>
                        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-violet-500 rounded-full transition-all"
                            style={{ width: `${maxServiceCount > 0 ? (svc.count / maxServiceCount) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Salary & Earnings Analysis */}
              {salaryData && (
                <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4 space-y-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <IndianRupee className="w-4 h-4 text-emerald-400" />
                    Salary & Earnings Analysis
                    <span className="text-[10px] font-normal text-slate-500 ml-auto capitalize">{salaryData.payType} pay</span>
                  </h3>

                  {/* Row 1: Cost vs Revenue */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-slate-900/50 rounded-xl p-2.5 text-center border border-slate-700/30">
                      <div className="text-[10px] text-slate-400 mb-1">Salary Cost</div>
                      <div className="text-sm font-bold text-orange-400">{formatINR(salaryData.effectiveSalaryCost)}</div>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-2.5 text-center border border-slate-700/30">
                      <div className="text-[10px] text-slate-400 mb-1">Commission</div>
                      <div className="text-sm font-bold text-violet-400">{formatINR(salaryData.commissionEarned)}</div>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-2.5 text-center border border-slate-700/30">
                      <div className="text-[10px] text-slate-400 mb-1">Tips</div>
                      <div className="text-sm font-bold text-amber-400">{formatINR(data.totalTips)}</div>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-2.5 text-center border border-emerald-700/30">
                      <div className="text-[10px] text-slate-400 mb-1">Total Earnings</div>
                      <div className="text-sm font-bold text-emerald-400">{formatINR(salaryData.effectiveSalaryCost + salaryData.commissionEarned + data.totalTips)}</div>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-2.5 text-center border border-slate-700/30">
                      <div className="text-[10px] text-slate-400 mb-1">Revenue</div>
                      <div className="text-sm font-bold text-white">{formatINR(data.totalRevenue)}</div>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-2.5 text-center border border-slate-700/30">
                      <div className="text-[10px] text-slate-400 mb-1">ROI</div>
                      <div className={`text-sm font-bold ${salaryData.effectiveSalaryCost > 0 && data.totalRevenue > salaryData.effectiveSalaryCost ? 'text-emerald-400' : salaryData.effectiveSalaryCost > 0 ? 'text-red-400' : 'text-slate-400'}`}>
                        {salaryData.effectiveSalaryCost > 0 ? `${Math.round(((data.totalRevenue - salaryData.effectiveSalaryCost) / salaryData.effectiveSalaryCost) * 100)}%` : 'N/A'}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Target Progress (month-to-date) */}
                  {salaryData.commissionTarget > 0 && (
                    <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-700/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-blue-400" />
                          Monthly Target
                        </span>
                        <span className="text-xs text-slate-400">{formatINR(salaryData.monthToDateRevenue)} / {formatINR(salaryData.commissionTarget)}</span>
                      </div>
                      <div className="h-2.5 bg-slate-700 rounded-full overflow-hidden mb-2">
                        <div
                          className={`h-full rounded-full transition-all ${salaryData.targetAchievement >= 100 ? 'bg-emerald-500' : salaryData.targetAchievement >= 70 ? 'bg-blue-500' : 'bg-orange-500'}`}
                          style={{ width: `${Math.min(100, salaryData.targetAchievement)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span className={salaryData.targetAchievement >= 100 ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                          {salaryData.targetAchievement}% achieved
                        </span>
                        <span className="text-slate-500">{salaryData.daysRemainingInMonth} days left</span>
                        {salaryData.requiredDailyForTarget > 0 && (
                          <span className="text-orange-400">Need {formatINR(salaryData.requiredDailyForTarget)}/day</span>
                        )}
                      </div>
                      {salaryData.currentCommissionRate > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-700/50 flex items-center gap-2 text-[10px]">
                          <span className="text-slate-400">Commission rate:</span>
                          <span className="text-white font-medium">{salaryData.currentCommissionRate}%</span>
                          {salaryData.commissionRateAboveTarget > 0 && (
                            <span className="text-slate-500">
                              ({salaryData.targetAchievement >= 100 ? (
                                <span className="text-emerald-400">{salaryData.commissionRateAboveTarget}% above-target rate active</span>
                              ) : (
                                <>{salaryData.commissionRateAboveTarget}% after target</>
                              )})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Row 3: Commission Breakdown */}
                  {salaryData.commissionEnabled && (salaryData.commissionPending > 0 || salaryData.commissionApproved > 0 || salaryData.commissionPaid > 0) && (
                    <div className="flex gap-2">
                      <div className="flex-1 bg-amber-500/10 rounded-lg px-3 py-2 text-center">
                        <div className="text-[10px] text-amber-400 mb-0.5">Pending</div>
                        <div className="text-xs font-bold text-amber-300">{formatINR(salaryData.commissionPending)}</div>
                      </div>
                      <div className="flex-1 bg-blue-500/10 rounded-lg px-3 py-2 text-center">
                        <div className="text-[10px] text-blue-400 mb-0.5">Approved</div>
                        <div className="text-xs font-bold text-blue-300">{formatINR(salaryData.commissionApproved)}</div>
                      </div>
                      <div className="flex-1 bg-emerald-500/10 rounded-lg px-3 py-2 text-center">
                        <div className="text-[10px] text-emerald-400 mb-0.5">Paid</div>
                        <div className="text-xs font-bold text-emerald-300">{formatINR(salaryData.commissionPaid)}</div>
                      </div>
                      <div className="flex items-center px-2">
                        <span className="text-[9px] text-slate-500 capitalize">{salaryData.commissionType}</span>
                      </div>
                    </div>
                  )}

                  {/* Row 4: Insights & Suggestions */}
                  {(() => {
                    const insights: { text: string; color: string; icon: 'award' | 'zap' | 'lightbulb' | 'target' }[] = [];
                    const sc = salaryData.effectiveSalaryCost;
                    const rev = data.totalRevenue;
                    const staffName = selectedStaff?.name?.split(' ')[0] || 'Staff';
                    const isDaily = preset === 'today' || preset === 'yesterday';
                    const isWeekly = preset === 'thisWeek';
                    const prevRev = salaryData.previousPeriodRevenue;

                    // Revenue vs salary cost
                    if (sc > 0 && rev > 0) {
                      const ratio = rev / sc;
                      if (isDaily) {
                        insights.push({ text: `${staffName} earned ${formatINR(rev)} ${preset === 'today' ? 'today' : 'yesterday'} against ${formatINR(sc)} daily salary cost — ${ratio.toFixed(1)}× return`, color: ratio >= 2 ? 'emerald' : 'slate', icon: ratio >= 2 ? 'award' : 'lightbulb' });
                      } else if (ratio > 2) {
                        insights.push({ text: `Generated ${ratio.toFixed(1)}× salary. Consider a performance bonus.`, color: 'emerald', icon: 'award' });
                      } else if (rev < sc) {
                        insights.push({ text: `Revenue below salary cost. Consider training or workload review.`, color: 'red', icon: 'lightbulb' });
                      }
                    }

                    // Target insights
                    if (salaryData.commissionTarget > 0) {
                      if (salaryData.targetAchievement >= 120) {
                        insights.push({ text: `Exceeded target by ${salaryData.targetAchievement - 100}%. Consider raising target or adding higher commission tier.`, color: 'emerald', icon: 'zap' });
                      } else if (salaryData.targetAchievement < 100 && salaryData.requiredDailyForTarget > 0) {
                        insights.push({ text: `Needs ${formatINR(salaryData.commissionTarget - salaryData.monthToDateRevenue)} more to hit target. ${salaryData.daysRemainingInMonth} working days remaining.`, color: 'amber', icon: 'target' });
                      }
                      if (isWeekly && salaryData.targetAchievement > 0) {
                        const projectedMonthly = rev * 4.3;
                        const targetDiff = Math.round(((projectedMonthly / salaryData.commissionTarget) - 1) * 100);
                        if (targetDiff > 0) {
                          insights.push({ text: `On track to exceed monthly target by ${targetDiff}%`, color: 'blue', icon: 'zap' });
                        }
                      }
                    }

                    // Trend comparison
                    if (prevRev > 0 && rev > 0) {
                      const trendPct = Math.round(((rev - prevRev) / prevRev) * 100);
                      if (trendPct > 10) {
                        insights.push({ text: `Revenue up ${trendPct}% from previous period.`, color: 'emerald', icon: 'zap' });
                      } else if (trendPct < -10) {
                        insights.push({ text: `Revenue down ${Math.abs(trendPct)}% from previous period.`, color: 'amber', icon: 'lightbulb' });
                      }
                    }

                    // Tips insight
                    if (data.totalTips > 0 && rev > 0 && (data.totalTips / rev) > 0.15) {
                      insights.push({ text: `High tip ratio (${Math.round((data.totalTips / rev) * 100)}%) — excellent customer satisfaction.`, color: 'amber', icon: 'award' });
                    }

                    // Commission suggestion
                    if (!salaryData.commissionEnabled) {
                      insights.push({ text: `No commission structure set. Consider enabling commission to motivate.`, color: 'slate', icon: 'lightbulb' });
                    }

                    // Attendance insight
                    if (data.attendanceSummary.onTimeCount > 0 && data.attendanceSummary.daysPresent > 0) {
                      const onTimePct = (data.attendanceSummary.onTimeCount / data.attendanceSummary.daysPresent) * 100;
                      if (onTimePct > 90 && rev > sc) {
                        insights.push({ text: `Reliable — ${Math.round(onTimePct)}% on-time. Good candidate for senior role.`, color: 'blue', icon: 'award' });
                      }
                    }

                    if (insights.length === 0) return null;
                    const iconMap = { award: Award, zap: Zap, lightbulb: Lightbulb, target: Target };
                    const colorClasses: Record<string, { bg: string; border: string; icon: string; text: string }> = {
                      emerald: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: 'text-emerald-400', text: 'text-emerald-300' },
                      amber: { bg: 'bg-amber-500/10', border: 'border-amber-500/20', icon: 'text-amber-400', text: 'text-amber-300' },
                      blue: { bg: 'bg-blue-500/10', border: 'border-blue-500/20', icon: 'text-blue-400', text: 'text-blue-300' },
                      red: { bg: 'bg-red-500/10', border: 'border-red-500/20', icon: 'text-red-400', text: 'text-red-300' },
                      slate: { bg: 'bg-slate-500/10', border: 'border-slate-500/20', icon: 'text-slate-400', text: 'text-slate-300' },
                    };

                    return (
                      <div className="space-y-2">
                        <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Owner Insights</div>
                        {insights.slice(0, 4).map((ins, i) => {
                          const Icon = iconMap[ins.icon];
                          const c = colorClasses[ins.color] || colorClasses.slate;
                          return (
                            <div key={i} className={`flex items-start gap-2 ${c.bg} rounded-lg px-3 py-2 border ${c.border}`}>
                              <Icon className={`w-3.5 h-3.5 ${c.icon} mt-0.5 shrink-0`} />
                              <span className={`text-xs ${c.text}`}>{ins.text}</span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Daily Breakdown */}
              {data.dailyData.length > 1 && (
                <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
                  <h3 className="text-sm font-bold text-white mb-3">Daily Breakdown</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-slate-400 border-b border-slate-700">
                          <th className="text-left py-2 pr-3 font-medium">Date</th>
                          <th className="text-right py-2 px-2 font-medium">Sessions</th>
                          <th className="text-right py-2 px-2 font-medium">Revenue</th>
                          <th className="text-right py-2 pl-2 font-medium">Tips</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.dailyData.map((day, i) => (
                          <tr key={i} className="border-b border-slate-700/50">
                            <td className="py-2 pr-3 text-slate-200">{day.displayDate}</td>
                            <td className="py-2 px-2 text-right text-slate-300">{day.sessions}</td>
                            <td className="py-2 px-2 text-right text-white font-medium">{formatINR(day.revenue)}</td>
                            <td className="py-2 pl-2 text-right text-amber-400">{formatINR(day.tips)}</td>
                          </tr>
                        ))}
                        <tr className="font-bold">
                          <td className="py-2 pr-3 text-violet-400">Total</td>
                          <td className="py-2 px-2 text-right text-violet-300">{data.totalSessions}</td>
                          <td className="py-2 px-2 text-right text-violet-300">{formatINR(data.totalRevenue)}</td>
                          <td className="py-2 pl-2 text-right text-amber-400">{formatINR(data.totalTips)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Attendance Summary */}
              {hasAttendance && (
                <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
                  <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-violet-400" />
                    Attendance Summary
                  </h3>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="text-center">
                      <div className="text-lg font-black text-white">{data.attendanceSummary.daysPresent}</div>
                      <div className="text-[10px] text-slate-400">Days Present</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-black text-white">{data.attendanceSummary.avgHoursPerDay.toFixed(1)}</div>
                      <div className="text-[10px] text-slate-400">Avg Hrs/Day</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-black text-white">{data.attendanceSummary.totalHours.toFixed(1)}</div>
                      <div className="text-[10px] text-slate-400">Total Hours</div>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-3 pt-3 border-t border-slate-700/50">
                    <div className="flex-1 flex items-center gap-2 bg-emerald-500/10 rounded-lg px-3 py-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-xs text-emerald-400">{data.attendanceSummary.onTimeCount} On-time</span>
                    </div>
                    <div className="flex-1 flex items-center gap-2 bg-red-500/10 rounded-lg px-3 py-2">
                      <div className="w-2 h-2 rounded-full bg-red-500" />
                      <span className="text-xs text-red-400">{data.attendanceSummary.lateCount} Late</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Sessions */}
              {data.recentSessions.length > 0 && (
                <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
                  <h3 className="text-sm font-bold text-white mb-3">Recent Sessions</h3>
                  <div className="space-y-2">
                    {data.recentSessions.map((session, i) => (
                      <div key={i} className="flex items-center gap-3 p-2.5 bg-slate-900/50 rounded-xl border border-slate-700/30">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white truncate">{session.clientName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400">{session.paymentMethod}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">{session.services}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{session.date} &middot; {session.time}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold text-white">{formatINR(session.amount)}</div>
                          {session.tip > 0 && (
                            <div className="text-[10px] text-amber-400">+{formatINR(session.tip)} tip</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
