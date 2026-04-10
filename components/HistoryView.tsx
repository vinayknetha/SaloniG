
import React, { useState, useEffect, useMemo } from 'react';
import { ActiveSession, PaymentMethod } from '../types';
import { formatDuration } from '../utils/time';
import { isSameDay } from '../utils/date';
import { formatCurrency } from '../constants';
import { useTimezone } from '../src/hooks';
import { useToast } from '../src/contexts/ToastContext';
import { Calendar, Clock, User, Banknote, IndianRupee, CreditCard, Heart, ChevronRight, ChevronLeft, ChevronDown, ChevronUp, TrendingUp, Loader2, Search, ArrowUpDown, ArrowDown, ArrowUp, LogIn, LogOut, Coffee, MapPin, Building2, FileText, Smartphone } from 'lucide-react';
import { ReceiptModal } from './ReceiptModal';

interface ClockRecord {
  clockId: string;
  staffId: string;
  storeId: string;
  storeName?: string;
  storeOpeningTime?: string;
  storeClosingTime?: string;
  clockDate: string;
  clockInTime: string;
  clockOutTime?: string;
  breakHours: number;
  totalHours?: number;
  clockInMethod: string;
  clockOutMethod?: string;
  clockOutNotes?: string;
  currentWorkingStoreId?: string;
  currentWorkingStoreName?: string;
  storeSwitchCount?: number;
}

interface HistoryViewProps {
  history: ActiveSession[];
  employeeId?: string;
  businessId?: string;
  storeId?: string;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ history: localHistory, employeeId, businessId, storeId }) => {
  const { tz } = useTimezone();
  const toast = useToast();
  const [history, setHistory] = useState<ActiveSession[]>([]);
  const [clockRecords, setClockRecords] = useState<ClockRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<'time' | 'amount'>('time');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'flat' | 'hourly'>('flat');
  const [collapsedHours, setCollapsedHours] = useState<Set<string>>(new Set());
  const [receiptModal, setReceiptModal] = useState<{ open: boolean; session: ActiveSession | null; receipt: any | null }>({ open: false, session: null, receipt: null });
  const [stores, setStores] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch service history with proper params (like CashManagement)
        const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
        const params = new URLSearchParams({ limit: '1000', date: dateStr });
        if (businessId) params.set('businessId', businessId);
        if (storeId) params.set('storeId', storeId);
        if (employeeId) params.set('employeeId', employeeId);
        const historyResponse = await fetch(`/api/service-history?${params}`);
        if (historyResponse.ok) {
          const result = await historyResponse.json();
          setHistory(Array.isArray(result) ? result : (result.data || []));
        } else {
          setHistory(localHistory || []);
        }

        // Fetch clock records if employeeId is provided
        if (employeeId) {
          const clockUrl = `/api/clock/history/${employeeId}`;
          const clockResponse = await fetch(clockUrl);
          if (clockResponse.ok) {
            const clockResult = await clockResponse.json();
            const records = clockResult.data || clockResult;
            setClockRecords(Array.isArray(records) ? records : []);
          } else {
            console.warn('Clock history fetch failed:', clockResponse.status);
          }
        }
      } catch (error) {
        console.error('Error fetching history:', error);
        setHistory(localHistory || []);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  // Note: localHistory intentionally excluded from deps — it's only a fallback for failed fetches
  // and including it causes infinite refetch loops since array references change each render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId, businessId, storeId, selectedDate]);

  // Fetch stores for receipt modal
  useEffect(() => {
    const fetchStores = async () => {
      try {
        const response = await fetch('/api/stores');
        if (response.ok) {
          const result = await response.json();
          setStores(Array.isArray(result) ? result : (result.data || []));
        }
      } catch (error) {
        console.error('Error fetching stores:', error);
      }
    };
    fetchStores();
  }, []);

  // Handle receipt button click - only opens if receipt exists in DB
  const handleReceiptClick = async (session: ActiveSession) => {
    try {
      // Try to fetch receipt from receipts table using session id as appointment_id
      const response = await fetch(`/api/receipts/appointment/${session.id}`);
      if (response.ok) {
        const result = await response.json();
        const receipts = Array.isArray(result) ? result : (result.data || []);
        if (receipts.length > 0) {
          setReceiptModal({ open: true, session, receipt: receipts[0] });
          return;
        }
      }
      // No receipt found — inform user
      toast.info('No receipt found for this session.');
    } catch (error) {
      console.error('Error fetching receipt:', error);
      toast.error('Failed to load receipt.');
    }
  };

  const handlePrevDay = () => {
    const prev = new Date(selectedDate);
    prev.setDate(prev.getDate() - 1);
    setSelectedDate(prev);
  };

  const handleNextDay = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 1);
    setSelectedDate(next);
  };

  const isToday = isSameDay(selectedDate, new Date());

  // Filter clock records for the selected date
  const selectedDateClockRecord = useMemo(() => {
    if (!Array.isArray(clockRecords) || clockRecords.length === 0) return null;
    
    // Format selectedDate as YYYY-MM-DD for comparison
    const selectedDateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
    
    return clockRecords.find(record => {
      // clockDate from DB is typically "YYYY-MM-DD" or ISO string
      const recordDateStr = typeof record.clockDate === 'string' 
        ? record.clockDate.split('T')[0] 
        : new Date(record.clockDate).toISOString().split('T')[0];
      return recordDateStr === selectedDateStr;
    });
  }, [clockRecords, selectedDate]);

  const filteredHistory = useMemo(() => {
    if (!Array.isArray(history)) return [];

    // Server already filters by date via the `date` query param — no client-side date filter
    let filtered = [...history];

    // Enhanced search: client, service, staff, amount, payment method
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(session => {
        const clientName = session.client?.name?.toLowerCase() || '';
        const clientPhone = session.client?.phone || '';
        if (clientName.includes(query) || clientPhone.includes(query)) return true;
        // Service names and categories
        if (session.services?.some(s => s.name.toLowerCase().includes(query) || s.category?.toLowerCase().includes(query))) return true;
        // Staff/employee name
        if (session.employeeName?.toLowerCase().includes(query)) return true;
        // Amount
        if (String(session.totalAmount).includes(query)) return true;
        // Payment method keywords
        const sp = session.splitPayments;
        if (query === 'cash' && (sp ? (sp[PaymentMethod.CASH] || 0) > 0 : session.paymentMethod === PaymentMethod.CASH)) return true;
        if (query === 'upi' && (sp ? (sp[PaymentMethod.UPI] || 0) > 0 : session.paymentMethod === PaymentMethod.UPI)) return true;
        if (query === 'online' && (sp ? (sp[PaymentMethod.ONLINE] || 0) > 0 : session.paymentMethod === PaymentMethod.ONLINE)) return true;
        if (query === 'card' && (sp ? (sp[PaymentMethod.CARD] || 0) > 0 : session.paymentMethod === PaymentMethod.CARD)) return true;
        if (query === 'credit' && (sp ? (sp[PaymentMethod.CREDIT] || 0) > 0 : false)) return true;
        return false;
      });
    }

    // Sort by field and direction
    filtered.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'time') {
        return ((a.endTime || a.startTime) - (b.endTime || b.startTime)) * mul;
      }
      return ((a.totalAmount || 0) - (b.totalAmount || 0)) * mul;
    });

    return filtered;
  }, [history, selectedDate, searchQuery, sortField, sortDir]);

  // Revenue calculation matching dashboard: splitPayments total minus tips
  const totalEarnings = filteredHistory.reduce((sum, session) => {
    const sp = session.splitPayments;
    if (sp) {
      const paymentsTotal = (sp[PaymentMethod.CASH] || 0) + (sp[PaymentMethod.UPI] || 0) + (sp[PaymentMethod.ONLINE] || 0) + (sp[PaymentMethod.CARD] || 0) + (sp[PaymentMethod.CREDIT] || 0);
      return sum + paymentsTotal - ((session.tipAmount as number) || 0);
    }
    return sum + (session.totalAmount || 0);
  }, 0);

  const totalTips = filteredHistory.reduce((sum, session) => sum + ((session.tipAmount as number) || 0), 0);

  const totalServices = filteredHistory.reduce((sum, session) => sum + session.services.length, 0);

  // Payment method breakdown
  const paymentBreakdown = useMemo(() => {
    let cash = 0, upi = 0, online = 0, card = 0, credit = 0;
    filteredHistory.forEach(session => {
      const sp = session.splitPayments;
      if (sp) {
        cash += sp[PaymentMethod.CASH] || 0;
        upi += sp[PaymentMethod.UPI] || 0;
        online += sp[PaymentMethod.ONLINE] || 0;
        card += sp[PaymentMethod.CARD] || 0;
        credit += sp[PaymentMethod.CREDIT] || 0;
      } else {
        const amt = (session.totalAmount || 0) + ((session.tipAmount as number) || 0);
        if (session.paymentMethod === PaymentMethod.CASH) cash += amt;
        else if (session.paymentMethod === PaymentMethod.UPI) upi += amt;
        else if (session.paymentMethod === PaymentMethod.ONLINE) online += amt;
        else if (session.paymentMethod === PaymentMethod.CARD) card += amt;
      }
    });
    return { cash, upi, online, card, credit };
  }, [filteredHistory]);

  // Sort handler
  const handleSort = (field: 'time' | 'amount') => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  // Hourly groups
  type HourlyGroup = {
    key: string;
    label: string;
    sessions: ActiveSession[];
    totalRevenue: number;
    tipAmount: number;
    count: number;
  };

  const hourlyGroups = useMemo((): HourlyGroup[] => {
    if (viewMode !== 'hourly') return [];
    const groups = new Map<string, ActiveSession[]>();
    filteredHistory.forEach(session => {
      const d = new Date(session.endTime || session.startTime);
      const hour = parseInt(d.toLocaleTimeString([], { hour: '2-digit', hour12: false, timeZone: tz }));
      const key = String(hour).padStart(2, '0');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(session);
    });
    const formatHour = (h: number) => {
      const suffix = h >= 12 ? 'PM' : 'AM';
      const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
      return `${h12}:00 ${suffix}`;
    };
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, sessions]) => {
        const hour = parseInt(key);
        let totalRevenue = 0, tipAmount = 0;
        sessions.forEach(s => {
          totalRevenue += (s.totalAmount || 0) + ((s.tipAmount as number) || 0);
          tipAmount += ((s.tipAmount as number) || 0);
        });
        return {
          key,
          label: `${formatHour(hour)} – ${formatHour((hour + 1) % 24)}`,
          sessions,
          totalRevenue,
          tipAmount,
          count: sessions.length,
        };
      });
  }, [filteredHistory, viewMode, tz]);

  // Quick stats for hourly mode
  const hourlyStats = useMemo(() => {
    if (hourlyGroups.length === 0) return null;
    const peakGroup = hourlyGroups.reduce((best, g) => g.totalRevenue > best.totalRevenue ? g : best, hourlyGroups[0]);
    const staffCounts = new Map<string, number>();
    filteredHistory.forEach(s => {
      const name = s.employeeName || 'Unknown';
      staffCounts.set(name, (staffCounts.get(name) || 0) + 1);
    });
    let topStaff: { name: string; count: number } | null = null;
    staffCounts.forEach((count, name) => {
      if (!topStaff || count > topStaff.count) topStaff = { name, count };
    });
    return { peakGroup, topStaff };
  }, [hourlyGroups, filteredHistory]);

  const toggleHourCollapse = (key: string) => {
    setCollapsedHours(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="text-center py-20 px-4">
        <div className="bg-slate-800/50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
        </div>
        <h3 className="text-xl font-bold text-slate-400">Loading history...</h3>
      </div>
    );
  }

  const isEmpty = history.length === 0;

  const renderSessionCard = (session: ActiveSession) => {
    const sessionTotal = (session.totalAmount || 0) + ((session.tipAmount as number) || 0);
    const duration = session.endTime && session.startTime ? session.endTime - session.startTime : 0;
    const sessionDate = new Date(session.endTime || session.startTime);
    const time = sessionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: tz });
    const dateStr = sessionDate.toLocaleDateString('en-IN', { timeZone: tz, day: '2-digit', month: 'short', year: 'numeric' });

    return (
      <div key={session.id} className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 sm:p-5 hover:border-slate-600 transition-colors">
        <div className="flex flex-col sm:flex-row justify-between items-start mb-4 gap-4 sm:gap-0">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center text-indigo-400 font-bold text-lg sm:text-xl shrink-0">
              {(session.client?.name || 'G').charAt(0)}
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-base sm:text-lg truncate">{session.client?.name}</h4>
              <div className="flex items-center gap-3 text-xs text-slate-500 font-medium flex-wrap">
                <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {dateStr}</span>
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {time}</span>
                <span className="text-slate-600">({formatDuration(duration)})</span>
                {session.employeeName && (
                  <span className="flex items-center gap-1 text-violet-400"><User className="w-3 h-3" /> {session.employeeName}</span>
                )}
                {session.storeName && (
                  <span className="flex items-center gap-1 text-cyan-400"><Building2 className="w-3 h-3" /> {session.storeName}</span>
                )}
              </div>
            </div>
          </div>
          <div className="w-full sm:w-auto flex flex-row sm:flex-col justify-between sm:justify-start items-center sm:items-end border-t sm:border-t-0 border-slate-700/50 pt-3 sm:pt-0">
            <span className="sm:hidden text-xs font-bold text-slate-500 uppercase tracking-wider">Total</span>
            <div className="text-right">
              <p className="text-xl font-black text-white">{formatCurrency(sessionTotal)}</p>
              <div className="flex gap-1 justify-end mt-1">
                {session.splitPayments?.[PaymentMethod.CASH] ? <Banknote className="w-3 h-3 text-indigo-400" /> : null}
                {session.splitPayments?.[PaymentMethod.UPI] ? <IndianRupee className="w-3 h-3 text-orange-400" /> : null}
                {session.splitPayments?.[PaymentMethod.ONLINE] ? <Smartphone className="w-3 h-3 text-green-400" /> : null}
                {session.splitPayments?.[PaymentMethod.CARD] ? <CreditCard className="w-3 h-3 text-purple-400" /> : null}
                {session.splitPayments?.[PaymentMethod.CREDIT] ? <Banknote className="w-3 h-3 text-amber-400" /> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2 mb-4">
          {session.services.map((s, idx) => (
            <div key={idx} className="flex justify-between items-center text-xs sm:text-sm">
              <span className="text-slate-400 truncate pr-4">{s.name}</span>
              <span className="text-slate-300 font-mono shrink-0">{formatCurrency(s.price)}</span>
            </div>
          ))}
          {(session as any).productSales?.map((p: any, idx: number) => (
            <div key={`prod-${idx}`} className="flex justify-between items-center text-xs sm:text-sm">
              <span className="text-amber-400 truncate pr-4">🛒 {p.productName} ×{p.quantity}</span>
              <span className="text-amber-300 font-mono shrink-0">{formatCurrency(p.totalAmount)}</span>
            </div>
          ))}
        </div>

        {(session.tipAmount as number) > 0 ? (
          <div className="flex justify-between items-center py-2 border-t border-slate-700/50 text-xs sm:text-sm italic">
            <span className="text-pink-400 flex items-center gap-1"><Heart className="w-3 h-3" /> Gratuity</span>
            <span className="text-pink-400 font-mono">+{formatCurrency(session.tipAmount as number)}</span>
          </div>
        ) : null}

        <div className="mt-3 pt-3 border-t border-slate-700/50 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {Object.entries(session.splitPayments || {}).map(([method, amount]) => (
              (amount as number) > 0 && (
                <span key={method} className="text-[10px] uppercase font-black bg-slate-900/50 px-2 py-1 rounded-md text-slate-500 border border-slate-700/50">
                  {method}: {formatCurrency(amount as number)}
                </span>
              )
            ))}
          </div>
          <button
            onClick={() => handleReceiptClick(session)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 hover:border-emerald-500/50 rounded-lg text-xs font-bold text-emerald-400 transition-all"
          >
            <FileText className="w-3 h-3" />
            <span>Receipt</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Date Picker - Same style as Galla tab */}
      <div className="flex items-center justify-center bg-slate-800/50 border border-slate-700 rounded-xl p-2">
        <button onClick={handlePrevDay} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 px-4 min-w-[180px] justify-center text-sm font-bold text-slate-200">
          <Calendar className="w-4 h-4 text-indigo-400" />
          {isToday ? 'Today' : selectedDate.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
        <button onClick={handleNextDay} disabled={isToday} className={`p-2 rounded-lg transition-colors ${isToday ? 'text-slate-600 cursor-not-allowed' : 'hover:bg-slate-700 text-slate-400 hover:text-white'}`}>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {isEmpty ? (
        <div className="text-center py-16 px-4">
          <div className="bg-slate-800/50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-slate-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-400">No history yet</h3>
          <p className="text-slate-500 mt-1 text-sm">Completed sessions will appear here.</p>
        </div>
      ) : (<>

      {/* Search, Sort, and View Toggle */}
      <div className="flex flex-wrap gap-3">
        {/* Search Input */}
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search client, service, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 outline-none transition-colors"
          />
        </div>
        {/* Sort Buttons */}
        <div className="flex bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden">
          <button
            onClick={() => handleSort('time')}
            className={`flex items-center gap-1 px-3 py-2.5 text-xs font-bold transition-colors ${sortField === 'time' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-white'}`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Time</span>
            {sortField === 'time' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
          </button>
          <button
            onClick={() => handleSort('amount')}
            className={`flex items-center gap-1 px-3 py-2.5 text-xs font-bold transition-colors border-l border-slate-700 ${sortField === 'amount' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-white'}`}
          >
            <IndianRupee className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Amount</span>
            {sortField === 'amount' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
          </button>
        </div>
        {/* View Toggle */}
        <div className="flex bg-slate-800/50 border border-slate-700 p-0.5 rounded-xl">
          <button
            onClick={() => { setViewMode('flat'); setCollapsedHours(new Set()); }}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'flat' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >Flat</button>
          <button
            onClick={() => setViewMode('hourly')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'hourly' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >Hourly</button>
        </div>
      </div>

      {/* Quick Stats (hourly mode) */}
      {viewMode === 'hourly' && hourlyStats && (
        <div className="flex flex-wrap gap-2">
          {hourlyStats.peakGroup && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-amber-500/10 text-amber-400 px-3 py-1.5 rounded-lg border border-amber-500/20">
              <TrendingUp className="w-3 h-3" />
              Peak: {hourlyStats.peakGroup.label} ({formatCurrency(hourlyStats.peakGroup.totalRevenue)})
            </span>
          )}
          {hourlyStats.topStaff && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-indigo-500/10 text-indigo-400 px-3 py-1.5 rounded-lg border border-indigo-500/20">
              <User className="w-3 h-3" />
              Top Staff: {hourlyStats.topStaff.name} ({hourlyStats.topStaff.count} sessions)
            </span>
          )}
        </div>
      )}

      {/* Clock In/Out Card */}
      {employeeId && (
        <div className="bg-gradient-to-br from-slate-800/80 to-slate-900 border border-slate-700 rounded-2xl p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            Clock
          </h3>
          
          {selectedDateClockRecord ? (() => {
            // Helper functions for formatting
            const formatDurationReadable = (hours: number) => {
              const hrs = Math.floor(hours);
              const mins = Math.round((hours - hrs) * 60);
              if (hrs === 0) return `${mins} min`;
              if (mins === 0) return `${hrs} hr`;
              return `${hrs} hr ${mins} min`;
            };

            const getClockOutLabel = (method: string | undefined) => {
              switch (method) {
                case 'force_logout': return { label: 'Forced Clock-Out', color: 'text-red-400', bg: 'bg-red-500/20' };
                case 'auto': return { label: 'Auto Clock-Out', color: 'text-orange-400', bg: 'bg-orange-500/20' };
                case 'manual': return { label: 'Manual', color: 'text-blue-400', bg: 'bg-blue-500/20' };
                default: return { label: 'Normal', color: 'text-green-400', bg: 'bg-green-500/20' };
              }
            };

            const formatStoreTime = (time: string | undefined) => {
              if (!time) return '--';
              // Handle time formats like "09:00:00" or "09:00"
              const [hours, minutes] = time.split(':').map(Number);
              const period = hours >= 12 ? 'PM' : 'AM';
              const displayHours = hours % 12 || 12;
              return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
            };

            const clockOutInfo = getClockOutLabel(selectedDateClockRecord.clockOutMethod);
            
            // Calculate work hours if not provided
            let workHours = selectedDateClockRecord.totalHours;
            if (!workHours && selectedDateClockRecord.clockOutTime) {
              const clockIn = new Date(selectedDateClockRecord.clockInTime).getTime();
              const clockOut = new Date(selectedDateClockRecord.clockOutTime).getTime();
              workHours = (clockOut - clockIn) / (1000 * 60 * 60) - (selectedDateClockRecord.breakHours || 0);
            }

            return (
            <div className="space-y-4">
              {/* Store & Timings Header */}
              {selectedDateClockRecord.storeName && (
                <div className="flex items-center justify-between bg-slate-800/50 rounded-xl px-4 py-3 mb-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-cyan-400" />
                    <span className="font-bold text-white">{selectedDateClockRecord.storeName}</span>
                  </div>
                  {(selectedDateClockRecord.storeOpeningTime || selectedDateClockRecord.storeClosingTime) && (
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase">Store Hours</p>
                      <p className="text-xs font-medium text-slate-300">
                        {formatStoreTime(selectedDateClockRecord.storeOpeningTime)} - {formatStoreTime(selectedDateClockRecord.storeClosingTime)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Clock In/Out Times */}
              <div className="grid grid-cols-2 gap-4">
                {/* Clock In */}
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 bg-green-500/20 rounded-lg flex items-center justify-center">
                      <LogIn className="w-4 h-4 text-green-400" />
                    </div>
                    <span className="text-xs font-bold text-green-400 uppercase">Clock In</span>
                  </div>
                  <p className="text-xl font-black text-white">
                    {new Date(selectedDateClockRecord.clockInTime).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    via {selectedDateClockRecord.clockInMethod === 'app' ? 'App' : selectedDateClockRecord.clockInMethod || 'App'}
                  </p>
                </div>

                {/* Clock Out */}
                <div className={`${selectedDateClockRecord.clockOutTime ? 'bg-red-500/10 border-red-500/30' : 'bg-amber-500/10 border-amber-500/30'} border rounded-xl p-3`}>
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-8 h-8 ${selectedDateClockRecord.clockOutTime ? 'bg-red-500/20' : 'bg-amber-500/20'} rounded-lg flex items-center justify-center`}>
                      <LogOut className={`w-4 h-4 ${selectedDateClockRecord.clockOutTime ? 'text-red-400' : 'text-amber-400'}`} />
                    </div>
                    <span className={`text-xs font-bold ${selectedDateClockRecord.clockOutTime ? 'text-red-400' : 'text-amber-400'} uppercase`}>Clock Out</span>
                  </div>
                  {selectedDateClockRecord.clockOutTime ? (
                    <>
                      <p className="text-xl font-black text-white">
                        {new Date(selectedDateClockRecord.clockOutTime).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <div className="flex items-center gap-1 mt-1">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${clockOutInfo.bg} ${clockOutInfo.color} font-bold`}>
                          {clockOutInfo.label}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="text-lg font-bold text-amber-400">Active Shift</p>
                  )}
                </div>
              </div>

              {/* Detailed Shift Report */}
              <div className="bg-slate-900/50 border border-slate-700/50 rounded-xl p-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Shift Summary</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {/* Total Work Time */}
                  <div className="text-center">
                    <div className="w-10 h-10 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                      <Clock className="w-5 h-5 text-indigo-400" />
                    </div>
                    <p className="text-lg font-black text-white">
                      {workHours ? formatDurationReadable(workHours) : '--'}
                    </p>
                    <p className="text-[10px] text-slate-500 uppercase">Work Time</p>
                  </div>

                  {/* Break Time */}
                  <div className="text-center">
                    <div className="w-10 h-10 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                      <Coffee className="w-5 h-5 text-amber-400" />
                    </div>
                    <p className="text-lg font-black text-white">
                      {selectedDateClockRecord.breakHours > 0 
                        ? `~${Math.round(selectedDateClockRecord.breakHours * 60)} min`
                        : '0 min'}
                    </p>
                    <p className="text-[10px] text-slate-500 uppercase">Break Time</p>
                  </div>

                  {/* Total Shift Duration */}
                  <div className="text-center col-span-2 sm:col-span-1">
                    <div className="w-10 h-10 bg-cyan-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                      <TrendingUp className="w-5 h-5 text-cyan-400" />
                    </div>
                    <p className="text-lg font-black text-white">
                      {selectedDateClockRecord.clockOutTime
                        ? formatDurationReadable(
                            // Use totalHours from DB if available, otherwise calculate (with break added back)
                            selectedDateClockRecord.totalHours
                              ? (selectedDateClockRecord.totalHours + (selectedDateClockRecord.breakHours || 0))
                              : Math.abs(
                                  (new Date(selectedDateClockRecord.clockOutTime).getTime() -
                                   new Date(selectedDateClockRecord.clockInTime).getTime()) / (1000 * 60 * 60)
                                )
                          )
                        : '--'}
                    </p>
                    <p className="text-[10px] text-slate-500 uppercase">Total Duration</p>
                  </div>
                </div>
              </div>

              {/* Additional Info Row */}
              {(selectedDateClockRecord.storeSwitchCount !== undefined && selectedDateClockRecord.storeSwitchCount > 0) && (
                <div className="flex flex-wrap gap-3 pt-2">
                  <div className="flex items-center gap-2 bg-purple-500/10 border border-purple-500/30 rounded-lg px-3 py-2">
                    <MapPin className="w-4 h-4 text-purple-400" />
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Store Switches</p>
                      <p className="text-sm font-bold text-white">{selectedDateClockRecord.storeSwitchCount} times</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Clock Out Notes (if any) */}
              {selectedDateClockRecord.clockOutNotes && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mt-2">
                  <p className="text-[10px] text-amber-400 uppercase font-bold mb-1">Note</p>
                  <p className="text-xs text-slate-300">{selectedDateClockRecord.clockOutNotes}</p>
                </div>
              )}
            </div>
            );
          })() : (
            <div className="text-center py-6">
              <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3">
                <Clock className="w-6 h-6 text-slate-600" />
              </div>
              <p className="text-slate-500 text-sm">No shift recorded for this date</p>
            </div>
          )}
        </div>
      )}

      {/* Summary Card */}
      <div className="bg-gradient-to-br from-indigo-900/40 to-slate-900 border border-indigo-500/20 rounded-3xl p-5 sm:p-6 shadow-2xl">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-indigo-300 text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1">{isToday ? "Today's Revenue" : "Day's Revenue"}</p>
            <h2 className="text-3xl sm:text-4xl font-black text-white flex items-baseline gap-1">
              {formatCurrency(totalEarnings)}
            </h2>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-2 text-green-400 font-bold mb-1">
              <TrendingUp className="w-4 h-4" />
              <span className="text-sm sm:text-base">{filteredHistory.length} Sessions</span>
            </div>
            <p className="text-slate-500 text-[10px] sm:text-xs font-medium">{totalServices} Services total</p>
            {totalTips > 0 && (
              <p className="text-amber-400 text-[10px] sm:text-xs font-bold mt-0.5">Tips: {formatCurrency(totalTips)}</p>
            )}
          </div>
        </div>
        {/* Payment Breakdown */}
        {(paymentBreakdown.cash > 0 || paymentBreakdown.upi > 0 || paymentBreakdown.online > 0 || paymentBreakdown.card > 0 || paymentBreakdown.credit > 0) && (
          <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-indigo-500/20">
            {paymentBreakdown.cash > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                <Banknote className="w-3 h-3" /> Cash {formatCurrency(paymentBreakdown.cash)}
              </span>
            )}
            {paymentBreakdown.upi > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-400">
                <Smartphone className="w-3 h-3" /> UPI {formatCurrency(paymentBreakdown.upi)}
              </span>
            )}
            {paymentBreakdown.online > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-400">
                <Smartphone className="w-3 h-3" /> Online {formatCurrency(paymentBreakdown.online)}
              </span>
            )}
            {paymentBreakdown.card > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-400">
                <CreditCard className="w-3 h-3" /> Card {formatCurrency(paymentBreakdown.card)}
              </span>
            )}
            {paymentBreakdown.credit > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-400">
                <Banknote className="w-3 h-3" /> Credit {formatCurrency(paymentBreakdown.credit)}
              </span>
            )}
          </div>
        )}
      </div>

      <h3 className="text-lg font-bold px-2">Service History</h3>

      <div className="space-y-4">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-10 px-4">
            <p className="text-slate-500">{searchQuery ? 'No sessions match your search.' : 'No sessions found for the selected date.'}</p>
          </div>
        ) : viewMode === 'hourly' ? (
          /* Hourly grouped view */
          hourlyGroups.map(group => {
            const isCollapsed = collapsedHours.has(group.key);
            return (
              <div key={`hour-${group.key}`}>
                {/* Hour group header */}
                <button
                  onClick={() => toggleHourCollapse(group.key)}
                  className="w-full flex items-center justify-between bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 hover:bg-slate-700/50 transition-colors mb-2"
                >
                  <div className="flex items-center gap-2">
                    {isCollapsed ? <ChevronRight className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-indigo-400" />}
                    <span className="font-bold text-white text-sm">{group.label}</span>
                    <span className="text-xs text-slate-500 font-bold">{group.count} session{group.count !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-bold text-green-400">{formatCurrency(group.totalRevenue)}</span>
                    {group.tipAmount > 0 && <span className="text-xs font-mono font-bold text-amber-400">Tips: {formatCurrency(group.tipAmount)}</span>}
                  </div>
                </button>
                {/* Session cards inside group */}
                {!isCollapsed && (
                  <div className="space-y-3 ml-2 pl-4 border-l-2 border-indigo-500/20">
                    {group.sessions.map(session => renderSessionCard(session))}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          /* Flat view */
          filteredHistory.map(session => renderSessionCard(session))
        )}
      </div>

      {/* Receipt Modal */}
      {receiptModal.open && receiptModal.session && receiptModal.receipt && (
        <ReceiptModal
          appointment={{
            appointmentId: receiptModal.session.id,
            appointmentNumber: `SESSION-${receiptModal.session.id.slice(-8)}`,
            customerName: receiptModal.session.client?.name || 'Guest',
            customerPhone: receiptModal.session.client?.phone || '',
            storeId: receiptModal.session.storeId || '',
            appointmentDate: new Date(receiptModal.session.endTime || receiptModal.session.startTime).toISOString().split('T')[0],
            appointmentStartTime: new Date(receiptModal.session.startTime).toTimeString().slice(0, 5),
            estimatedAmount: receiptModal.session.totalAmount,
            assignedStaffId: receiptModal.session.employeeId,
          }}
          store={stores.find(s => s.storeId === receiptModal.session?.storeId) || null}
          onClose={() => setReceiptModal({ open: false, session: null, receipt: null })}
          staff={{ [receiptModal.session.employeeId || '']: receiptModal.session.employeeName || 'Staff' }}
          receipt={receiptModal.receipt}
        />
      )}
      </>)}
    </div>
  );
};
