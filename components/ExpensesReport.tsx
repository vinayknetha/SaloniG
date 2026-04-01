import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Receipt,
  Hash,
  Loader2,
  CalendarDays,
  Store as StoreIcon,
  ChevronDown,
  List,
  Layers,
  ChevronRight,
  Filter,
} from 'lucide-react';
import type { Store } from '../types';
import { useFiscalPeriod } from '../src/hooks/useFiscalPeriod';

interface ExpensesReportProps {
  businessId?: string;
  stores?: Store[];
  onBack?: () => void;
}

interface CategoryItem {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

interface StoreItem {
  storeId: string;
  storeName: string;
  amount: number;
  count: number;
}

interface DayItem {
  date: string;
  amount: number;
  count: number;
}

interface RecentItem {
  id: string;
  storeName: string;
  category: string;
  amount: number;
  description: string;
  date: string;
  recordedBy: string;
}

interface ReportData {
  totalExpenses: number;
  totalCount: number;
  categoryBreakdown: CategoryItem[];
  storeBreakdown: StoreItem[];
  dailyTrend: DayItem[];
  recentEntries: RecentItem[];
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
  if (!dateStr) return '';
  // Handle both "2026-03-21" and "2026-03-21T00:00:00.000Z" formats
  const clean = dateStr.split('T')[0];
  const d = new Date(clean + 'T00:00:00');
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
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

const categoryColors = [
  { bg: 'bg-rose-500/10', text: 'text-rose-400', bar: 'bg-rose-500', border: 'border-rose-500/30' },
  { bg: 'bg-orange-500/10', text: 'text-orange-400', bar: 'bg-orange-500', border: 'border-orange-500/30' },
  { bg: 'bg-amber-500/10', text: 'text-amber-400', bar: 'bg-amber-500', border: 'border-amber-500/30' },
  { bg: 'bg-yellow-500/10', text: 'text-yellow-400', bar: 'bg-yellow-500', border: 'border-yellow-500/30' },
  { bg: 'bg-teal-500/10', text: 'text-teal-400', bar: 'bg-teal-500', border: 'border-teal-500/30' },
  { bg: 'bg-cyan-500/10', text: 'text-cyan-400', bar: 'bg-cyan-500', border: 'border-cyan-500/30' },
  { bg: 'bg-blue-500/10', text: 'text-blue-400', bar: 'bg-blue-500', border: 'border-blue-500/30' },
  { bg: 'bg-violet-500/10', text: 'text-violet-400', bar: 'bg-violet-500', border: 'border-violet-500/30' },
];

const emptyData: ReportData = {
  totalExpenses: 0, totalCount: 0,
  categoryBreakdown: [], storeBreakdown: [],
  dailyTrend: [], recentEntries: [],
};

export const ExpensesReport: React.FC<ExpensesReportProps> = ({ businessId, stores, onBack }) => {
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
  const [viewMode, setViewMode] = useState<'list' | 'hierarchy'>('list');

  // Hierarchy state
  const [hierarchyData, setHierarchyData] = useState<any>(null);
  const [hierarchyLoading, setHierarchyLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<any>(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txnLoading, setTxnLoading] = useState(false);

  // Category filter
  const [categories, setCategories] = useState<{ id: string; name: string; icon: string }[]>([]);
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);

  const fetchReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId, startDate, endDate });
      if (storeId) params.set('storeId', storeId);
      if (filterCategoryId) params.set('categoryId', filterCategoryId);
      const res = await fetch(`/api/reports/expenses?${params}`);
      const json = await res.json();
      if (json.success) setData(json.data);
      else setData(emptyData);
    } catch {
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  }, [businessId, startDate, endDate, storeId, filterCategoryId]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  // Fetch categories for filter dropdown
  useEffect(() => {
    if (!businessId) return;
    fetch(`/api/expense-categories/list?businessId=${businessId}`).then(r => r.ok ? r.json() : []).then(setCategories).catch(() => {});
  }, [businessId]);

  // Fetch hierarchy data when in hierarchy view
  useEffect(() => {
    if (viewMode !== 'hierarchy' || !businessId) return;
    setHierarchyLoading(true);
    const params = new URLSearchParams({ businessId, startDate, endDate });
    if (storeId) params.set('storeId', storeId);
    if (filterCategoryId) params.set('categoryId', filterCategoryId);
    fetch(`/api/reports/expenses/hierarchy?${params}`).then(r => r.ok ? r.json() : null).then(d => {
      setHierarchyData(d);
      setSelectedCategory(null);
      setSelectedSubCategory(null);
      setTransactions([]);
    }).catch(() => {}).finally(() => setHierarchyLoading(false));
  }, [viewMode, businessId, startDate, endDate, storeId, filterCategoryId]);

  // Fetch transactions when sub-category selected
  const fetchTransactions = useCallback(async (catId?: string, subCatId?: string) => {
    if (!businessId) return;
    setTxnLoading(true);
    const params = new URLSearchParams({ businessId, startDate, endDate });
    if (storeId) params.set('storeId', storeId);
    if (catId) params.set('categoryId', catId);
    if (subCatId) params.set('subCategoryId', subCatId);
    try {
      const res = await fetch(`/api/reports/expenses/transactions?${params}`);
      if (res.ok) { const d = await res.json(); setTransactions(d.transactions || []); }
    } catch {}
    setTxnLoading(false);
  }, [businessId, startDate, endDate, storeId]);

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

  const multiDay = startDate !== endDate;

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
          <h1 className="text-xl sm:text-2xl font-black text-white">Expenses Report</h1>
          <p className="text-slate-400 text-xs sm:text-sm">Category breakdown &amp; expense tracking</p>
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
                ? 'bg-rose-600 text-white'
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
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${!storeId ? 'text-rose-400 font-semibold' : 'text-slate-200'}`}
                >
                  All Stores
                </button>
                {stores.map(s => (
                  <button
                    key={s.storeId || s.id}
                    onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${storeId === (s.storeId || s.id) ? 'text-rose-400 font-semibold' : 'text-slate-200'}`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Category Filter */}
        <div className="relative">
          <button
            onClick={() => setCatDropdownOpen(!catDropdownOpen)}
            className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
          >
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            {filterCategoryId ? categories.find(c => c.id === filterCategoryId)?.name || 'Category' : 'All Categories'}
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
          {catDropdownOpen && (
            <div className="absolute z-50 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl min-w-[180px]">
              <button onClick={() => { setFilterCategoryId(''); setCatDropdownOpen(false); }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 ${!filterCategoryId ? 'text-rose-400 font-semibold' : 'text-slate-200'}`}>
                All Categories
              </button>
              {categories.map(c => (
                <button key={c.id} onClick={() => { setFilterCategoryId(c.id); setCatDropdownOpen(false); }}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 ${filterCategoryId === c.id ? 'text-rose-400 font-semibold' : 'text-slate-200'}`}>
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* View Toggle */}
        <div className="flex bg-slate-800 rounded-lg border border-slate-700 ml-auto">
          <button onClick={() => setViewMode('list')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-l-lg flex items-center gap-1.5 ${viewMode === 'list' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <List className="w-3.5 h-3.5" /> List
          </button>
          <button onClick={() => setViewMode('hierarchy')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-r-lg flex items-center gap-1.5 ${viewMode === 'hierarchy' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <Layers className="w-3.5 h-3.5" /> Hierarchy
          </button>
        </div>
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
          <Loader2 className="w-8 h-8 text-rose-500 animate-spin" />
        </div>
      ) : viewMode === 'hierarchy' ? (
        /* Hierarchy / Miller Diagram View */
        hierarchyLoading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 text-rose-500 animate-spin" /></div>
        ) : !hierarchyData || hierarchyData.categories.length === 0 ? (
          <div className="text-center py-16">
            <Receipt className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">No expenses found for this period</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary */}
            <div className="flex gap-3">
              <div className="bg-rose-500/10 rounded-xl px-4 py-2 border border-rose-500/20">
                <span className="text-rose-400 font-bold">{formatINR(hierarchyData.totalAmount)}</span>
                <span className="text-slate-500 text-xs ml-2">{hierarchyData.totalCount} expenses</span>
              </div>
            </div>

            {/* Miller 3-Column Layout */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Column 1: Categories */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-800 bg-slate-800/50">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Categories</span>
                </div>
                <div className="max-h-[500px] overflow-y-auto">
                  {hierarchyData.categories.map((cat: any, i: number) => {
                    const c = categoryColors[i % categoryColors.length];
                    const isSelected = selectedCategory?.categoryId === cat.categoryId;
                    return (
                      <button key={cat.categoryId || i} onClick={() => {
                        setSelectedCategory(cat);
                        setSelectedSubCategory(null);
                        setTransactions([]);
                        fetchTransactions(cat.categoryId);
                      }}
                        className={`w-full text-left px-3 py-3 border-b border-slate-800/50 transition-colors ${isSelected ? 'bg-indigo-500/10 border-l-2 border-l-indigo-500' : 'hover:bg-slate-800/50'}`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold text-white">{cat.category}</span>
                          <ChevronRight className={`w-3.5 h-3.5 ${isSelected ? 'text-indigo-400' : 'text-slate-600'}`} />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-700/50 overflow-hidden">
                            <div className={`h-full rounded-full ${c.bar}`} style={{ width: `${cat.percentage}%` }} />
                          </div>
                          <span className={`text-[10px] font-bold ${c.text}`}>{cat.percentage}%</span>
                        </div>
                        <div className="flex justify-between mt-1">
                          <span className="text-xs text-slate-500">{cat.count} txns</span>
                          <span className="text-xs font-bold text-white">{formatINR(cat.amount)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Column 2: Sub-Categories */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-800 bg-slate-800/50">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                    {selectedCategory ? selectedCategory.category : 'Sub-Categories'}
                  </span>
                </div>
                <div className="max-h-[500px] overflow-y-auto">
                  {!selectedCategory ? (
                    <div className="text-center py-12 text-slate-600 text-sm">← Select a category</div>
                  ) : !selectedCategory.subCategories || selectedCategory.subCategories.length === 0 ? (
                    <div className="text-center py-12 text-slate-600 text-sm">No sub-categories</div>
                  ) : (
                    selectedCategory.subCategories.map((sub: any) => {
                      const isSelected = selectedSubCategory?.subCategoryId === sub.subCategoryId;
                      return (
                        <button key={sub.subCategoryId} onClick={() => {
                          setSelectedSubCategory(sub);
                          fetchTransactions(selectedCategory.categoryId, sub.subCategoryId);
                        }}
                          className={`w-full text-left px-3 py-3 border-b border-slate-800/50 transition-colors ${isSelected ? 'bg-indigo-500/10 border-l-2 border-l-indigo-500' : 'hover:bg-slate-800/50'}`}>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-white">{sub.name}</span>
                            <ChevronRight className={`w-3.5 h-3.5 ${isSelected ? 'text-indigo-400' : 'text-slate-600'}`} />
                          </div>
                          <div className="flex justify-between mt-1">
                            <span className="text-xs text-slate-500">{sub.count} txns</span>
                            <span className="text-xs font-bold text-slate-300">{formatINR(sub.amount)}</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Column 3: Transactions */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-800 bg-slate-800/50">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                    {selectedSubCategory ? selectedSubCategory.name : selectedCategory ? 'All ' + selectedCategory.category : 'Transactions'}
                  </span>
                </div>
                <div className="max-h-[500px] overflow-y-auto">
                  {txnLoading ? (
                    <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 text-slate-500 animate-spin" /></div>
                  ) : !selectedCategory ? (
                    <div className="text-center py-12 text-slate-600 text-sm">← Select a category</div>
                  ) : transactions.length === 0 ? (
                    <div className="text-center py-12 text-slate-600 text-sm">No transactions</div>
                  ) : (
                    transactions.map((txn: any) => (
                      <div key={txn.id} className="px-3 py-3 border-b border-slate-800/50">
                        <div className="flex items-start justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500">
                                {displayShortDate(txn.date)}
                                {txn.createdAt && ` ${new Date(txn.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}`}
                              </span>
                              {txn.subCategory && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-500">{txn.subCategory}</span>}
                            </div>
                            {txn.description && <p className="text-sm text-slate-300 mt-0.5 truncate">{txn.description}</p>}
                            <p className="text-[10px] text-slate-600 mt-0.5">{txn.storeName}{txn.recordedBy ? ` · ${txn.recordedBy}` : ''}</p>
                          </div>
                          <span className="text-sm font-bold text-rose-400 ml-2">{formatINR(txn.amount)}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      ) : data.totalCount === 0 ? (
        /* Empty State */
        <div className="text-center py-16">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4">
            <Receipt className="w-8 h-8 text-slate-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-300 mb-1">No expenses recorded</h3>
          <p className="text-sm text-slate-500">No expense data found for the selected period</p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div className="bg-gradient-to-br from-rose-600/20 to-rose-900/30 rounded-2xl p-3 sm:p-4 border border-rose-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-rose-500/20">
                  <Receipt className="w-4 h-4 text-rose-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-rose-300/70">Total Expenses</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalExpenses)}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-slate-600/20 to-slate-900/30 rounded-2xl p-3 sm:p-4 border border-slate-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-slate-500/20">
                  <Hash className="w-4 h-4 text-slate-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-300/70">Transactions</p>
                  <p className="text-lg sm:text-xl font-black text-white">{data.totalCount}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          {data.categoryBreakdown.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">By Category</h2>
              <div className="space-y-2">
                {data.categoryBreakdown.map((cat, i) => {
                  const c = categoryColors[i % categoryColors.length];
                  return (
                    <div key={cat.category} className={`${c.bg} rounded-xl p-3 border ${c.border}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-semibold text-white">{cat.category}</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs ${c.text}`}>{cat.count} txn{cat.count !== 1 ? 's' : ''}</span>
                          <span className="text-sm font-bold text-white">{formatINR(cat.amount)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-700/50 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${c.bar} transition-all duration-500`}
                            style={{ width: `${cat.percentage}%` }}
                          />
                        </div>
                        <span className={`text-xs font-semibold ${c.text} w-10 text-right`}>{cat.percentage}%</span>
                      </div>
                    </div>
                  );
                })}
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
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Amount</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.storeBreakdown.map(s => (
                      <tr key={s.storeId} className="border-b border-slate-700/50 last:border-0">
                        <td className="px-3 py-2 text-slate-200">{s.storeName}</td>
                        <td className="px-3 py-2 text-right text-white font-semibold">{formatINR(s.amount)}</td>
                        <td className="px-3 py-2 text-right text-slate-400">{s.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Daily Trend */}
          {multiDay && data.dailyTrend.length > 1 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Daily Trend</h2>
              <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-left px-3 py-2 text-xs text-slate-400 font-semibold">Date</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Amount</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400 font-semibold">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.dailyTrend.map(d => (
                      <tr key={d.date} className="border-b border-slate-700/50 last:border-0">
                        <td className="px-3 py-2 text-slate-200">{displayShortDate(d.date)}</td>
                        <td className="px-3 py-2 text-right text-white font-semibold">{formatINR(d.amount)}</td>
                        <td className="px-3 py-2 text-right text-slate-400">{d.count}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-slate-600 bg-slate-700/30">
                      <td className="px-3 py-2 text-slate-200 font-bold">Total</td>
                      <td className="px-3 py-2 text-right text-white font-bold">{formatINR(data.totalExpenses)}</td>
                      <td className="px-3 py-2 text-right text-slate-300 font-bold">{data.totalCount}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Recent Transactions */}
          {data.recentEntries.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Recent Transactions</h2>
              <div className="space-y-1.5">
                {data.recentEntries.map(entry => (
                  <div key={entry.id} className="bg-slate-800/50 rounded-xl p-3 border border-slate-700/50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-white">{entry.category}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400">{displayShortDate(entry.date)}</span>
                        </div>
                        {entry.description && (
                          <p className="text-xs text-slate-400 mt-0.5 truncate">{entry.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                          <span>{entry.storeName}</span>
                          <span>&middot;</span>
                          <span>{entry.recordedBy}</span>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-rose-400 whitespace-nowrap">{formatINR(entry.amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
