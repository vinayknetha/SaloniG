import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Download,
  IndianRupee,
  Banknote,
  Smartphone,
  Globe,
  CreditCard,
  Coins,
  Loader2,
  CalendarDays,
  TrendingUp,
  Users,
  Store as StoreIcon,
  ChevronDown,
} from 'lucide-react';
import type { Store } from '../types';
import { useFiscalPeriod } from '../src/hooks/useFiscalPeriod';
import * as XLSX from 'xlsx';

interface PaymentReportProps {
  businessId?: string;
  businessName?: string;
  stores?: Store[];
  onBack?: () => void;
}

interface ReportData {
  totalRevenue: number;
  totalSessions: number;
  totalTips: number;
  svcCash: number;
  svcUpi: number;
  svcOnline: number;
  svcCard: number;
  svcCredit: number;
  prodCash: number;
  prodUpi: number;
  prodOnline: number;
  prodCard: number;
  prodCredit: number;
  storeBreakdown: { storeId: string; storeName: string; cash: number; upi: number; online: number; card: number; credit: number; total: number }[];
  dailyTrend: { date: string; cash: number; upi: number; online: number; card: number; credit: number; total: number }[];
}

const formatINR = (n: number | undefined | null) => `₹${(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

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

const sanitizeToken = (value: string) =>
  (value || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Unknown';

const sanitizeSheetName = (value: string) =>
  (value || 'Sheet')
    .replace(/[\\/?*\[\]:]/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet';

const toNumber = (n: number | undefined | null) => Number(n || 0);

const normalizeReportData = (d: any): ReportData => {
  const normalized: ReportData = {
    totalRevenue: toNumber(d?.totalRevenue),
    totalSessions: toNumber(d?.totalSessions),
    totalTips: toNumber(d?.totalTips),
    svcCash: toNumber(d?.svcCash),
    svcUpi: toNumber(d?.svcUpi),
    svcOnline: toNumber(d?.svcOnline),
    svcCard: toNumber(d?.svcCard),
    svcCredit: toNumber(d?.svcCredit),
    prodCash: toNumber(d?.prodCash),
    prodUpi: toNumber(d?.prodUpi),
    prodOnline: toNumber(d?.prodOnline),
    prodCard: toNumber(d?.prodCard),
    prodCredit: toNumber(d?.prodCredit),
    storeBreakdown: Array.isArray(d?.storeBreakdown)
      ? d.storeBreakdown.map((s: any) => ({
          storeId: s.storeId,
          storeName: s.storeName,
          cash: toNumber(s.cash),
          upi: toNumber(s.upi),
          online: toNumber(s.online),
          card: toNumber(s.card),
          credit: toNumber(s.credit),
          total: toNumber(s.total || s.revenue || (toNumber(s.cash) + toNumber(s.upi) + toNumber(s.online) + toNumber(s.card) + toNumber(s.credit))),
        }))
      : [],
    dailyTrend: Array.isArray(d?.dailyTrend)
      ? d.dailyTrend.map((day: any) => ({
          date: day.date,
          cash: toNumber(day.cash),
          upi: toNumber(day.upi),
          online: toNumber(day.online),
          card: toNumber(day.card),
          credit: toNumber(day.credit),
          total: toNumber(day.total || day.revenue),
        }))
      : [],
  };

  return normalized;
};

const buildSheetRows = (sheetTitle: string, data: ReportData, startDate: string, endDate: string, businessDisplayName: string, includeStoreBreakdown: boolean) => {
  const totalCash = toNumber(data.svcCash) + toNumber(data.prodCash);
  const totalUpi = toNumber(data.svcUpi) + toNumber(data.prodUpi);
  const totalOnline = toNumber(data.svcOnline) + toNumber(data.prodOnline);
  const totalCard = toNumber(data.svcCard) + toNumber(data.prodCard);
  const totalCredit = toNumber(data.svcCredit) + toNumber(data.prodCredit);
  const grandTotal = totalCash + totalUpi + totalOnline + totalCard + totalCredit;
  const avgTicket = data.totalSessions > 0 ? toNumber(data.totalRevenue) / data.totalSessions : 0;

  const rows: any[][] = [
    ['Sales Report'],
    ['Business', businessDisplayName],
    ['Store', sheetTitle],
    ['Date Range', `${startDate} to ${endDate}`],
    ['Generated At', new Date().toLocaleString('en-IN')],
    [],
    ['Summary'],
    ['Total Revenue', toNumber(data.totalRevenue)],
    ['Total Sessions', toNumber(data.totalSessions)],
    ['Total Tips', toNumber(data.totalTips)],
    ['Average Ticket', avgTicket],
    [],
    ['Payment Method Breakdown'],
    ['Method', 'Service', 'Product', 'Total'],
    ['Cash', toNumber(data.svcCash), toNumber(data.prodCash), totalCash],
    ['UPI', toNumber(data.svcUpi), toNumber(data.prodUpi), totalUpi],
    ['Online', toNumber(data.svcOnline), toNumber(data.prodOnline), totalOnline],
    ['Card', toNumber(data.svcCard), toNumber(data.prodCard), totalCard],
    ['Credit', toNumber(data.svcCredit), toNumber(data.prodCredit), totalCredit],
    ['Grand Total', '', '', grandTotal],
    [],
    ['Daily Trend'],
    ['Date', 'Cash', 'UPI', 'Online', 'Card', 'Credit', 'Total'],
  ];

  data.dailyTrend.forEach((day) => {
    rows.push([
      day.date,
      toNumber(day.cash),
      toNumber(day.upi),
      toNumber(day.online),
      toNumber(day.card),
      toNumber(day.credit),
      toNumber(day.total),
    ]);
  });

  if (includeStoreBreakdown) {
    rows.push([]);
    rows.push(['Store Breakdown']);
    rows.push(['Store', 'Cash', 'UPI', 'Online', 'Card', 'Credit', 'Total']);
    data.storeBreakdown.forEach((store) => {
      rows.push([
        store.storeName,
        toNumber(store.cash),
        toNumber(store.upi),
        toNumber(store.online),
        toNumber(store.card),
        toNumber(store.credit),
        toNumber(store.total),
      ]);
    });
  }

  return rows;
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
  totalRevenue: 0, totalSessions: 0, totalTips: 0,
  svcCash: 0, svcUpi: 0, svcOnline: 0, svcCard: 0, svcCredit: 0,
  prodCash: 0, prodUpi: 0, prodOnline: 0, prodCard: 0, prodCredit: 0,
  storeBreakdown: [], dailyTrend: [],
};

export const PaymentReport: React.FC<PaymentReportProps> = ({ businessId, businessName, stores, onBack }) => {
  const { currentPeriod } = useFiscalPeriod(businessId);
  const [preset, setPreset] = useState<Preset>('today');
  const [startDate, setStartDate] = useState(() => formatDate(new Date()));
  const [endDate, setEndDate] = useState(() => formatDate(new Date()));
  const [storeId, setStoreId] = useState<string>('');
  const [data, setData] = useState<ReportData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [plData, setPlData] = useState({ revenue: 0, expenses: 0, expenseCount: 0, advances: 0, advanceCount: 0, cogs: 0, commissions: 0, discounts: 0, netProfit: 0 });

  const fetchReportData = useCallback(async (targetStoreId?: string): Promise<ReportData> => {
    if (!businessId) return emptyData;
    const params = new URLSearchParams({ businessId, startDate, endDate });
    if (targetStoreId) params.set('storeId', targetStoreId);
    const res = await fetch(`/api/reports/payment-breakdown?${params}`);
    const json = await res.json();
    if (!json.success) return emptyData;
    return normalizeReportData(json.data);
  }, [businessId, startDate, endDate]);

  const fetchReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId, startDate, endDate });
      if (storeId) params.set('storeId', storeId);
      const res = await fetch(`/api/reports/payment-breakdown?${params}`);
      const json = await res.json();
      if (json.success) {
        setData(normalizeReportData(json.data));
      } else setData(emptyData);
    } catch {
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  }, [businessId, startDate, endDate, storeId]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  // Fetch P&L data from the same profit-loss API used by the P&L Report page
  useEffect(() => {
    if (!businessId) return;
    const fetchPL = async () => {
      try {
        const params = new URLSearchParams({ businessId, startDate, endDate });
        if (storeId) params.set('storeId', storeId);
        const res = await fetch(`/api/reports/profit-loss?${params}`);
        if (res.ok) {
          const json = await res.json();
          const d = json.data || json;
          setPlData({
            revenue: parseFloat(d.grossRevenue) || 0,
            expenses: parseFloat(d.totalExpenses) || 0,
            expenseCount: d.expenseCount || 0,
            advances: parseFloat(d.advancesDisbursed) || 0,
            advanceCount: d.advancesDisbursedCount || 0,
            cogs: parseFloat(d.productCogs) || 0,
            commissions: parseFloat(d.totalCommissions) || 0,
            discounts: parseFloat(d.totalDiscounts) || 0,
            netProfit: parseFloat(d.netProfit) || 0,
          });
        } else {
          setPlData({ revenue: 0, expenses: 0, expenseCount: 0, advances: 0, advanceCount: 0, cogs: 0, commissions: 0, discounts: 0, netProfit: 0 });
        }
      } catch {
        setPlData({ revenue: 0, expenses: 0, expenseCount: 0, advances: 0, advanceCount: 0, cogs: 0, commissions: 0, discounts: 0, netProfit: 0 });
      }
    };
    fetchPL();
  }, [businessId, startDate, endDate, storeId]);

  const handlePreset = (p: Preset) => {
    setPreset(p);
    if (p !== 'custom') {
      const { start, end } = getPresetDates(p, currentPeriod);
      setStartDate(formatDate(start));
      setEndDate(formatDate(end));
    }
  };

  // Computed totals
  const totalCash = data.svcCash + data.prodCash;
  const totalUpi = data.svcUpi + data.prodUpi;
  const totalOnline = data.svcOnline + data.prodOnline;
  const totalCard = data.svcCard + data.prodCard;
  const totalCredit = (data.svcCredit || 0) + (data.prodCredit || 0);
  const grandTotal = totalCash + totalUpi + totalOnline + totalCard + totalCredit;
  const avgTicket = data.totalSessions > 0 ? data.totalRevenue / data.totalSessions : 0;

  const pct = (v: number) => grandTotal > 0 ? Math.round((v / grandTotal) * 100) : 0;

  const paymentMethods = [
    { label: 'Cash', amount: totalCash, icon: Banknote, pct: pct(totalCash), color: 'emerald', svc: data.svcCash, prod: data.prodCash },
    { label: 'UPI', amount: totalUpi, icon: Smartphone, pct: pct(totalUpi), color: 'blue', svc: data.svcUpi, prod: data.prodUpi },
    { label: 'Online', amount: totalOnline, icon: Globe, pct: pct(totalOnline), color: 'purple', svc: data.svcOnline, prod: data.prodOnline },
    { label: 'Card', amount: totalCard, icon: CreditCard, pct: pct(totalCard), color: 'orange', svc: data.svcCard, prod: data.prodCard },
    { label: 'Credit', amount: totalCredit, icon: Coins, pct: pct(totalCredit), color: 'amber', svc: data.svcCredit || 0, prod: data.prodCredit || 0 },
  ];

  const colorMap: Record<string, { bg: string; text: string; bar: string; border: string; iconBg: string }> = {
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', bar: 'bg-emerald-500', border: 'border-emerald-500/30', iconBg: 'bg-emerald-500/20' },
    blue: { bg: 'bg-blue-500/10', text: 'text-blue-400', bar: 'bg-blue-500', border: 'border-blue-500/30', iconBg: 'bg-blue-500/20' },
    purple: { bg: 'bg-purple-500/10', text: 'text-purple-400', bar: 'bg-purple-500', border: 'border-purple-500/30', iconBg: 'bg-purple-500/20' },
    orange: { bg: 'bg-orange-500/10', text: 'text-orange-400', bar: 'bg-orange-500', border: 'border-orange-500/30', iconBg: 'bg-orange-500/20' },
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-400', bar: 'bg-amber-500', border: 'border-amber-500/30', iconBg: 'bg-amber-500/20' },
  };

  const selectedStoreName = storeId
    ? stores?.find(s => (s.storeId || s.id) === storeId)?.name || 'Store'
    : 'All Stores';

  const handleExportXlsx = useCallback(async () => {
    if (!businessId || exporting) return;

    setExporting(true);
    try {
      const businessLabel = sanitizeToken(businessName || 'Business');
      const dateLabel = `${startDate}_to_${endDate}`;
      const workbook = XLSX.utils.book_new();

      if (storeId) {
        const selected = stores?.find(s => (s.storeId || s.id) === storeId);
        const selectedName = selected?.name || 'Store';
        const selectedData = await fetchReportData(storeId);

        const rows = buildSheetRows(selectedName, selectedData, startDate, endDate, businessName || 'Business', false);
        const ws = XLSX.utils.aoa_to_sheet(rows);
        XLSX.utils.book_append_sheet(workbook, ws, sanitizeSheetName(selectedName));

        const fileName = `${businessLabel}_${sanitizeToken(selectedName)}_Sales_Report_${dateLabel}.xlsx`;
        XLSX.writeFile(workbook, fileName);
      } else {
        const allData = await fetchReportData();
        const allRows = buildSheetRows('All Stores', allData, startDate, endDate, businessName || 'Business', true);
        const allWs = XLSX.utils.aoa_to_sheet(allRows);
        XLSX.utils.book_append_sheet(workbook, allWs, 'All Stores');

        const uniqueStores = (stores || []).filter((s, idx, arr) => {
          const id = s.storeId || s.id;
          return id && arr.findIndex(x => (x.storeId || x.id) === id) === idx;
        });

        for (const s of uniqueStores) {
          const id = s.storeId || s.id;
          if (!id) continue;
          const sheetData = await fetchReportData(id);
          const rows = buildSheetRows(s.name, sheetData, startDate, endDate, businessName || 'Business', false);
          const ws = XLSX.utils.aoa_to_sheet(rows);
          XLSX.utils.book_append_sheet(workbook, ws, sanitizeSheetName(s.name));
        }

        const fileName = `${businessLabel}_All_Stores_Sales_Report_${dateLabel}.xlsx`;
        XLSX.writeFile(workbook, fileName);
      }
    } catch (error) {
      console.error('Failed to export sales report:', error);
      alert('Failed to export Sales Report. Please try again.');
    } finally {
      setExporting(false);
    }
  }, [businessId, businessName, exporting, fetchReportData, startDate, endDate, storeId, stores]);

  return (
    <div className="animate-in fade-in duration-500 space-y-4 sm:space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </button>
        )}
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Sales Report</h1>
          <p className="text-slate-400 text-xs sm:text-sm">Cash, UPI & payment breakdown</p>
        </div>
        <button
          onClick={handleExportXlsx}
          disabled={exporting || loading}
          className="ml-auto inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-lime-600 text-white text-xs sm:text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed hover:bg-lime-500 transition-colors"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Export XLSX'}
        </button>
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
                ? 'bg-lime-600 text-white'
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
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${!storeId ? 'text-lime-400 font-semibold' : 'text-slate-200'}`}
                >
                  All Stores
                </button>
                {stores.map(s => (
                  <button
                    key={s.storeId || s.id}
                    onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${storeId === (s.storeId || s.id) ? 'text-lime-400 font-semibold' : 'text-slate-200'}`}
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
          : `${displayDate(new Date(startDate + 'T00:00:00'))} — ${displayDate(new Date(endDate + 'T00:00:00'))}`}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-lime-500 animate-spin" />
        </div>
      ) : data.totalRevenue === 0 && data.totalSessions === 0 ? (
        /* Empty State */
        <div className="text-center py-16">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4">
            <IndianRupee className="w-8 h-8 text-slate-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-300 mb-1">No transactions</h3>
          <p className="text-sm text-slate-500">No sales data found for the selected period</p>
        </div>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            <div className="bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-500/20">
                  <IndianRupee className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70">Total Revenue</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalRevenue)}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-blue-600/20 to-blue-900/30 rounded-2xl p-3 sm:p-4 border border-blue-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-500/20">
                  <Users className="w-4 h-4 text-blue-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-300/70">Sessions</p>
                  <p className="text-lg sm:text-xl font-black text-white">{data.totalSessions}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-pink-600/20 to-pink-900/30 rounded-2xl p-3 sm:p-4 border border-pink-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-pink-500/20">
                  <TrendingUp className="w-4 h-4 text-pink-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-pink-300/70">Tips</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalTips)}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-amber-600/20 to-amber-900/30 rounded-2xl p-3 sm:p-4 border border-amber-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/20">
                  <IndianRupee className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-amber-300/70">Avg Ticket</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(avgTicket)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Profit & Loss Summary */}
          {(plData.revenue > 0 || plData.expenses > 0 || plData.advances > 0) && (() => {
            const netProfit = plData.netProfit;
            const isPositive = netProfit >= 0;
            const totalDeductions = plData.discounts + plData.cogs + plData.expenses + plData.commissions + plData.advances;
            return (
              <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Profit & Loss</h3>
                <div className="space-y-2">
                  {/* Revenue row */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-300">Gross Revenue</span>
                    <span className="text-sm font-bold text-emerald-400">+ {formatINR(plData.revenue)}</span>
                  </div>
                  {/* Discounts row */}
                  {plData.discounts > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">Discounts</span>
                      <span className="text-sm font-bold text-red-400">- {formatINR(plData.discounts)}</span>
                    </div>
                  )}
                  {/* COGS row */}
                  {plData.cogs > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">Product COGS</span>
                      <span className="text-sm font-bold text-red-400">- {formatINR(plData.cogs)}</span>
                    </div>
                  )}
                  {/* Expenses row */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-300">Store Expenses <span className="text-[10px] text-slate-500">({plData.expenseCount})</span></span>
                    <span className="text-sm font-bold text-red-400">- {formatINR(plData.expenses)}</span>
                  </div>
                  {/* Commissions row */}
                  {plData.commissions > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">Commissions</span>
                      <span className="text-sm font-bold text-red-400">- {formatINR(plData.commissions)}</span>
                    </div>
                  )}
                  {/* Advances row */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-300">Cash Advances <span className="text-[10px] text-slate-500">({plData.advanceCount} approved)</span></span>
                    <span className="text-sm font-bold text-red-400">- {formatINR(plData.advances)}</span>
                  </div>
                  {/* Divider */}
                  <div className="border-t border-slate-700 pt-2 mt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">Net Profit</span>
                      <span className={`text-lg font-black ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                        {isPositive ? '+' : ''}{formatINR(netProfit)}
                      </span>
                    </div>
                    {plData.revenue > 0 && (
                      <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden flex">
                        <div className="h-full bg-emerald-500 rounded-l-full" style={{ width: `${Math.max(2, (netProfit / plData.revenue) * 100)}%` }} />
                        {plData.expenses > 0 && (
                          <div className="h-full bg-orange-500" style={{ width: `${(plData.expenses / plData.revenue) * 100}%` }} />
                        )}
                        {plData.advances > 0 && (
                          <div className="h-full bg-red-500 rounded-r-full" style={{ width: `${(plData.advances / plData.revenue) * 100}%` }} />
                        )}
                      </div>
                    )}
                    {plData.revenue > 0 && (
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-500">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> Profit {Math.round((netProfit / plData.revenue) * 100)}%</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-orange-500 inline-block" /> Expenses {Math.round((plData.expenses / plData.revenue) * 100)}%</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-red-500 inline-block" /> Advances {Math.round((plData.advances / plData.revenue) * 100)}%</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Payment Method Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {paymentMethods.map(pm => {
              const c = colorMap[pm.color];
              return (
                <div key={pm.label} className={`rounded-2xl p-3 sm:p-4 border ${c.border} ${c.bg}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`p-1.5 rounded-lg ${c.iconBg}`}>
                      <pm.icon className={`w-4 h-4 ${c.text}`} />
                    </div>
                    <span className="text-xs font-bold text-slate-300 uppercase">{pm.label}</span>
                    <span className={`ml-auto text-xs font-bold ${c.text}`}>{pm.pct}%</span>
                  </div>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(pm.amount)}</p>
                  {/* Progress bar */}
                  <div className="mt-2 h-1.5 rounded-full bg-slate-700/50 overflow-hidden">
                    <div className={`h-full rounded-full ${c.bar} transition-all duration-500`} style={{ width: `${pm.pct}%` }} />
                  </div>
                  {/* Service vs Product split */}
                  {(pm.svc > 0 || pm.prod > 0) && (
                    <div className="mt-2 flex justify-between text-[10px] text-slate-400">
                      <span>Svc: {formatINR(pm.svc)}</span>
                      <span>Prod: {formatINR(pm.prod)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Daily Trend */}
          {data.dailyTrend.length > 1 && (
            <div className="bg-slate-800/50 rounded-2xl border border-slate-700/50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700/50">
                <h3 className="text-sm font-bold text-white">Daily Trend</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700/30">
                      <th className="text-left px-4 py-2 font-semibold">Date</th>
                      <th className="text-right px-3 py-2 font-semibold">Cash</th>
                      <th className="text-right px-3 py-2 font-semibold">UPI</th>
                      <th className="text-right px-3 py-2 font-semibold">Online</th>
                      <th className="text-right px-3 py-2 font-semibold">Card</th>
                      <th className="text-right px-3 py-2 font-semibold">Credit</th>
                      <th className="text-right px-4 py-2 font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.dailyTrend.map(day => (
                      <tr key={day.date} className="border-b border-slate-700/20 hover:bg-slate-700/20">
                        <td className="px-4 py-2 text-slate-200 font-medium">{displayShortDate(day.date)}</td>
                        <td className="text-right px-3 py-2 text-emerald-400">{formatINR(day.cash)}</td>
                        <td className="text-right px-3 py-2 text-blue-400">{formatINR(day.upi)}</td>
                        <td className="text-right px-3 py-2 text-purple-400">{formatINR(day.online)}</td>
                        <td className="text-right px-3 py-2 text-orange-400">{formatINR(day.card)}</td>
                        <td className="text-right px-3 py-2 text-amber-400">{formatINR(day.credit || 0)}</td>
                        <td className="text-right px-4 py-2 text-white font-bold">{formatINR(day.total)}</td>
                      </tr>
                    ))}
                    {/* Total row */}
                    <tr className="bg-slate-700/30 font-bold">
                      <td className="px-4 py-2 text-slate-200">Total</td>
                      <td className="text-right px-3 py-2 text-emerald-400">{formatINR(totalCash)}</td>
                      <td className="text-right px-3 py-2 text-blue-400">{formatINR(totalUpi)}</td>
                      <td className="text-right px-3 py-2 text-purple-400">{formatINR(totalOnline)}</td>
                      <td className="text-right px-3 py-2 text-orange-400">{formatINR(totalCard)}</td>
                      <td className="text-right px-3 py-2 text-amber-400">{formatINR(totalCredit)}</td>
                      <td className="text-right px-4 py-2 text-white">{formatINR(grandTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Store Breakdown */}
          {!storeId && data.storeBreakdown.length > 1 && (
            <div className="bg-slate-800/50 rounded-2xl border border-slate-700/50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700/50">
                <h3 className="text-sm font-bold text-white">Store Breakdown</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-700/30">
                      <th className="text-left px-4 py-2 font-semibold sticky left-0 bg-slate-800/90 z-10">Store</th>
                      <th className="text-right px-3 py-2 font-semibold">Cash</th>
                      <th className="text-right px-3 py-2 font-semibold">UPI</th>
                      <th className="text-right px-3 py-2 font-semibold">Online</th>
                      <th className="text-right px-3 py-2 font-semibold">Card</th>
                      <th className="text-right px-3 py-2 font-semibold">Credit</th>
                      <th className="text-right px-4 py-2 font-semibold sticky right-0 bg-slate-800/90 z-10">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.storeBreakdown.map(store => (
                      <tr key={store.storeId} className="border-b border-slate-700/20 hover:bg-slate-700/20">
                        <td className="px-4 py-2 text-slate-200 font-medium sticky left-0 bg-slate-900/90 z-10">{store.storeName}</td>
                        <td className="text-right px-3 py-2 text-emerald-400">{formatINR(store.cash)}</td>
                        <td className="text-right px-3 py-2 text-blue-400">{formatINR(store.upi)}</td>
                        <td className="text-right px-3 py-2 text-purple-400">{formatINR(store.online)}</td>
                        <td className="text-right px-3 py-2 text-orange-400">{formatINR(store.card)}</td>
                        <td className="text-right px-3 py-2 text-amber-400">{formatINR(store.credit || 0)}</td>
                        <td className="text-right px-4 py-2 text-white font-bold sticky right-0 bg-slate-900/90 z-10">{formatINR(store.total)}</td>
                      </tr>
                    ))}
                    {/* Total row */}
                    <tr className="bg-slate-700/30 font-bold">
                      <td className="px-4 py-2 text-slate-200 sticky left-0 bg-slate-700/80 z-10">Total</td>
                      <td className="text-right px-3 py-2 text-emerald-400">{formatINR(totalCash)}</td>
                      <td className="text-right px-3 py-2 text-blue-400">{formatINR(totalUpi)}</td>
                      <td className="text-right px-3 py-2 text-purple-400">{formatINR(totalOnline)}</td>
                      <td className="text-right px-3 py-2 text-orange-400">{formatINR(totalCard)}</td>
                      <td className="text-right px-3 py-2 text-amber-400">{formatINR(totalCredit)}</td>
                      <td className="text-right px-4 py-2 text-white sticky right-0 bg-slate-700/80 z-10">{formatINR(grandTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
