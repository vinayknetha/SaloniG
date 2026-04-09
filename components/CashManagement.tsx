import React, { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActiveSession, Employee, Store, PaymentMethod, CashRequest, CashOp, ExpenseCategory } from '../types';
import { formatCurrency } from '../constants';
import { isSameDay } from '../utils/date';
import { Banknote, Calendar, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Wallet, Building2, User, ArrowRight, HandCoins, ArrowDownCircle, ArrowUpCircle, Plus, Check, X, AlertCircle, Lock, Eye, Clock, Loader2, CreditCard, Smartphone, Search, ChevronDown, ChevronUp, BookOpen, Minus, Grid2X2, Columns3, ArrowLeft, Edit2, Trash2 } from 'lucide-react';
import { useToast } from '../src/contexts';
import { useRoleBasedFiltering } from '../src/hooks/useRoleBasedFiltering';
import { useTimezone } from '../src/hooks';
import { ReceiptModal } from './ReceiptModal';

interface CashManagementProps {
  currentUser: Employee;
  stores: Store[];
  staff: Employee[];
  requests: CashRequest[];
  ops: CashOp[];
  onRequestAdvance: (req: CashRequest) => void;
  onProcessRequest: (reqId: string, status: 'APPROVED' | 'REJECTED') => void;
  onAddOp: (op: CashOp) => void;
  onEditOp?: (op: CashOp) => void;
  initialTab?: 'overview' | 'advances' | 'expenses' | 'galla';
}

interface GallaDashboardData {
  date: string;
  storeId: string;
  storeName: string;
  status: 'opened' | 'closed' | 'not_opened';
  openedAt: string | null;
  openedBy: string | null;
  closedAt: string | null;
  closedBy: string | null;
  openingCash: number;
  serviceCash: number;
  productCash: number;
  cashIn: number;
  cashInItems: { category: string; amount: number; description: string }[];
  expenses: number;
  expenseItems: { category: string; amount: number; description: string }[];
  advances: number;
  advanceItems: { staffName: string; amount: number; reason: string }[];
  deposits: number;
  depositItems: { category: string; amount: number; description: string }[];
  expectedClosing: number;
  actualClosing: number | null;
  variance: number | null;
}

interface GallaHistoryRow {
  operationDate: string;
  openingCash: number | null;
  closingCash: number | null;
  cashVariance: number | null;
  status: string;
}

export const CashManagement: React.FC<CashManagementProps> = ({
  currentUser, stores, staff, requests, ops,
  onRequestAdvance, onProcessRequest, onAddOp, onEditOp, initialTab
}) => {
  const { t } = useTranslation(['cash', 'common']);
  const toast = useToast();
  const { tz } = useTimezone();
  const [activeTab, setActiveTab] = useState<'overview' | 'advances' | 'expenses' | 'galla'>(initialTab || 'overview');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(() => {
    // Managers: always default to their assigned store
    // Owners: default to store only if initialTab is set (otherwise show aggregate)
    const role = currentUser.role?.toLowerCase() || '';
    const roles = (currentUser.roles || []).map((r: string) => r.toLowerCase());
    const isOwnerRole = role === 'owner' || roles.includes('owner');
    if (!isOwnerRole && currentUser.storeId) return currentUser.storeId;
    return initialTab ? (currentUser.storeId || null) : null;
  });
  const [history, setHistory] = useState<ActiveSession[]>([]);
  const [openingBalance, setOpeningBalance] = useState<number>(0);
  const [storeOpeningBalances, setStoreOpeningBalances] = useState<Record<string, number>>({});
  const [storeExpectedBalances, setStoreExpectedBalances] = useState<Record<string, number>>({});

  // Modal States
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  const [isOwnerCashInOpen, setIsOwnerCashInOpen] = useState(false);
  const [cashInForm, setCashInForm] = useState({ amount: '', receivedBy: '', notes: '' });
  const [receiptModal, setReceiptModal] = useState<{ open: boolean; session: ActiveSession | null; receipt: any | null; loading: boolean }>({ open: false, session: null, receipt: null, loading: false });
  const [filterPayment, setFilterPayment] = useState<string>('all');
  const [filterBarber, setFilterBarber] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<'time' | 'amount'>('time');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'flat' | 'hourly'>('flat');
  const [collapsedHours, setCollapsedHours] = useState<Set<string>>(new Set());

  // Advance tab view state
  const [advanceSubTab, setAdvanceSubTab] = useState<'advances' | 'salary'>('advances');
  const [advanceViewMode, setAdvanceViewMode] = useState<'grid' | 'hierarchy'>('grid');
  const [advanceSearchQuery, setAdvanceSearchQuery] = useState('');
  const [advanceStatusFilter, setAdvanceStatusFilter] = useState<'all' | 'PENDING' | 'APPROVED' | 'REJECTED'>('all');
  const [advMillerSelectedStoreId, setAdvMillerSelectedStoreId] = useState<string | null>(null);
  const [advMillerSelectedStaff, setAdvMillerSelectedStaff] = useState<string | null>(null);
  const [advMillerMobileColumn, setAdvMillerMobileColumn] = useState<'stores' | 'staff' | 'detail'>('stores');

  // Salary tally state
  const [salaryMonth, setSalaryMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [salaryData, setSalaryData] = useState<any[]>([]);
  const [salaryLoading, setSalaryLoading] = useState(false);
  const [salaryStoreId, setSalaryStoreId] = useState<string | null>(null);
  const [salaryViewMode, setSalaryViewMode] = useState<'list' | 'miller'>('list');
  const [salarySearch, setSalarySearch] = useState('');
  const [salaryExpandedCards, setSalaryExpandedCards] = useState<Set<string>>(new Set());
  const [salaryMillerStoreId, setSalaryMillerStoreId] = useState<string | null>(null);
  const [showSalarySettings, setShowSalarySettings] = useState(false);
  const [salarySettingsData, setSalarySettingsData] = useState({ allowedLeavesPerMonth: 1, leaveCalculationBasis: 30, salaryPayDay: 8, fiscalPeriodType: 'monthly_calendar', fiscalPeriodStartDay: 1 });
  const [salarySettingsForm, setSalarySettingsForm] = useState({ allowedLeaves: '1', basis: '30', payDay: '8', fiscalType: 'monthly_calendar', fiscalStartDay: '1' });

  // Expense tab view state
  const [expenseViewMode, setExpenseViewMode] = useState<'grid' | 'hierarchy'>('grid');
  const [expenseSearchQuery, setExpenseSearchQuery] = useState('');
  const [expenseTypeFilter, setExpenseTypeFilter] = useState<'all' | 'IN' | 'OUT'>('all');
  const [expMillerSelectedStoreId, setExpMillerSelectedStoreId] = useState<string | null>(null);
  const [expMillerSelectedCategory, setExpMillerSelectedCategory] = useState<string | null>(null);
  const [expMillerMobileColumn, setExpMillerMobileColumn] = useState<'stores' | 'categories' | 'detail'>('stores');

  // Galla tab state
  const [gallaData, setGallaData] = useState<GallaDashboardData | null>(null);
  const [gallaLoading, setGallaLoading] = useState(false);
  const [gallaHistory, setGallaHistory] = useState<GallaHistoryRow[]>([]);
  const [gallaHistoryLoading, setGallaHistoryLoading] = useState(false);
  const [expandedGallaRow, setExpandedGallaRow] = useState<string | null>(null);
  const [gallaRefreshKey, setGallaRefreshKey] = useState(0);

  // Opening cash edit state
  const [editingOpeningCash, setEditingOpeningCash] = useState(false);
  const [openingCashInput, setOpeningCashInput] = useState('');
  const [savingOpeningCash, setSavingOpeningCash] = useState(false);

  // Forms
  // Handle receipt view - fetch from DB API (read-only, never creates)
  const handleViewReceipt = async (session: ActiveSession) => {
    setReceiptModal({ open: false, session: null, receipt: null, loading: true });
    try {
      const response = await fetch(`/api/receipts/appointment/${session.id}`);
      if (response.ok) {
        const result = await response.json();
        const receipts = Array.isArray(result) ? result : (result.data || []);
        if (receipts.length > 0) {
          setReceiptModal({ open: true, session, receipt: receipts[0], loading: false });
          return;
        }
      }
      // No receipt found — inform user
      toast.error('No receipt found', 'Receipt has not been generated for this session yet.');
      setReceiptModal({ open: false, session: null, receipt: null, loading: false });
    } catch (error) {
      console.error('Error fetching receipt:', error);
      toast.error('Error', 'Failed to load receipt.');
      setReceiptModal({ open: false, session: null, receipt: null, loading: false });
    }
  };

  const [requestForm, setRequestForm] = useState({ amount: '', reason: '', storeId: '' });
  const [salaryInfo, setSalaryInfo] = useState<{ gross: number; advances: number; netPayout: number; month: string } | null>(null);
  const [salaryInfoLoading, setSalaryInfoLoading] = useState(false);
  const [opForm, setOpForm] = useState({ type: 'OUT' as 'IN' | 'OUT', category: '', amount: '', description: '', categoryId: '', subCategoryId: '', isProductPurchase: false, productId: '', vendorId: '', quantity: '' });
  const [productsList, setProductsList] = useState<{ productId: string; name: string; brand: string; sku: string; costPrice: number; vendorId: string; vendorName: string }[]>([]);
  const [vendorsList, setVendorsList] = useState<{ vendorId: string; name: string; contactName: string }[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [showVendorDropdown, setShowVendorDropdown] = useState(false);
  const [salaryStaffList, setSalaryStaffList] = useState<{ staffId: string; name: string; payType: string; baseSalary: number; commissionTotal: number; advanceBalance: number; totalPayout: number; netPayout: number }[]>([]);
  const [disbursedAmounts, setDisbursedAmounts] = useState<Record<string, number>>({});
  const [disbursementRecords, setDisbursementRecords] = useState<any[]>([]);
  const [disbursingStaff, setDisbursingStaff] = useState<string | null>(null);
  const [partialInputStaff, setPartialInputStaff] = useState<string | null>(null);
  const [partialAmount, setPartialAmount] = useState<string>('');
  // Owner can override deductible leaves per staff (key: staffId, value: overridden deductible days)
  const [leaveOverrides, setLeaveOverrides] = useState<Record<string, number>>({});
  const [editingLeave, setEditingLeave] = useState<string | null>(null);
  const [showSalaryDropdown, setShowSalaryDropdown] = useState(false);
  const [selectedSalaryStaff, setSelectedSalaryStaff] = useState('');

  // Edit expense modal state
  const [editingOp, setEditingOp] = useState<CashOp | null>(null);
  const [deletingOpId, setDeletingOpId] = useState<string | null>(null);

  // Check if selected date is the most recent editable business day
  const isEditableDate = useMemo(() => {
    // Find the most recent operation_date for comparison
    const todayStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth()+1).padStart(2,'0')}-${String(selectedDate.getDate()).padStart(2,'0')}`;
    const now = new Date();
    const nowStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    // Allow editing today or yesterday (most recent business day heuristic)
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth()+1).padStart(2,'0')}-${String(yesterday.getDate()).padStart(2,'0')}`;
    return todayStr === nowStr || todayStr === yesterdayStr;
  }, [selectedDate]);
  const [editForm, setEditForm] = useState({ categoryId: '', subCategoryId: '', description: '' });
  const [editSaving, setEditSaving] = useState(false);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);

  // Cash advance high-value threshold (configurable via System Settings > Cash)
  const [highValueAdvanceThreshold, setHighValueAdvanceThreshold] = useState(5000);

  // Fetch cash settings (high-value threshold)
  useEffect(() => {
    const fetchCashSettings = async () => {
      try {
        const params = new URLSearchParams();
        if (currentUser.businessId) params.set('businessId', currentUser.businessId);
        const response = await fetch(`/api/settings/system/cash?${params}`);
        if (response.ok) {
          const result = await response.json();
          const data = result.data || result;
          if (data.highValueAdvanceThreshold) {
            setHighValueAdvanceThreshold(parseFloat(data.highValueAdvanceThreshold) || 5000);
          }
        }
      } catch (error) {
        console.error('Error fetching cash settings:', error);
      }
    };
    fetchCashSettings();
  }, [currentUser.businessId]);

  // Fetch products and vendors for product purchase mode
  useEffect(() => {
    if (!isOpModalOpen || !currentUser.businessId) return;
    const fetchProductsAndVendors = async () => {
      try {
        const [prodRes, vendRes] = await Promise.all([
          fetch(`/api/products?businessId=${currentUser.businessId}`),
          fetch(`/api/vendors?businessId=${currentUser.businessId}`)
        ]);
        if (prodRes.ok) {
          const prodData = await prodRes.json();
          const prods = (prodData.products || prodData || []).map((p: any) => ({
            productId: p.productId || p.product_id || p.id,
            name: p.name,
            brand: p.brand || '',
            sku: p.sku || '',
            costPrice: parseFloat(p.costPrice || p.cost_price || 0),
            vendorId: p.vendorId || p.vendor_id || '',
            vendorName: p.vendorName || p.vendor_name || '',
          }));
          setProductsList(prods);
        }
        if (vendRes.ok) {
          const vendData = await vendRes.json();
          const vends = (vendData.vendors || vendData || []).map((v: any) => ({
            vendorId: v.vendorId || v.vendor_id || v.id,
            name: v.name,
            contactName: v.contactName || v.contact_name || '',
          }));
          setVendorsList(vends);
        }
      } catch (err) {
        console.error('Error fetching products/vendors:', err);
      }
    };
    fetchProductsAndVendors();
  }, [isOpModalOpen, currentUser.businessId]);

  // Fetch expense categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const params = new URLSearchParams();
        if (currentUser.businessId) params.set('businessId', currentUser.businessId);
        const response = await fetch(`/api/expense-categories?${params}`);
        if (response.ok) {
          setExpenseCategories(await response.json());
        }
      } catch (error) {
        console.error('Error fetching expense categories:', error);
      }
    };
    fetchCategories();
  }, [currentUser.businessId]);

  // Fetch salary tally data
  useEffect(() => {
    if (advanceSubTab !== 'salary') return;
    const isOwner = (currentUser.role?.toLowerCase() === 'owner') || (currentUser.roles || []).map((r: string) => r.toLowerCase()).includes('owner');
    const storeId = salaryStoreId || (isOwner ? null : currentUser.storeId);
    if (!storeId) {
      // Owner with no store selected: fetch all stores
      const fetchAll = async () => {
        setSalaryLoading(true);
        try {
          const allData: any[] = [];
          await Promise.all(stores.filter(s => s.isActive).map(async (store) => {
            const sid = store.storeId || store.id;
            const res = await fetch(`/api/stores/${sid}/staff-salary-summary?businessId=${currentUser.businessId}&month=${salaryMonth}`);
            if (res.ok) {
              const result = await res.json();
              (result.data || []).forEach((d: any) => allData.push({ ...d, storeName: store.name, storeId: sid }));
            }
          }));
          setSalaryData(allData);
        } catch { setSalaryData([]); }
        setSalaryLoading(false);
      };
      fetchAll();
      return;
    }
    const fetchSalary = async () => {
      setSalaryLoading(true);
      try {
        const res = await fetch(`/api/stores/${storeId}/staff-salary-summary?businessId=${currentUser.businessId}&month=${salaryMonth}`);
        if (res.ok) {
          const result = await res.json();
          const storeName = stores.find(s => (s.storeId || s.id) === storeId)?.name || '';
          setSalaryData((result.data || []).map((d: any) => ({ ...d, storeName, storeId })));
        } else { setSalaryData([]); }
      } catch { setSalaryData([]); }
      setSalaryLoading(false);
    };
    fetchSalary();
  }, [advanceSubTab, salaryMonth, salaryStoreId, currentUser.businessId, currentUser.storeId, stores]);

  // Fetch disbursement status for current salary month
  useEffect(() => {
    if (!currentUser.businessId || !salaryMonth) return;
    const [yr, mo] = salaryMonth.split('-').map(Number);
    const periodStart = `${yr}-${String(mo).padStart(2, '0')}-01`;
    const periodEnd = `${yr}-${String(mo).padStart(2, '0')}-${String(new Date(yr, mo, 0).getDate()).padStart(2, '0')}`;
    fetch(`/api/salary-disbursements?businessId=${currentUser.businessId}&periodStart=${periodStart}&periodEnd=${periodEnd}`)
      .then(r => r.json())
      .then(j => {
        const disbs = j.data?.disbursements || [];
        const totals: Record<string, number> = j.data?.staffTotals || {};
        // Fallback: sum from disbursements if staffTotals not present
        if (!j.data?.staffTotals && disbs.length > 0) {
          for (const d of disbs) totals[d.staffId] = (totals[d.staffId] || 0) + (d.netPayout || 0);
        }
        setDisbursedAmounts(totals);
        setDisbursementRecords(disbs);
      })
      .catch(() => { setDisbursedAmounts({}); setDisbursementRecords([]); });
  }, [currentUser.businessId, salaryMonth]);

  // Fetch saved leave overrides for the salary month
  useEffect(() => {
    if (!currentUser.businessId || !salaryMonth) return;
    fetch(`/api/salary-leave-overrides?businessId=${currentUser.businessId}&periodMonth=${salaryMonth}`)
      .then(r => r.json())
      .then(j => {
        const saved = j.data?.overrides || {};
        setLeaveOverrides(saved);
      })
      .catch(() => setLeaveOverrides({}));
  }, [currentUser.businessId, salaryMonth]);

  // Fetch salary settings
  useEffect(() => {
    if (!currentUser.businessId) return;
    fetch(`/api/salary-settings?businessId=${currentUser.businessId}`)
      .then(r => r.json()).then(j => {
        const d = j.data || j;
        setSalarySettingsData(d);
        setSalarySettingsForm({ allowedLeaves: String(d.allowedLeavesPerMonth ?? 1), basis: String(d.leaveCalculationBasis ?? 30), payDay: String(d.salaryPayDay ?? 8), fiscalType: d.fiscalPeriodType || 'monthly_calendar', fiscalStartDay: String(d.fiscalPeriodStartDay ?? 1) });
      }).catch(() => {});
  }, [currentUser.businessId]);

  // Fetch sessions from database
  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
        const params = new URLSearchParams({ limit: '500', date: dateStr });
        if (currentUser.businessId) params.set('businessId', currentUser.businessId);
        const response = await fetch(`/api/service-history?${params}`);
        if (!response.ok) {
          throw new Error('Failed to load session data');
        }
        const result = await response.json();
        setHistory(Array.isArray(result) ? result : (result.data || []));
      } catch (error) {
        console.error('Error fetching sessions:', error);
        setHistory([]);
        toast.error(t('errors.unableToLoad'), t('errors.refreshPage'));
      }
    };
    fetchSessions();
  }, [selectedDate, currentUser.businessId]);

  // --- Date Logic ---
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

  // --- View Context with Role-Based Permissions ---
  const {
    isOwner,
    isManager,
    isAccountant,
    canViewOpeningCash,
    canApproveAdvances,
    canConfirmClosing,
    canViewAllStores
  } = useRoleBasedFiltering({ currentUser, data: [] });

  const effectiveStoreId = (isOwner || canViewAllStores) ? selectedStoreId : (currentUser.storeId || 'st1');
  const showAggregate = (isOwner || canViewAllStores) && !selectedStoreId;

  // Detect Salaries category and fetch staff salary data
  const isSalaryCategory = (() => {
    if (opForm.categoryId === 'a0000000-0000-0000-0000-000000000004') return true;
    const cat = expenseCategories.find(c => c.id === opForm.categoryId);
    return cat?.name?.toLowerCase() === 'salaries';
  })();

  useEffect(() => {
    if (!isSalaryCategory || !effectiveStoreId || !currentUser.businessId) {
      setSalaryStaffList([]);
      return;
    }
    const fetchSalaryStaff = async () => {
      try {
        const now = new Date();
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const res = await fetch(`/api/stores/${effectiveStoreId}/staff-salary-summary?businessId=${currentUser.businessId}&month=${month}`);
        if (res.ok) {
          const json = await res.json();
          setSalaryStaffList((json.data || json || []).map((s: any) => ({
            staffId: s.staffId, name: s.name, payType: s.payType,
            baseSalary: s.baseSalary || 0, commissionTotal: s.commissionTotal || 0,
            advanceBalance: s.advanceBalance || 0, totalPayout: s.totalPayout || 0,
            netPayout: s.netPayout || 0,
          })));
        }
      } catch (err) {
        console.error('Error fetching salary staff:', err);
      }
    };
    fetchSalaryStaff();
  }, [isSalaryCategory, effectiveStoreId, currentUser.businessId]);

  // Fetch opening balance for selected store
  useEffect(() => {
    const fetchOpeningBalance = async () => {
      if (!effectiveStoreId || showAggregate) {
        setOpeningBalance(0);
        return;
      }
      
      try {
        const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
        const response = await fetch(`/api/store-operations/expected-balance/${effectiveStoreId}?date=${dateStr}`);
        if (response.ok) {
          const data = await response.json();
          setOpeningBalance(data.openingCash || 0);
        } else {
          setOpeningBalance(0);
        }
      } catch (error) {
        console.error('Error fetching opening balance:', error);
        setOpeningBalance(0);
      }
    };
    fetchOpeningBalance();
  }, [effectiveStoreId, selectedDate, showAggregate]);

  // Fetch per-store opening balances for aggregate view
  useEffect(() => {
    if (!showAggregate) { setStoreOpeningBalances({}); setStoreExpectedBalances({}); return; }
    const fetchAll = async () => {
      const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
      const balances: Record<string, number> = {};
      const expected: Record<string, number> = {};
      await Promise.all(stores.filter(s => s.isActive).map(async (store) => {
        const sid = store.storeId || store.id;
        try {
          const res = await fetch(`/api/store-operations/expected-balance/${sid}?date=${dateStr}`);
          if (res.ok) { const d = await res.json(); balances[sid] = d.openingCash || 0; expected[sid] = d.expectedBalance || 0; }
        } catch { /* ignore */ }
      }));
      setStoreOpeningBalances(balances);
      setStoreExpectedBalances(expected);
    };
    fetchAll();
  }, [showAggregate, stores, selectedDate]);

  // Handle opening cash update
  const handleUpdateOpeningCash = async () => {
    const val = parseFloat(openingCashInput);
    if (isNaN(val) || val < 0) {
      toast.error('Invalid amount', 'Enter a valid non-negative amount');
      return;
    }
    if (!selectedStoreId) return;
    setSavingOpeningCash(true);
    try {
      const res = await fetch('/api/store-operations/update-opening-cash', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: selectedStoreId, openingCash: val }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update');
      toast.success('Updated', `Opening cash updated to ${formatCurrency(val)}`);
      setEditingOpeningCash(false);
      setGallaRefreshKey(k => k + 1);
    } catch (err: any) {
      toast.error('Update failed', err.message || 'Failed to update opening cash');
    } finally {
      setSavingOpeningCash(false);
    }
  };

  // Galla tab data fetching
  useEffect(() => {
    if (activeTab !== 'galla' || !selectedStoreId) return;
    const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
    setGallaLoading(true);
    const params = new URLSearchParams({ storeId: selectedStoreId, date: dateStr });
    if (currentUser.businessId) params.set('businessId', currentUser.businessId);
    fetch(`/api/galla/dashboard?${params}`)
      .then(res => res.ok ? res.json() : null)
      .then(json => setGallaData(json))
      .catch(() => setGallaData(null))
      .finally(() => setGallaLoading(false));
  }, [activeTab, selectedStoreId, selectedDate, currentUser.businessId, gallaRefreshKey]);

  useEffect(() => {
    if (activeTab !== 'galla' || !selectedStoreId) return;
    setGallaHistoryLoading(true);
    const today = new Date();
    const end = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const start7 = new Date(today);
    start7.setDate(start7.getDate() - 6);
    const start = `${start7.getFullYear()}-${String(start7.getMonth() + 1).padStart(2, '0')}-${String(start7.getDate()).padStart(2, '0')}`;
    const params = new URLSearchParams({ storeId: selectedStoreId, startDate: start, endDate: end });
    if (currentUser.businessId) params.set('businessId', currentUser.businessId);
    fetch(`/api/store-operations/history?${params}`)
      .then(res => res.ok ? res.json() : { data: [] })
      .then(json => setGallaHistory(json.data || []))
      .catch(() => setGallaHistory([]))
      .finally(() => setGallaHistoryLoading(false));
  }, [activeTab, selectedStoreId, currentUser.businessId]);

  // Check if there are other approvers (managers/owners) in the system besides current user
  const otherApprovers = useMemo(() => {
    return staff.filter(s =>
      s.id !== currentUser.id &&
      s.staffId !== currentUser.staffId &&
      (s.role === 'Owner' || s.role === 'Manager' ||
       s.roles?.includes('Owner') || s.roles?.includes('Manager') ||
       s.canApproveAdvances)
    );
  }, [staff, currentUser.id, currentUser.staffId]);

  const isOnlyApprover = otherApprovers.length === 0;

  // --- Filtering Data ---

  // 1. Sessions
  const dailyHistory = useMemo(() => {
    if (!Array.isArray(history)) return [];
    return history.filter(h => h.endTime && isSameDay(new Date(h.endTime), selectedDate));
  }, [history, selectedDate]);

  const viewSessions = useMemo(() => {
    if (showAggregate) return dailyHistory;
    let filtered = dailyHistory.filter(h => h.storeId === effectiveStoreId);
    if (!isOwner && !isManager) {
      filtered = filtered.filter(h => h.employeeId === currentUser.id);
    }
    return filtered;
  }, [dailyHistory, showAggregate, effectiveStoreId, isOwner, isManager, currentUser.id]);

  // 2. Cash Requests (Advances) — filtered by selected date
  const viewRequests = useMemo(() => {
    // PENDING requests show on any date; APPROVED/REJECTED use hybrid date matching
    // Hybrid: use server businessDate (from store session JOIN) if available, fallback to requestDate
    let filtered = requests.filter((r: any) => {
      if (r.status === 'PENDING') return true;
      if (r.businessDate) {
        return isSameDay(new Date(r.businessDate), selectedDate);
      }
      // Fallback: use requestDate directly (browser local timezone handles IST)
      return isSameDay(new Date(r.requestDate), selectedDate);
    });
    if (showAggregate) return filtered.sort((a,b) => b.requestDate - a.requestDate);

    // Include advances from the selected store OR from staff whose current store matches
    const storeStaffIds = new Set(staff.filter(s => s.storeId === effectiveStoreId).map(s => s.staffId || s.id));
    filtered = filtered.filter(r => r.storeId === effectiveStoreId || storeStaffIds.has(r.requesterId));

    // Barber sees only their own
    if (!isOwner && !isManager) {
      filtered = filtered.filter(r => r.requesterId === currentUser.id);
    }
    return filtered.sort((a,b) => b.requestDate - a.requestDate);
  }, [requests, selectedDate, showAggregate, effectiveStoreId, isOwner, isManager, currentUser.id, staff]);

  // 3. Cash Operations (Expenses/In)
  const viewOps = useMemo(() => {
    let filtered = ops.filter(o => isSameDay(new Date(o.date), selectedDate));
    if (showAggregate) return filtered;
    filtered = filtered.filter(o => o.storeId === effectiveStoreId);
    // Barber sees only their own expenses (match by staff_id or name as fallback)
    if (!isOwner && !isManager && !isAccountant) {
      filtered = filtered.filter(o =>
        o.recordedBy === currentUser.staffId ||
        o.recordedBy === currentUser.id ||
        o.performedBy === currentUser.name
      );
    }
    return filtered;
  }, [ops, selectedDate, showAggregate, effectiveStoreId, isOwner, isManager, isAccountant, currentUser.name, currentUser.staffId, currentUser.id]);

  // 2b. Filtered & grouped advances for new advance tab views
  const filteredAdvances = useMemo(() => {
    let filtered = viewRequests;
    if (advanceStatusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === advanceStatusFilter);
    }
    if (advanceSearchQuery.trim()) {
      const q = advanceSearchQuery.toLowerCase();
      filtered = filtered.filter(r =>
        r.requesterName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [viewRequests, advanceStatusFilter, advanceSearchQuery]);

  const advancesByStore = useMemo(() => {
    const storeMap = new Map<string, CashRequest[]>();
    filteredAdvances.forEach(req => {
      const sId = req.storeId || 'unassigned';
      if (!storeMap.has(sId)) storeMap.set(sId, []);
      storeMap.get(sId)!.push(req);
    });
    const groups: { storeId: string; storeName: string; requests: CashRequest[] }[] = [];
    storeMap.forEach((reqs, sId) => {
      groups.push({
        storeId: sId,
        storeName: sId === 'unassigned' ? 'Unassigned' : (stores.find(s => s.id === sId || s.storeId === sId)?.name || 'Unknown Store'),
        requests: reqs.sort((a, b) => b.requestDate - a.requestDate),
      });
    });
    groups.sort((a, b) => a.storeName.localeCompare(b.storeName));
    return groups;
  }, [filteredAdvances, stores]);

  const advMillerStoreRequests = useMemo(() => {
    const group = advancesByStore.find(g => g.storeId === advMillerSelectedStoreId);
    return group?.requests || [];
  }, [advMillerSelectedStoreId, advancesByStore]);

  const advMillerStaffList = useMemo(() => {
    const staffMap = new Map<string, { id: string; name: string; role: string; pendingCount: number; totalAmount: number }>();
    advMillerStoreRequests.forEach(req => {
      const key = req.requesterId;
      if (!staffMap.has(key)) {
        staffMap.set(key, { id: key, name: req.requesterName, role: req.requesterRole, pendingCount: 0, totalAmount: 0 });
      }
      const entry = staffMap.get(key)!;
      entry.totalAmount += req.amount;
      if (req.status === 'PENDING') entry.pendingCount++;
    });
    return Array.from(staffMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [advMillerStoreRequests]);

  const advMillerSelectedStaffRequests = useMemo(() => {
    if (!advMillerSelectedStaff) return [];
    return advMillerStoreRequests.filter(r => r.requesterId === advMillerSelectedStaff);
  }, [advMillerSelectedStaff, advMillerStoreRequests]);

  // Reset advance Miller selections when filters change
  useEffect(() => {
    setAdvMillerSelectedStoreId(null);
    setAdvMillerSelectedStaff(null);
    setAdvMillerMobileColumn('stores');
  }, [advanceSearchQuery, advanceStatusFilter]);

  // 3b. Filtered & grouped expenses for new expense tab views
  const filteredExpenses = useMemo(() => {
    let filtered = viewOps;
    if (expenseTypeFilter !== 'all') {
      filtered = filtered.filter(o => o.type === expenseTypeFilter);
    }
    if (expenseSearchQuery.trim()) {
      const q = expenseSearchQuery.toLowerCase();
      filtered = filtered.filter(o =>
        o.category.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.performedBy.toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [viewOps, expenseTypeFilter, expenseSearchQuery]);

  const expensesByStore = useMemo(() => {
    const storeMap = new Map<string, CashOp[]>();
    filteredExpenses.forEach(op => {
      const sId = op.storeId || 'unassigned';
      if (!storeMap.has(sId)) storeMap.set(sId, []);
      storeMap.get(sId)!.push(op);
    });
    const groups: { storeId: string; storeName: string; ops: CashOp[] }[] = [];
    storeMap.forEach((opList, sId) => {
      groups.push({
        storeId: sId,
        storeName: sId === 'unassigned' ? 'Unassigned' : (stores.find(s => s.id === sId || s.storeId === sId)?.name || 'Unknown Store'),
        ops: opList.sort((a, b) => b.date - a.date),
      });
    });
    groups.sort((a, b) => a.storeName.localeCompare(b.storeName));
    return groups;
  }, [filteredExpenses, stores]);

  const expMillerStoreOps = useMemo(() => {
    const group = expensesByStore.find(g => g.storeId === expMillerSelectedStoreId);
    return group?.ops || [];
  }, [expMillerSelectedStoreId, expensesByStore]);

  const expMillerCategoryList = useMemo(() => {
    const catMap = new Map<string, { category: string; count: number; totalIn: number; totalOut: number }>();
    expMillerStoreOps.forEach(op => {
      const key = op.category || 'Uncategorized';
      if (!catMap.has(key)) {
        catMap.set(key, { category: key, count: 0, totalIn: 0, totalOut: 0 });
      }
      const entry = catMap.get(key)!;
      entry.count++;
      if (op.type === 'IN') entry.totalIn += op.amount;
      else entry.totalOut += op.amount;
    });
    return Array.from(catMap.values()).sort((a, b) => a.category.localeCompare(b.category));
  }, [expMillerStoreOps]);

  const expMillerSelectedCategoryOps = useMemo(() => {
    if (!expMillerSelectedCategory) return [];
    return expMillerStoreOps.filter(o => (o.category || 'Uncategorized') === expMillerSelectedCategory);
  }, [expMillerSelectedCategory, expMillerStoreOps]);

  // Reset expense Miller selections when filters change
  useEffect(() => {
    setExpMillerSelectedStoreId(null);
    setExpMillerSelectedCategory(null);
    setExpMillerMobileColumn('stores');
  }, [expenseSearchQuery, expenseTypeFilter]);

  // 4. Combined All Transactions (Sessions + Approved Advances + Expenses)
  type TransactionItem = {
    type: 'session' | 'advance' | 'expense' | 'cash-in';
    id: string;
    time: number;
    description: string;
    person: string;
    amount: number;
    isOutflow: boolean;
    originalData: ActiveSession | CashRequest | CashOp;
  };

  const allTransactions = useMemo(() => {
    const transactions: TransactionItem[] = [];
    
    // Add sessions
    viewSessions.forEach(session => {
      // Use splitPayments total (includes GST) when available, else fallback to totalAmount + tip
      let sessionAmount: number;
      if (session.splitPayments) {
        sessionAmount = (session.splitPayments[PaymentMethod.CASH] || 0)
          + (session.splitPayments[PaymentMethod.ONLINE] || 0)
          + (session.splitPayments[PaymentMethod.UPI] || 0)
          + (session.splitPayments[PaymentMethod.CARD] || 0)
          + (session.splitPayments[PaymentMethod.CREDIT] || 0);
      } else {
        sessionAmount = (session.totalAmount || 0) + (session.tipAmount || 0);
      }
      transactions.push({
        type: 'session',
        id: session.id,
        time: session.endTime || session.startTime,
        description: session.client?.name || 'Walk-in',
        person: session.employeeName || 'Unknown',
        amount: sessionAmount,
        isOutflow: false,
        originalData: session
      });
    });
    
    // Add approved advances (outflow - money given to employee)
    viewRequests
      .filter((r: any) => {
        if (r.status !== 'APPROVED') return false;
        if (r.businessDate) return isSameDay(new Date(r.businessDate), selectedDate);
        return isSameDay(new Date(r.requestDate), selectedDate);
      })
      .forEach(req => {
        transactions.push({
          type: 'advance',
          id: req.id,
          time: req.processedAt || req.requestDate,
          description: `Cash Advance: ${req.reason}`,
          person: req.requesterName,
          amount: req.amount,
          isOutflow: true,
          originalData: req
        });
      });
    
    // Add expenses (outflow) and cash-ins (inflow)
    viewOps
      .forEach(op => {
        transactions.push({
          type: op.type === 'IN' ? 'cash-in' : 'expense',
          id: String(op.id),
          time: op.createdAt || op.date,
          description: `${op.category}: ${op.description || 'No description'}`,
          person: op.performedBy || 'Unknown',
          amount: op.amount,
          isOutflow: op.type === 'OUT',
          originalData: op
        });
      });
    
    // Sort by time descending (most recent first)
    return transactions.sort((a, b) => b.time - a.time);
  }, [viewSessions, viewRequests, viewOps, selectedDate]);

  const filteredTransactions = useMemo(() => {
    let filtered = allTransactions;
    if (filterPayment !== 'all') {
      filtered = filtered.filter(txn => {
        if (txn.type === 'session') {
          const session = txn.originalData as ActiveSession;
          const sp = session.splitPayments;
          if (filterPayment === 'CASH') return sp ? (sp[PaymentMethod.CASH] || 0) > 0 : session.paymentMethod === PaymentMethod.CASH;
          if (filterPayment === 'UPI') return sp ? (sp[PaymentMethod.UPI] || 0) > 0 : session.paymentMethod === PaymentMethod.UPI;
          if (filterPayment === 'ONLINE') return sp ? (sp[PaymentMethod.ONLINE] || 0) > 0 : session.paymentMethod === PaymentMethod.ONLINE;
          if (filterPayment === 'CARD') return sp ? (sp[PaymentMethod.CARD] || 0) > 0 : session.paymentMethod === PaymentMethod.CARD;
          if (filterPayment === 'CREDIT') return sp ? (sp[PaymentMethod.CREDIT] || 0) > 0 : false;
        }
        if (txn.type === 'advance') return filterPayment === 'ADVANCE';
        if (txn.type === 'expense') return filterPayment === 'EXPENSE';
        if (txn.type === 'cash-in') return filterPayment === 'CASH';
        return false;
      });
    }
    if (filterBarber !== 'all') {
      filtered = filtered.filter(txn => txn.person === filterBarber);
    }
    return filtered;
  }, [allTransactions, filterPayment, filterBarber]);

  // Search
  const searchedTransactions = useMemo(() => {
    if (!searchQuery.trim()) return filteredTransactions;
    const q = searchQuery.toLowerCase().trim();
    return filteredTransactions.filter(txn => {
      // Match description (client name for sessions, advance/expense desc)
      if (txn.description.toLowerCase().includes(q)) return true;
      // Match staff name
      if (txn.person.toLowerCase().includes(q)) return true;
      // Match amount
      if (String(txn.amount).includes(q)) return true;
      // Session-specific matches
      if (txn.type === 'session') {
        const session = txn.originalData as ActiveSession;
        // Service names and categories
        if (session.services?.some(s => s.name.toLowerCase().includes(q) || s.category?.toLowerCase().includes(q))) return true;
        // Client phone
        if (session.client?.phone?.includes(q)) return true;
        // Payment method text
        const sp = session.splitPayments;
        if (q === 'cash' && (sp ? (sp[PaymentMethod.CASH] || 0) > 0 : session.paymentMethod === PaymentMethod.CASH)) return true;
        if (q === 'upi' && (sp ? (sp[PaymentMethod.UPI] || 0) > 0 : session.paymentMethod === PaymentMethod.UPI)) return true;
        if (q === 'online' && (sp ? (sp[PaymentMethod.ONLINE] || 0) > 0 : session.paymentMethod === PaymentMethod.ONLINE)) return true;
        if (q === 'card' && (sp ? (sp[PaymentMethod.CARD] || 0) > 0 : session.paymentMethod === PaymentMethod.CARD)) return true;
        if (q === 'credit' && (sp ? (sp[PaymentMethod.CREDIT] || 0) > 0 : false)) return true;
      }
      return false;
    });
  }, [filteredTransactions, searchQuery]);

  // Sort
  const sortedTransactions = useMemo(() => {
    const sorted = [...searchedTransactions];
    sorted.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'time') return (a.time - b.time) * mul;
      return (a.amount - b.amount) * mul;
    });
    return sorted;
  }, [searchedTransactions, sortField, sortDir]);

  // Hourly groups
  type HourlyGroup = {
    key: string;
    label: string;
    transactions: TransactionItem[];
    totalInflow: number;
    totalOutflow: number;
    netAmount: number;
    tipAmount: number;
    count: number;
  };

  const hourlyGroups = useMemo((): HourlyGroup[] => {
    if (viewMode !== 'hourly') return [];
    const groups = new Map<string, TransactionItem[]>();
    sortedTransactions.forEach(txn => {
      const d = new Date(txn.time);
      const hour = parseInt(d.toLocaleTimeString([], { hour: '2-digit', hour12: false, timeZone: tz }));
      const key = String(hour).padStart(2, '0');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(txn);
    });
    const formatHour = (h: number) => {
      const suffix = h >= 12 ? 'PM' : 'AM';
      const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
      return `${h12}:00 ${suffix}`;
    };
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, txns]) => {
        const hour = parseInt(key);
        let totalInflow = 0, totalOutflow = 0, tipAmount = 0;
        txns.forEach(txn => {
          if (txn.isOutflow) totalOutflow += txn.amount;
          else totalInflow += txn.amount;
          if (txn.type === 'session') {
            tipAmount += ((txn.originalData as ActiveSession).tipAmount || 0);
          }
        });
        return {
          key,
          label: `${formatHour(hour)} – ${formatHour((hour + 1) % 24)}`,
          transactions: txns,
          totalInflow,
          totalOutflow,
          netAmount: totalInflow - totalOutflow,
          tipAmount,
          count: txns.length,
        };
      });
  }, [sortedTransactions, viewMode, tz]);

  // Quick stats for hourly mode
  const hourlyStats = useMemo(() => {
    if (hourlyGroups.length === 0) return null;
    const peakGroup = hourlyGroups.reduce((best, g) => g.totalInflow > best.totalInflow ? g : best, hourlyGroups[0]);
    // Top staff by session count
    const staffCounts = new Map<string, number>();
    sortedTransactions.filter(t => t.type === 'session').forEach(t => {
      staffCounts.set(t.person, (staffCounts.get(t.person) || 0) + 1);
    });
    let topStaff: { name: string; count: number } | null = null;
    staffCounts.forEach((count, name) => {
      if (!topStaff || count > topStaff.count) topStaff = { name, count };
    });
    return { peakGroup, topStaff };
  }, [hourlyGroups, sortedTransactions]);

  const toggleHourCollapse = (key: string) => {
    setCollapsedHours(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSort = (field: 'time' | 'amount') => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'time' ? 'desc' : 'desc');
    }
  };

  // --- Calculations ---

  const calculateTotals = (sessions: ActiveSession[], currentOps: CashOp[], currentRequests: CashRequest[]) => {
    let totalSales = 0;
    let cashCollected = 0;
    let onlineCollected = 0;
    let upiCollected = 0;
    let cardCollected = 0;
    let creditCollected = 0;
    let tips = 0;

    sessions.forEach(s => {
      tips += (s.tipAmount || 0);

      if (s.splitPayments) {
        const cashAmt = s.splitPayments[PaymentMethod.CASH] || 0;
        const onlineAmt = s.splitPayments[PaymentMethod.ONLINE] || 0;
        const upiAmt = s.splitPayments[PaymentMethod.UPI] || 0;
        const cardAmt = s.splitPayments[PaymentMethod.CARD] || 0;
        const creditAmt = s.splitPayments[PaymentMethod.CREDIT] || 0;
        cashCollected += cashAmt;
        onlineCollected += onlineAmt;
        upiCollected += upiAmt;
        cardCollected += cardAmt;
        creditCollected += creditAmt;
        // Total revenue = actual payments (includes GST) minus tips
        totalSales += (cashAmt + onlineAmt + upiAmt + cardAmt + creditAmt) - (s.tipAmount || 0);
      } else {
        totalSales += (s.totalAmount || 0);
        if (s.paymentMethod === PaymentMethod.CASH) cashCollected += (s.totalAmount + (s.tipAmount || 0));
        else if (s.paymentMethod === PaymentMethod.ONLINE) onlineCollected += (s.totalAmount + (s.tipAmount || 0));
        else if (s.paymentMethod === PaymentMethod.UPI) upiCollected += (s.totalAmount + (s.tipAmount || 0));
        else if (s.paymentMethod === PaymentMethod.CARD) cardCollected += (s.totalAmount + (s.tipAmount || 0));
      }
    });

    // Cash In/Out
    const cashIn = currentOps.filter(o => o.type === 'IN').reduce((sum, o) => sum + o.amount, 0);
    const cashOut = currentOps.filter(o => o.type === 'OUT').reduce((sum, o) => sum + o.amount, 0);
    
    // Approved Advances Paid Out Today (Assuming approved = paid out immediately from drawer)
    const advancesPaid = currentRequests
        .filter(r => r.status === 'APPROVED' && r.processedAt && isSameDay(new Date(r.processedAt), selectedDate))
        .reduce((sum, r) => sum + r.amount, 0);

    const drawerBalance = openingBalance + cashCollected + cashIn - cashOut - advancesPaid;

    return { totalSales, cashCollected, onlineCollected, upiCollected, tips, cashIn, cashOut, advancesPaid, drawerBalance };
  };

  const totals = useMemo(() =>
    calculateTotals(viewSessions, viewOps, viewRequests),
    [viewSessions, viewOps, viewRequests, openingBalance]
  );

  // Per-store drawer balances for aggregate view (computed locally)
  const storeDrawerBalances = useMemo(() => {
    if (!showAggregate) return {} as Record<string, number>;
    const balances: Record<string, number> = {};
    stores.filter(s => s.isActive).forEach(store => {
      const sid = store.storeId || store.id;
      const storeSessions = dailyHistory.filter(h => h.storeId === sid);
      const storeOps = ops.filter(o => isSameDay(new Date(o.date), selectedDate) && o.storeId === sid);
      const storeRequests = requests.filter(r => r.storeId === sid);
      const ob = storeOpeningBalances[sid] || 0;

      let cashCollected = 0;
      storeSessions.forEach(s => {
        if (s.splitPayments) {
          cashCollected += (s.splitPayments[PaymentMethod.CASH] || 0);
        } else if (s.paymentMethod === PaymentMethod.CASH) {
          cashCollected += (s.totalAmount + (s.tipAmount || 0));
        }
      });
      const cashIn = storeOps.filter(o => o.type === 'IN').reduce((sum, o) => sum + o.amount, 0);
      const cashOut = storeOps.filter(o => o.type === 'OUT').reduce((sum, o) => sum + o.amount, 0);
      const advances = storeRequests
        .filter(r => r.status === 'APPROVED' && r.processedAt && isSameDay(new Date(r.processedAt), selectedDate))
        .reduce((sum, r) => sum + r.amount, 0);

      balances[sid] = ob + cashCollected + cashIn - cashOut - advances;
    });
    return balances;
  }, [showAggregate, stores, dailyHistory, ops, requests, selectedDate, storeOpeningBalances]);

  // Fetch salary info when advance request modal opens (uses fiscal period)
  useEffect(() => {
    if (!isRequestModalOpen || !currentUser.businessId) { setSalaryInfo(null); return; }
    const fetchSalary = async () => {
      setSalaryInfoLoading(true);
      try {
        const sid = requestForm.storeId || currentUser.storeId || (stores.find(s => s.isActive)?.storeId || stores.find(s => s.isActive)?.id);
        if (!sid) { setSalaryInfoLoading(false); return; }

        // Use fiscal period API to get the pending salary period
        const fiscalRes = await fetch(`/api/fiscal-period?businessId=${currentUser.businessId}`);
        const fiscalJson = await fiscalRes.json();
        const pending = fiscalJson.data?.pending;
        if (!pending) { setSalaryInfoLoading(false); return; }

        // Extract YYYY-MM from the pending period start for the salary summary
        const monthStr = pending.start.slice(0, 7);
        const monthLabel = pending.label || new Date(pending.start).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        const res = await fetch(`/api/stores/${sid}/staff-salary-summary?businessId=${currentUser.businessId}&month=${monthStr}`);
        const json = await res.json();
        const staffData = (json.data || []).find((s: any) => s.staffId === currentUser.id || s.staffId === currentUser.staffId);
        if (staffData) {
          setSalaryInfo({
            gross: staffData.gross || 0,
            advances: staffData.monthlyAdvanceTotal || 0,
            netPayout: staffData.netPayout || 0,
            month: monthLabel,
          });
        } else {
          setSalaryInfo(null);
        }
      } catch { setSalaryInfo(null); } finally { setSalaryInfoLoading(false); }
    };
    fetchSalary();
  }, [isRequestModalOpen, currentUser.businessId, currentUser.storeId, currentUser.id, currentUser.staffId, requestForm.storeId]);

  // --- Handlers ---

  const submitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestForm.amount || !requestForm.reason) return;

    const amount = parseFloat(requestForm.amount);

    if (amount <= 0) {
        toast.warning(t('errors.invalidAmount'), t('errors.enterValidAmount'));
        return;
    }

    // Check Limits (skip for owners — limit applies to employees only)
    if (currentUser.cashAdvanceLimit && !isOwner) {
        // Calculate current outstanding (Approved + Pending)
        const myRequests = requests.filter(r => r.requesterId === currentUser.id);
        const currentExposure = myRequests
            .filter(r => r.status === 'APPROVED' || r.status === 'PENDING')
            .reduce((sum, r) => sum + r.amount, 0);

        if (currentExposure + amount > currentUser.cashAdvanceLimit) {
            toast.error(t('errors.limitExceeded'), t('errors.exceedsLimit', { limit: formatCurrency(currentUser.cashAdvanceLimit), current: formatCurrency(currentExposure), remaining: formatCurrency(Math.max(0, currentUser.cashAdvanceLimit - currentExposure)) }));
            return;
        }
    }

    onRequestAdvance({
      id: `req_${Date.now()}`,
      requesterId: currentUser.id,
      requesterName: currentUser.name,
      requesterRole: currentUser.role,
      storeId: requestForm.storeId || effectiveStoreId || currentUser.storeId || 'st1',
      amount: amount,
      reason: requestForm.reason,
      status: 'PENDING',
      requestDate: Date.now()
    });
    setIsRequestModalOpen(false);
    setRequestForm({ amount: '', reason: '', storeId: '' });
  };

  const submitOp = (e: React.FormEvent) => {
    e.preventDefault();
    const hasCategory = opForm.categoryId || opForm.category;
    if (!effectiveStoreId) {
      toast.warning('No Store Selected', 'Please select a store before adding an expense.');
      return;
    }
    if (!opForm.amount || !hasCategory) return;

    const amount = parseFloat(opForm.amount);
    if (amount <= 0) {
         toast.warning(t('errors.invalidAmount'), t('errors.enterValidAmount'));
         return;
    }

    // Resolve category name from selected category for display
    const selectedCat = expenseCategories.find(c => c.id === opForm.categoryId);
    const categoryName = selectedCat?.name || opForm.category;

    onAddOp({
      id: `op_${Date.now()}`,
      type: opForm.type,
      amount: amount,
      category: categoryName,
      description: opForm.description,
      storeId: effectiveStoreId, // Use currently viewed store
      performedBy: currentUser.name,
      date: Date.now(),
      categoryId: opForm.categoryId || undefined,
      subCategoryId: opForm.subCategoryId || undefined,
      productId: opForm.isProductPurchase && opForm.productId ? opForm.productId : undefined,
      vendorId: opForm.isProductPurchase && opForm.vendorId ? opForm.vendorId : undefined,
      quantity: opForm.isProductPurchase && opForm.quantity ? parseFloat(opForm.quantity) : undefined,
    });
    setIsOpModalOpen(false);
    setOpForm({ type: 'OUT', category: '', amount: '', description: '', categoryId: '', subCategoryId: '', isProductPurchase: false, productId: '', vendorId: '', quantity: '' });
    setProductSearch('');
    setVendorSearch('');
    setSelectedSalaryStaff('');
  };

  const submitOwnerCashIn = () => {
    const amount = parseFloat(cashInForm.amount);
    if (!amount || amount <= 0) {
      toast.warning('Invalid Amount', 'Please enter a valid amount.');
      return;
    }
    if (!effectiveStoreId) {
      toast.warning('No Store', 'Please select a store first.');
      return;
    }
    const receivedByStaff = staff.find(s => (s.staffId || s.id) === cashInForm.receivedBy);
    const desc = [
      receivedByStaff ? `Received by ${receivedByStaff.name}` : '',
      cashInForm.notes
    ].filter(Boolean).join('. ');

    onAddOp({
      id: `op_${Date.now()}`,
      type: 'IN',
      amount,
      category: 'Owner Cash-In',
      description: desc,
      storeId: effectiveStoreId,
      performedBy: currentUser.name,
      date: Date.now(),
    });
    setIsOwnerCashInOpen(false);
    setCashInForm({ amount: '', receivedBy: '', notes: '' });
    toast.success('Cash Added', `₹${amount.toLocaleString('en-IN')} added to store drawer`);
  };

  // Helper for Modal display
  const getCurrentExposure = () => {
    return requests
       .filter(r => r.requesterId === currentUser.id && (r.status === 'APPROVED' || r.status === 'PENDING'))
       .reduce((sum, r) => sum + r.amount, 0);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header & Date Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-3">
            <Wallet className="w-6 h-6 text-indigo-400" />
            {showAggregate ? t('title.networkGalla') : isOwner ? t('title.storeGalla') : isManager ? t('title.storeGalla') : t('title.myCollection')}
          </h2>
          <p className="text-slate-400 text-sm mt-1">
             {showAggregate ? t('subtitle.aggregated') :
              (isOwner || isManager) ? t('subtitle.storeOverview', { store: stores.find(s=> (s.storeId || s.id) === effectiveStoreId)?.name || 'Store' }) :
              t('subtitle.personalTracking')}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-slate-800 p-1.5 rounded-xl border border-slate-700">
          <button onClick={handlePrevDay} className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 px-2 min-w-[140px] justify-center text-sm font-bold text-slate-200">
             <Calendar className="w-4 h-4 text-indigo-400" />
             {isToday ? t('labels.today') : selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </div>
          <button onClick={handleNextDay} disabled={isToday} className={`p-2 rounded-lg transition-colors ${isToday ? 'text-slate-600' : 'hover:bg-slate-700 text-slate-400 hover:text-white'}`}>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs - hidden when opened via direct quick action (initialTab) */}
      {!initialTab && (
      <div className="flex bg-slate-800 p-1 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
         {[
           { id: 'overview', label: t('tabs.dailyOverview'), icon: TrendingUp },
           { id: 'advances', label: t('tabs.cashAdvances'), icon: HandCoins },
           { id: 'expenses', label: t('tabs.storeExpenses'), icon: Banknote },
           { id: 'galla', label: 'Galla', icon: BookOpen }
         ].map(tab => (
           <button
             key={tab.id}
             onClick={() => setActiveTab(tab.id as any)}
             className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all ${activeTab === tab.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
           >
             <tab.icon className="w-4 h-4" /> {tab.label}
           </button>
         ))}
      </div>
      )}

      {/* Owner Aggregate View: Store Grid (Only visible on Overview when no store selected) */}
      {showAggregate && activeTab === 'overview' && (
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {stores.filter(store => store.isActive).map(store => {
               const storeUUID = store.storeId || store.id;
               const storeSessions = dailyHistory.filter(h => h.storeId === storeUUID);
               // Simple totals for grid preview
               const stTotal = storeSessions.reduce((acc, s) => acc + s.totalAmount + (s.tipAmount || 0), 0);
               const stDrawer = storeExpectedBalances[storeUUID] ?? storeDrawerBalances[storeUUID];
               
               return (
                  <button 
                    key={store.id}
                    onClick={() => setSelectedStoreId(storeUUID)}
                    className="bg-slate-800 border border-slate-700 hover:border-indigo-500/50 p-5 rounded-2xl text-left transition-all group relative overflow-hidden"
                  >
                     <div className="flex justify-between items-start mb-4">
                        <div className="bg-indigo-500/10 p-2 rounded-xl text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                           <Building2 className="w-6 h-6" />
                        </div>
                        {store.isActive ? (
                            <span className="bg-green-500/10 text-green-400 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{t('labels.active')}</span>
                        ) : (
                            <span className="bg-slate-700 text-slate-400 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{t('labels.inactive')}</span>
                        )}
                     </div>
                     <h3 className="font-bold text-white text-lg mb-1">{store.name}</h3>
                     <p className="text-slate-400 text-xs mb-4">{store.managers?.length ? `${t('labels.manager')}: ${store.managers.map((m: any) => m.name).join(', ')}` : store.managerName ? `${t('labels.manager')}: ${store.managerName}` : t('labels.noManager')}</p>

                     <div className="pt-4 border-t border-slate-700/50 flex justify-between items-end">
                        <div>
                           <p className="text-[10px] font-bold text-slate-500 uppercase">{t('labels.totalSales')}</p>
                           <p className="text-xl font-black text-white group-hover:text-indigo-300 transition-colors">{formatCurrency(stTotal)}</p>
                        </div>
                        {stDrawer !== undefined && (
                          <div className="text-right">
                             <p className="text-[10px] font-bold text-slate-500 uppercase">Net Cash</p>
                             <p className={`text-xl font-black ${stDrawer >= 0 ? 'text-green-400' : 'text-red-400'}`}>{formatCurrency(stDrawer)}</p>
                          </div>
                        )}
                     </div>
                  </button>
               );
            })}
         </div>
      )}

      {/* Back Button for Owner Drilldown */}
      {isOwner && selectedStoreId && (
          <button
            onClick={() => setSelectedStoreId(null)}
            className="flex items-center gap-2 text-slate-400 hover:text-white font-bold text-sm mb-4 transition-colors"
          >
             <ChevronLeft className="w-4 h-4" /> {t('labels.backToAllStores')}
          </button>
      )}

      {/* ----------------- TAB CONTENT ----------------- */}

      {/* 1. OVERVIEW TAB */}
      {activeTab === 'overview' && (!showAggregate || selectedStoreId) && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Net Drawer Cash (New Metric for Managers/Owners) */}
            {(isManager || isOwner) && (
                <div className="sm:col-span-2 bg-gradient-to-br from-indigo-900 to-slate-900 border border-indigo-500/30 rounded-3xl p-5 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -mr-10 -mt-10" />
                    <div className="relative z-10 flex justify-between items-end">
                       <div>
                           <p className="text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">{t('labels.netCashInDrawer')}</p>
                           <h3 className="text-4xl font-black text-white mb-1">{formatCurrency(totals.drawerBalance)}</h3>
                           <p className="text-slate-400 text-xs mt-1">
                              Opening ({formatCurrency(openingBalance)}) + Sales ({formatCurrency(totals.cashCollected)}) + In ({formatCurrency(totals.cashIn)}) - Out ({formatCurrency(totals.cashOut)}) - Advances ({formatCurrency(totals.advancesPaid)})
                           </p>
                       </div>
                       <div className="bg-indigo-500/20 p-3 rounded-2xl">
                          <Wallet className="w-8 h-8 text-indigo-400" />
                       </div>
                    </div>
                </div>
            )}

            {/* Total Revenue */}
            <div className={`bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg relative overflow-hidden ${!isManager && !isOwner ? 'sm:col-span-2' : ''}`}>
               <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">{t('labels.totalSalesRevenue')}</p>
               <h3 className="text-2xl font-black text-white mb-1">{formatCurrency(totals.totalSales)}</h3>
               <div className="flex items-center gap-2 text-slate-400 text-xs font-bold">
                  <TrendingUp className="w-3 h-3" /> {t('labels.includesTips')}: {formatCurrency(totals.tips)}
               </div>
            </div>

            {/* Physical Cash (Sales Only) */}
            <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg relative overflow-hidden">
               <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">{t('labels.salesCash')}</p>
               <h3 className="text-2xl font-black text-green-400 mb-1">{formatCurrency(totals.cashCollected)}</h3>
               <p className="text-slate-400 text-xs">{t('labels.fromClients')}</p>
            </div>

            {/* UPI & Online */}
            <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg relative overflow-hidden">
               <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">{t('labels.digitalPayments')}</p>
               <h3 className="text-2xl font-black text-blue-400 mb-1">{formatCurrency(totals.upiCollected + totals.onlineCollected)}</h3>
               <p className="text-slate-400 text-xs">{t('labels.upiAndCard')}</p>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden mt-2">
             <div className="p-4 sm:p-6 border-b border-slate-700/50 space-y-3">
                {/* Row 1: Title + count + view toggle */}
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-white text-lg">{t('labels.salesHistory')}</h3>
                    <span className="text-xs font-bold text-slate-500 uppercase bg-slate-800 px-3 py-1 rounded-lg border border-slate-700">
                       {sortedTransactions.length}
                    </span>
                  </div>
                  <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                    <button
                      onClick={() => { setViewMode('flat'); setCollapsedHours(new Set()); }}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === 'flat' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >Flat</button>
                    <button
                      onClick={() => setViewMode('hourly')}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === 'hourly' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >Hourly</button>
                  </div>
                </div>
                {/* Row 2: Search + filters */}
                <div className="flex flex-wrap gap-2">
                  <div className="relative w-full sm:w-auto sm:flex-1 sm:max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search client, service, phone..."
                      className="w-full bg-slate-800 text-slate-300 text-xs font-bold border border-slate-700 rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-indigo-500 placeholder:text-slate-600"
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <select
                    value={filterPayment}
                    onChange={(e) => setFilterPayment(e.target.value)}
                    className="bg-slate-800 text-slate-300 text-xs font-bold border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">All Payments</option>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="ONLINE">Online</option>
                    <option value="CARD">Card</option>
                    <option value="CREDIT">Credit</option>
                    <option value="ADVANCE">Advance</option>
                    <option value="EXPENSE">Expense</option>
                  </select>
                  {(isOwner || isManager) && (
                    <select
                      value={filterBarber}
                      onChange={(e) => setFilterBarber(e.target.value)}
                      className="bg-slate-800 text-slate-300 text-xs font-bold border border-slate-700 rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="all">All Staff</option>
                      {[...new Set(allTransactions.map(t => t.person))].sort().map(name => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  )}
                </div>
             </div>

             {/* Staff summary bar when a specific barber is filtered */}
             {(isOwner || isManager) && filterBarber !== 'all' && (() => {
               const staffTxns = filteredTransactions.filter(t => t.type === 'session');
               const staffSessions = staffTxns.length;
               const staffTotal = staffTxns.reduce((sum, t) => sum + t.amount, 0);
               const staffDiscount = staffTxns.reduce((sum, t) => {
                 const s = t.originalData as ActiveSession;
                 return sum + (s.discountAmount || 0);
               }, 0);
               const staffRunning = filteredTransactions.reduce((sum, t) => t.isOutflow ? sum - t.amount : sum + t.amount, 0);
               return (
                 <div className="px-4 sm:px-6 py-3 border-b border-slate-700/50 bg-indigo-500/5">
                   <div className="flex flex-wrap gap-3 items-center">
                     <span className="text-xs font-black text-indigo-400 uppercase tracking-wider">{filterBarber}</span>
                     <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-800 text-white px-3 py-1.5 rounded-lg border border-slate-700">
                       Sessions: <span className="text-indigo-400">{staffSessions}</span>
                     </span>
                     <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-800 text-white px-3 py-1.5 rounded-lg border border-slate-700">
                       Total: <span className="text-green-400">{formatCurrency(staffTotal)}</span>
                     </span>
                     {staffDiscount > 0 && (
                       <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-800 text-white px-3 py-1.5 rounded-lg border border-slate-700">
                         Discount: <span className="text-rose-400">-{formatCurrency(staffDiscount)}</span>
                       </span>
                     )}
                     <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-800 text-white px-3 py-1.5 rounded-lg border border-slate-700">
                       Net: <span className={staffRunning >= 0 ? 'text-green-400' : 'text-red-400'}>{formatCurrency(staffRunning)}</span>
                     </span>
                   </div>
                 </div>
               );
             })()}

             {/* Quick stats pills (hourly mode only) */}
             {viewMode === 'hourly' && hourlyStats && (
               <div className="px-4 sm:px-6 py-3 border-b border-slate-700/50 flex flex-col sm:flex-row gap-2">
                 {hourlyStats.peakGroup && (
                   <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-amber-500/10 text-amber-400 px-3 py-1.5 rounded-lg border border-amber-500/20">
                     <TrendingUp className="w-3 h-3" />
                     Peak: {hourlyStats.peakGroup.label} ({formatCurrency(hourlyStats.peakGroup.totalInflow)})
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

             <div className="overflow-x-auto">
               <table className="w-full text-left text-sm">
                 <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                   <tr>
                     <th
                       className="px-6 py-4 cursor-pointer select-none hover:text-white transition-colors"
                       onClick={() => handleSort('time')}
                     >
                       <span className="inline-flex items-center gap-1">
                         {t('labels.time')}
                         {sortField === 'time' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                       </span>
                     </th>
                     <th className="px-6 py-4">Payment</th>
                     <th className="px-6 py-4">{t('labels.description', 'Description')}</th>
                     {(isOwner || isManager) && <th className="px-6 py-4">{t('labels.by', 'By')}</th>}
                     <th
                       className="px-6 py-4 text-right cursor-pointer select-none hover:text-white transition-colors"
                       onClick={() => handleSort('amount')}
                     >
                       <span className="inline-flex items-center gap-1 justify-end">
                         {t('labels.amount')}
                         {sortField === 'amount' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                       </span>
                     </th>
                     <th className="px-6 py-4 text-right">Discount</th>
                     {totals.tips > 0 && <th className="px-6 py-4 text-right">Tip</th>}
                     <th className="px-6 py-4 text-center">{t('labels.actions', 'Actions')}</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-700/50">
                   {sortedTransactions.length === 0 ? (
                      <tr><td colSpan={8 + (totals.tips > 0 ? 1 : 0)} className="px-6 py-12 text-center text-slate-500 italic">{t('labels.noTransactions')}</td></tr>
                   ) : viewMode === 'flat' ? (
                      sortedTransactions.map(txn => {
                        const time = new Date(txn.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', timeZone: tz});
                        const session = txn.type === 'session' ? txn.originalData as ActiveSession : null;
                        return (
                          <tr key={`${txn.type}-${txn.id}`} className="hover:bg-slate-800/80 transition-colors">
                            <td className="px-6 py-4 font-mono text-slate-400">{time}</td>
                            <td className="px-6 py-4">
                              {txn.type === 'session' && session && (() => {
                                const sp = session.splitPayments;
                                const hasCash = sp ? (sp[PaymentMethod.CASH] || 0) > 0 : session.paymentMethod === PaymentMethod.CASH;
                                const hasUpi = sp ? (sp[PaymentMethod.UPI] || 0) > 0 : session.paymentMethod === PaymentMethod.UPI;
                                const hasOnline = sp ? (sp[PaymentMethod.ONLINE] || 0) > 0 : session.paymentMethod === PaymentMethod.ONLINE;
                                const hasCard = sp ? (sp[PaymentMethod.CARD] || 0) > 0 : session.paymentMethod === PaymentMethod.CARD;
                                const hasCredit = sp ? (sp[PaymentMethod.CREDIT] || 0) > 0 : false;
                                const methods: React.ReactElement[] = [];
                                if (hasCash) methods.push(<span key="cash" className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded border border-emerald-500/20"><Banknote className="w-3 h-3" />Cash</span>);
                                if (hasUpi) methods.push(<span key="upi" className="inline-flex items-center gap-1 text-[10px] font-bold bg-orange-500/10 text-orange-400 px-2 py-1 rounded border border-orange-500/20"><Smartphone className="w-3 h-3" />UPI</span>);
                                if (hasOnline) methods.push(<span key="online" className="inline-flex items-center gap-1 text-[10px] font-bold bg-blue-500/10 text-blue-400 px-2 py-1 rounded border border-blue-500/20"><Smartphone className="w-3 h-3" />Online</span>);
                                if (hasCard) methods.push(<span key="card" className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-500/10 text-purple-400 px-2 py-1 rounded border border-purple-500/20"><CreditCard className="w-3 h-3" />Card</span>);
                                if (hasCredit) methods.push(<span key="credit" className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-500/10 text-amber-400 px-2 py-1 rounded border border-amber-500/20"><Banknote className="w-3 h-3" />Credit</span>);
                                if (methods.length === 0) methods.push(<span key="cash" className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded border border-emerald-500/20"><Banknote className="w-3 h-3" />Cash</span>);
                                return <div className="flex flex-wrap gap-1">{methods}</div>;
                              })()}
                              {txn.type === 'advance' && (
                                <span className="text-[10px] font-bold bg-purple-500/10 text-purple-400 px-2 py-1 rounded border border-purple-500/20">ADVANCE</span>
                              )}
                              {txn.type === 'expense' && (
                                <span className="text-[10px] font-bold bg-red-500/10 text-red-400 px-2 py-1 rounded border border-red-500/20">EXPENSE</span>
                              )}
                            </td>
                            <td className="px-6 py-4 font-bold text-white">{txn.description}</td>
                            {(isOwner || isManager) && (
                                <td className="px-6 py-4 text-slate-300">
                                   <div className="flex items-center gap-2">
                                     <User className="w-3 h-3 text-slate-500" />
                                     {txn.person}
                                   </div>
                                </td>
                            )}
                            <td className={`px-6 py-4 text-right font-mono font-bold ${txn.isOutflow ? 'text-red-400' : 'text-green-400'}`}>
                              {txn.isOutflow ? '-' : '+'}{formatCurrency(txn.amount)}
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-bold text-rose-400">
                              {session && (session.discountAmount || 0) > 0
                                ? <span>-{formatCurrency(session.discountAmount || 0)}</span>
                                : <span className="text-slate-600">-</span>}
                            </td>
                            {totals.tips > 0 && (
                              <td className="px-6 py-4 text-right font-mono font-bold text-amber-400">
                                {session && (session.tipAmount || 0) > 0 ? formatCurrency(session.tipAmount || 0) : <span className="text-slate-600">-</span>}
                              </td>
                            )}
                            <td className="px-6 py-4 text-center">
                              {txn.type === 'session' && session && (
                                <button
                                  onClick={() => handleViewReceipt(session)}
                                  className="p-2 rounded-lg bg-slate-700/50 hover:bg-indigo-600 text-slate-400 hover:text-white transition-colors"
                                  title={t('labels.viewReceipt', 'View Receipt')}
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                   ) : (
                      /* Hourly grouped view */
                      hourlyGroups.map(group => {
                        const isCollapsed = collapsedHours.has(group.key);
                        const colCount = 6 + (isOwner || isManager ? 1 : 0) + (totals.tips > 0 ? 1 : 0);
                        return (
                          <React.Fragment key={`hour-${group.key}`}>
                            {/* Hour group header */}
                            <tr
                              className="bg-slate-900/80 cursor-pointer hover:bg-slate-900 transition-colors"
                              onClick={() => toggleHourCollapse(group.key)}
                            >
                              <td colSpan={colCount} className="px-6 py-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                                  <div className="flex items-center gap-2">
                                    {isCollapsed ? <ChevronRight className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-indigo-400" />}
                                    <span className="font-bold text-white text-sm">{group.label}</span>
                                    <span className="text-xs text-slate-500 font-bold">{group.count} txn{group.count !== 1 ? 's' : ''}</span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-3 ml-6 sm:ml-0">
                                    <span className="text-xs font-mono font-bold text-green-400">+{formatCurrency(group.totalInflow)}</span>
                                    {group.totalOutflow > 0 && <span className="text-xs font-mono font-bold text-red-400">-{formatCurrency(group.totalOutflow)}</span>}
                                    {group.tipAmount > 0 && <span className="text-xs font-mono font-bold text-amber-400">Tips: {formatCurrency(group.tipAmount)}</span>}
                                    <span className={`text-xs font-mono font-bold ${group.netAmount >= 0 ? 'text-indigo-400' : 'text-red-400'}`}>Net: {formatCurrency(group.netAmount)}</span>
                                  </div>
                                </div>
                              </td>
                            </tr>
                            {/* Transaction rows (hidden when collapsed) */}
                            {!isCollapsed && group.transactions.map(txn => {
                              const time = new Date(txn.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', timeZone: tz});
                              const session = txn.type === 'session' ? txn.originalData as ActiveSession : null;
                              return (
                                <tr key={`${txn.type}-${txn.id}`} className="hover:bg-slate-800/80 transition-colors">
                                  <td className="px-6 py-4 font-mono text-slate-400">{time}</td>
                                  <td className="px-6 py-4">
                                    {txn.type === 'session' && session && (() => {
                                      const sp = session.splitPayments;
                                      const hasCash = sp ? (sp[PaymentMethod.CASH] || 0) > 0 : session.paymentMethod === PaymentMethod.CASH;
                                      const hasUpi = sp ? (sp[PaymentMethod.UPI] || 0) > 0 : session.paymentMethod === PaymentMethod.UPI;
                                      const hasOnline = sp ? (sp[PaymentMethod.ONLINE] || 0) > 0 : session.paymentMethod === PaymentMethod.ONLINE;
                                      const hasCard = sp ? (sp[PaymentMethod.CARD] || 0) > 0 : session.paymentMethod === PaymentMethod.CARD;
                                      const hasCredit = sp ? (sp[PaymentMethod.CREDIT] || 0) > 0 : false;
                                      const methods: React.ReactElement[] = [];
                                      if (hasCash) methods.push(<span key="cash" className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded border border-emerald-500/20"><Banknote className="w-3 h-3" />Cash</span>);
                                      if (hasUpi) methods.push(<span key="upi" className="inline-flex items-center gap-1 text-[10px] font-bold bg-orange-500/10 text-orange-400 px-2 py-1 rounded border border-orange-500/20"><Smartphone className="w-3 h-3" />UPI</span>);
                                      if (hasOnline) methods.push(<span key="online" className="inline-flex items-center gap-1 text-[10px] font-bold bg-blue-500/10 text-blue-400 px-2 py-1 rounded border border-blue-500/20"><Smartphone className="w-3 h-3" />Online</span>);
                                      if (hasCard) methods.push(<span key="card" className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-500/10 text-purple-400 px-2 py-1 rounded border border-purple-500/20"><CreditCard className="w-3 h-3" />Card</span>);
                                      if (hasCredit) methods.push(<span key="credit" className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-500/10 text-amber-400 px-2 py-1 rounded border border-amber-500/20"><Banknote className="w-3 h-3" />Credit</span>);
                                      if (methods.length === 0) methods.push(<span key="cash" className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/10 text-emerald-400 px-2 py-1 rounded border border-emerald-500/20"><Banknote className="w-3 h-3" />Cash</span>);
                                      return <div className="flex flex-wrap gap-1">{methods}</div>;
                                    })()}
                                    {txn.type === 'advance' && (
                                      <span className="text-[10px] font-bold bg-purple-500/10 text-purple-400 px-2 py-1 rounded border border-purple-500/20">ADVANCE</span>
                                    )}
                                    {txn.type === 'expense' && (
                                      <span className="text-[10px] font-bold bg-red-500/10 text-red-400 px-2 py-1 rounded border border-red-500/20">EXPENSE</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 font-bold text-white">{txn.description}</td>
                                  {(isOwner || isManager) && (
                                      <td className="px-6 py-4 text-slate-300">
                                         <div className="flex items-center gap-2">
                                           <User className="w-3 h-3 text-slate-500" />
                                           {txn.person}
                                         </div>
                                      </td>
                                  )}
                                  <td className={`px-6 py-4 text-right font-mono font-bold ${txn.isOutflow ? 'text-red-400' : 'text-green-400'}`}>
                                    {txn.isOutflow ? '-' : '+'}{formatCurrency(txn.amount)}
                                  </td>
                                  <td className="px-6 py-4 text-right font-mono font-bold text-rose-400">
                                    {session && (session.discountAmount || 0) > 0
                                      ? <span>-{formatCurrency(session.discountAmount || 0)}</span>
                                      : <span className="text-slate-600">-</span>}
                                  </td>
                                  {totals.tips > 0 && (
                                    <td className="px-6 py-4 text-right font-mono font-bold text-amber-400">
                                      {session && (session.tipAmount || 0) > 0 ? formatCurrency(session.tipAmount || 0) : <span className="text-slate-600">-</span>}
                                    </td>
                                  )}
                                  <td className="px-6 py-4 text-center">
                                    {txn.type === 'session' && session && (
                                      <button
                                        onClick={() => handleViewReceipt(session)}
                                        className="p-2 rounded-lg bg-slate-700/50 hover:bg-indigo-600 text-slate-400 hover:text-white transition-colors"
                                        title={t('labels.viewReceipt', 'View Receipt')}
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        );
                      })
                   )}
                 </tbody>
               </table>
             </div>
          </div>
        </div>
      )}

      {/* 2. ADVANCES TAB */}
      {activeTab === 'advances' && (() => {
         const isOwnerRole = (currentUser.role?.toLowerCase() === 'owner') || (currentUser.roles || []).map((r: string) => r.toLowerCase()).includes('owner');

         // Sub-tab selector: Advances | Salary
         const subTabBar = (
           <div className="flex bg-slate-900 p-1 rounded-xl w-fit mb-4">
             {[
               { id: 'advances' as const, label: 'Cash Advances' },
               { id: 'salary' as const, label: 'Salary Tally' },
             ].map(tab => (
               <button key={tab.id} onClick={() => setAdvanceSubTab(tab.id)}
                 className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${advanceSubTab === tab.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}>
                 {tab.label}
               </button>
             ))}
           </div>
         );

         // --- SALARY TALLY VIEW ---
         if (advanceSubTab === 'salary') {
           const [salaryMonthYear, salaryMonthNum] = salaryMonth.split('-').map(Number);
           const monthLabel = new Date(salaryMonthYear, salaryMonthNum - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
           const handlePrevMonth = () => {
             const d = new Date(salaryMonthYear, salaryMonthNum - 2);
             setSalaryMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
           };
           const handleNextMonth = () => {
             const d = new Date(salaryMonthYear, salaryMonthNum);
             const now = new Date();
             if (d <= now) setSalaryMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
           };

           // Filter: non-owner sees only their own card
           const roleFiltered = isOwnerRole ? salaryData : salaryData.filter(s => s.staffId === currentUser.staffId || s.staffId === currentUser.id);
           // Search filter
           const visibleData = salarySearch
             ? roleFiltered.filter(s => s.name.toLowerCase().includes(salarySearch.toLowerCase()))
             : roleFiltered;

           // Totals
           const totalGross = visibleData.reduce((s, d) => s + d.gross, 0);
           const totalAdvances = visibleData.reduce((s, d) => s + d.monthlyAdvanceTotal, 0);
           const totalNet = visibleData.reduce((s, d) => s + d.netPayout, 0);

           // Toggle expand
           const toggleCard = (key: string) => {
             setSalaryExpandedCards(prev => {
               const next = new Set(prev);
               if (next.has(key)) next.delete(key); else next.add(key);
               return next;
             });
           };

           // Group by store for miller view
           const storeGroups = new Map<string, { storeName: string; storeId: string; staff: any[] }>();
           visibleData.forEach(s => {
             const key = s.storeId || 'unknown';
             if (!storeGroups.has(key)) storeGroups.set(key, { storeName: s.storeName || 'Unknown', storeId: key, staff: [] });
             storeGroups.get(key)!.staff.push(s);
           });

           // Salary card renderer (reusable)
           const renderSalaryCard = (staff: any, compact?: boolean) => {
             const cardKey = `${staff.staffId}-${staff.storeId}`;
             const isExpanded = salaryExpandedCards.has(cardKey);
             return (
               <div key={cardKey} className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                 {/* Collapsed header — always visible */}
                 <button onClick={() => toggleCard(cardKey)} className="w-full p-4 flex items-center justify-between text-left">
                   <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-2">
                       <h3 className="text-white font-bold text-sm truncate">{staff.name}</h3>
                       <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize shrink-0">{staff.payType}</span>
                     </div>
                     {!compact && <p className="text-slate-500 text-xs mt-0.5">{staff.storeName}</p>}
                   </div>
                   <div className="flex items-center gap-3 shrink-0">
                     <div className="text-right">
                       <p className="text-emerald-400 font-black text-sm">{formatCurrency(staff.netPayout)}</p>
                       <p className="text-slate-500 text-[10px]">net payout</p>
                     </div>
                     {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                   </div>
                 </button>
                 {/* Expanded detail */}
                 {isExpanded && (
                   <div className="px-4 pb-4 space-y-1.5 text-sm border-t border-slate-700/50 pt-3">
                     <div className="flex justify-between text-slate-300">
                       <span>Base Salary</span>
                       <span className="font-bold text-white">{formatCurrency(staff.baseSalary)}</span>
                     </div>
                     {staff.commissionMode === 'target' ? (
                       <>
                         <div className="flex justify-between text-slate-400 text-xs pl-2">
                           <span>Service Sales</span>
                           <span>{formatCurrency(staff.serviceRevenue)}</span>
                         </div>
                         <div className="flex justify-between text-slate-400 text-xs pl-2">
                           <span>Target: {formatCurrency(staff.commissionTarget)}</span>
                           <span className={staff.serviceRevenue >= staff.commissionTarget ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                             {staff.serviceRevenue >= staff.commissionTarget ? '✓ Hit' : '✗ Below'}
                           </span>
                         </div>
                         <div className="flex justify-between text-amber-400">
                           <span>+ Commission ({staff.serviceRevenue >= staff.commissionTarget ? staff.commissionRateAbove : staff.commissionRateBelow}% — {staff.serviceRevenue >= staff.commissionTarget ? 'above target' : 'below target'})</span>
                           <span className="font-bold">{formatCurrency(staff.commissionTotal)}</span>
                         </div>
                       </>
                     ) : staff.commissionMode === 'flat' ? (
                       <>
                         <div className="flex justify-between text-slate-400 text-xs pl-2">
                           <span>Service Sales</span>
                           <span>{formatCurrency(staff.serviceRevenue)}</span>
                         </div>
                         <div className="flex justify-between text-emerald-400">
                           <span>+ Commission ({staff.commissionPercentage}% of {formatCurrency(staff.serviceRevenue)})</span>
                           <span className="font-bold">{formatCurrency(staff.commissionTotal)}</span>
                         </div>
                       </>
                     ) : (
                       <div className="flex justify-between text-amber-500/70 italic">
                         <span>Commission not set</span>
                         <span>—</span>
                       </div>
                     )}
                     {(staff.tipTotal || 0) > 0 && (
                       <div className="flex justify-between text-amber-400">
                         <span>+ Tips</span>
                         <span className="font-bold">{formatCurrency(staff.tipTotal)}</span>
                       </div>
                     )}
                     <div className="flex justify-between text-slate-400 border-t border-slate-700 pt-1.5">
                       <span className="font-bold">Gross</span>
                       <span className="font-bold text-white">{formatCurrency(staff.gross)}</span>
                     </div>
                     {staff.monthlyAdvances.length > 0 && staff.monthlyAdvances.map((adv: any, i: number) => (
                       <div key={i} className="flex justify-between text-red-400">
                         <span>- Advance {adv.date ? `(${new Date(adv.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })})` : `#${i + 1}`}{adv.reason ? ` — ${adv.reason}` : ''}</span>
                         <span className="font-bold">-{formatCurrency(adv.amount)}</span>
                       </div>
                     ))}
                     {staff.monthlyAdvanceTotal === 0 && (
                       <div className="flex justify-between text-slate-500 italic">
                         <span>No advances this month</span>
                         <span>₹0</span>
                       </div>
                     )}
                     {/* Attendance & Leave */}
                     {staff.eligibleDays > 0 && (
                       <div className="border-t border-slate-700 pt-1.5 mt-1 space-y-1">
                         <div className="flex justify-between text-slate-400 text-xs">
                           <span>Attendance: {staff.daysPresent}/{staff.eligibleDays} days{staff.joinedMidMonth ? ' (pro-rata)' : ''}</span>
                           <span>{staff.absentDays > 0 ? `${staff.absentDays} absent` : 'Perfect'}</span>
                         </div>
                         {/* Attendance bar */}
                         <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                           <div className={`h-full rounded-full ${staff.daysPresent >= staff.eligibleDays ? 'bg-emerald-500' : staff.absentDays > staff.allowedLeaves ? 'bg-red-500' : 'bg-amber-500'}`}
                             style={{ width: `${Math.min(100, (staff.daysPresent / staff.eligibleDays) * 100)}%` }} />
                         </div>
                         {staff.absentDays > 0 && staff.absentDays <= staff.allowedLeaves && (
                           <div className="flex justify-between text-amber-400 text-xs">
                             <span>{staff.absentDays} leave(s) — within allowed ({staff.allowedLeaves})</span>
                             <span>No deduction</span>
                           </div>
                         )}
                         {staff.deductibleLeaves > 0 && (() => {
                           const overriddenDays = leaveOverrides[staff.staffId] ?? staff.deductibleLeaves;
                           const effectiveDeduction = overriddenDays * staff.perDayRate;
                           const waived = staff.deductibleLeaves - overriddenDays;
                           return (
                             <div className="space-y-1">
                               <div className="flex justify-between items-center text-red-400">
                                 <span className="flex items-center gap-1">
                                   - Leave deduction ({overriddenDays} day{overriddenDays !== 1 ? 's' : ''} × {formatCurrency(staff.perDayRate)}/day)
                                   {isOwnerRole && (
                                     editingLeave === staff.staffId ? (
                                       <span className="inline-flex items-center gap-1 ml-1">
                                         <input type="number" min="0" max={staff.deductibleLeaves}
                                           value={overriddenDays}
                                           onChange={e => setLeaveOverrides(prev => ({ ...prev, [staff.staffId]: Math.max(0, Math.min(staff.deductibleLeaves, parseInt(e.target.value) || 0)) }))}
                                           className="w-10 bg-slate-900 border border-indigo-500 rounded px-1 py-0.5 text-xs text-white text-center"
                                           onClick={e => e.stopPropagation()}
                                         />
                                         <button onClick={(e) => {
                                           e.stopPropagation();
                                           const days = leaveOverrides[staff.staffId] ?? staff.deductibleLeaves;
                                           fetch('/api/salary-leave-overrides', {
                                             method: 'PUT',
                                             headers: { 'Content-Type': 'application/json' },
                                             body: JSON.stringify({
                                               businessId: currentUser.businessId,
                                               staffId: staff.staffId,
                                               storeId: staff.storeId || effectiveStoreId,
                                               periodMonth: salaryMonth,
                                               originalDeductibleDays: staff.deductibleLeaves,
                                               overriddenDays: days,
                                               overriddenBy: currentUser.id,
                                             }),
                                           }).catch(() => {});
                                           setEditingLeave(null);
                                         }} className="text-[10px] text-indigo-400 font-bold">OK</button>
                                       </span>
                                     ) : (
                                       <button onClick={(e) => { e.stopPropagation(); setEditingLeave(staff.staffId); }} className="ml-1">
                                         <Edit2 className="w-3 h-3 text-slate-500 hover:text-indigo-400" />
                                       </button>
                                     )
                                   )}
                                 </span>
                                 <span className="font-bold">-{formatCurrency(effectiveDeduction)}</span>
                               </div>
                               {waived > 0 && (
                                 <div className="flex justify-between text-emerald-400/70 text-xs">
                                   <span>{waived} day{waived > 1 ? 's' : ''} waived (good faith)</span>
                                   <span>+{formatCurrency(waived * staff.perDayRate)}</span>
                                 </div>
                               )}
                             </div>
                           );
                         })()}
                         {staff.joinedMidMonth && (
                           <div className="flex justify-between text-cyan-400 text-xs">
                             <span>Pro-rata: joined {new Date(staff.hireDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} ({staff.proRataDays} days)</span>
                             <span>Base: {formatCurrency(staff.effectiveBaseSalary)}</span>
                           </div>
                         )}
                       </div>
                     )}
                     {(() => {
                       const overriddenDays = leaveOverrides[staff.staffId] ?? staff.deductibleLeaves;
                       const savedAmount = (staff.deductibleLeaves - overriddenDays) * (staff.perDayRate || 0);
                       const adjustedNetPayout = staff.netPayout + savedAmount;
                       const paidSoFarTop = disbursedAmounts[staff.staffId] || 0;
                       const balanceDue = Math.max(0, adjustedNetPayout - paidSoFarTop);
                       return (
                     <div className={`flex justify-between items-center border-t border-slate-700 pt-1.5 mt-1 ${balanceDue <= 0 && paidSoFarTop > 0 ? 'text-slate-500' : 'text-emerald-400'}`}>
                       <span className="font-bold text-base">{paidSoFarTop > 0 ? 'Balance Due' : 'Balance Due'}{savedAmount > 0 ? ' (adjusted)' : ''}</span>
                       <div className="flex items-center gap-2">
                         <span className="font-black text-base">{formatCurrency(balanceDue)}</span>
                         {isOwnerRole && (() => {
                           const paidSoFar = disbursedAmounts[staff.staffId] || 0;
                           const remaining = Math.max(0, adjustedNetPayout - paidSoFar);
                           const fullyPaid = remaining <= 0;
                           const partiallyPaid = paidSoFar > 0 && !fullyPaid;

                           const doDisburse = async (amount: number) => {
                             setDisbursingStaff(staff.staffId);
                             try {
                               const [yr, mo] = salaryMonth.split('-').map(Number);
                               const periodStart = `${yr}-${String(mo).padStart(2, '0')}-01`;
                               const periodEnd = `${yr}-${String(mo).padStart(2, '0')}-${String(new Date(yr, mo, 0).getDate()).padStart(2, '0')}`;
                               const res = await fetch('/api/salary-disbursements', {
                                 method: 'POST',
                                 headers: { 'Content-Type': 'application/json' },
                                 body: JSON.stringify({
                                   businessId: currentUser.businessId,
                                   storeId: staff.storeId || effectiveStoreId,
                                   staffId: staff.staffId,
                                   staffName: staff.name,
                                   periodStart, periodEnd,
                                   grossSalary: staff.gross,
                                   totalAdvances: staff.monthlyAdvanceTotal,
                                   leaveDeductions: overriddenDays * (staff.perDayRate || 0),
                                   commissions: staff.commissionTotal,
                                   netPayout: amount,
                                   disbursedBy: currentUser.id,
                                 }),
                               });
                               if (res.ok) {
                                 const resData = await res.json();
                                 setDisbursedAmounts(prev => ({ ...prev, [staff.staffId]: (prev[staff.staffId] || 0) + amount }));
                                 setDisbursementRecords(prev => [...prev, {
                                   id: resData.data?.id || crypto.randomUUID(),
                                   staffId: staff.staffId,
                                   staffName: staff.name,
                                   netPayout: amount,
                                   paymentMethod: 'CASH',
                                   disbursedAt: new Date().toISOString(),
                                 }]);
                                 setPartialInputStaff(null); setPartialAmount('');
                                 toast.success('Disbursed', `${staff.name}: ${formatCurrency(amount)}`);
                               } else {
                                 const err = await res.json();
                                 toast.error('Error', err.message || 'Failed to disburse');
                               }
                             } catch { toast.error('Error', 'Failed to disburse'); }
                             finally { setDisbursingStaff(null); }
                           };

                           return fullyPaid ? (
                             <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold">Paid</span>
                           ) : partialInputStaff === staff.staffId ? (
                             <span className="inline-flex items-center gap-1" onClick={e => e.stopPropagation()}>
                               <span className="text-[9px] text-slate-400">₹</span>
                               <input type="number" autoFocus value={partialAmount}
                                 onChange={e => setPartialAmount(e.target.value)}
                                 placeholder={String(Math.round(remaining))}
                                 className="w-16 bg-slate-900 border border-indigo-500 rounded px-1 py-0.5 text-[10px] text-white text-center"
                                 onClick={e => e.stopPropagation()}
                                 onKeyDown={e => { if (e.key === 'Enter') { const amt = parseFloat(partialAmount) || remaining; if (amt > 0 && amt <= remaining) doDisburse(amt); } if (e.key === 'Escape') { setPartialInputStaff(null); setPartialAmount(''); } }}
                               />
                               <button disabled={disbursingStaff === staff.staffId}
                                 onClick={(e) => { e.stopPropagation(); const amt = parseFloat(partialAmount) || remaining; if (amt > 0 && amt <= remaining) doDisburse(amt); }}
                                 className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-600 text-white font-bold hover:bg-indigo-500 disabled:opacity-50">
                                 {disbursingStaff === staff.staffId ? '...' : 'Pay'}
                               </button>
                               <button onClick={(e) => { e.stopPropagation(); setPartialInputStaff(null); setPartialAmount(''); }}
                                 className="text-[9px] text-slate-500 hover:text-slate-300">✕</button>
                             </span>
                           ) : (
                             <div className="flex items-center gap-1.5">
                               {partiallyPaid && (
                                 <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold">
                                   {formatCurrency(paidSoFar)}/{formatCurrency(adjustedNetPayout)}
                                 </span>
                               )}
                               <button
                                 disabled={disbursingStaff === staff.staffId}
                                 onClick={(e) => { e.stopPropagation(); setPartialInputStaff(staff.staffId); setPartialAmount(''); }}
                                 className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-600 text-white font-bold hover:bg-indigo-500 disabled:opacity-50"
                               >
                                 {disbursingStaff === staff.staffId ? '...' : partiallyPaid ? 'Pay Balance' : 'Disburse'}
                               </button>
                             </div>
                           );
                         })()}
                       </div>
                     </div>
                       );
                     })()}
                   </div>
                 )}
                 {/* Disbursement Records for this staff */}
                 {(() => {
                   const staffDisbs = disbursementRecords.filter(d => d.staffId === staff.staffId);
                   if (staffDisbs.length === 0) return null;
                   return (
                     <div className="mt-2 pt-2 border-t border-slate-700/50 space-y-1">
                       <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Disbursement Records</p>
                       {staffDisbs.map((r: any) => (
                         <div key={r.id} className="flex items-center justify-between bg-emerald-500/5 border border-emerald-500/20 rounded-lg px-2.5 py-1.5">
                           <div>
                             <p className="text-xs font-semibold text-white">{staff.name}</p>
                             <p className="text-[10px] text-slate-500">{r.paymentMethod || 'CASH'} \u2022 {new Date(r.disbursedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                           </div>
                           <span className="text-sm font-black text-emerald-400">{formatCurrency(r.netPayout)}</span>
                         </div>
                       ))}
                     </div>
                   );
                 })()}
               </div>
             );
           };

           return (
             <div>
               {subTabBar}

               {/* Controls: Month picker + Search + View toggle + Store filter */}
               <div className="flex flex-wrap items-center gap-3 mb-4">
                 <div className="flex items-center gap-2 bg-slate-800 rounded-xl px-3 py-2">
                   <button onClick={handlePrevMonth} className="text-slate-400 hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
                   <span className="text-white font-bold text-sm min-w-[140px] text-center">{monthLabel}</span>
                   <button onClick={handleNextMonth} className="text-slate-400 hover:text-white"><ChevronRight className="w-4 h-4" /></button>
                 </div>
                 {isOwnerRole && (
                   <div className="flex bg-slate-800 rounded-xl p-1">
                     <button onClick={() => setSalaryViewMode('list')}
                       className={`p-2 rounded-lg transition-all ${salaryViewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                       <Grid2X2 className="w-4 h-4" />
                     </button>
                     <button onClick={() => setSalaryViewMode('miller')}
                       className={`p-2 rounded-lg transition-all ${salaryViewMode === 'miller' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                       <Columns3 className="w-4 h-4" />
                     </button>
                   </div>
                 )}
                 {isOwnerRole && salaryViewMode === 'list' && (
                   <select value={salaryStoreId || ''} onChange={e => setSalaryStoreId(e.target.value || null)}
                     className="bg-slate-800 text-white border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold">
                     <option value="">All Stores</option>
                     {stores.filter(s => s.isActive).map(s => (
                       <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.name}</option>
                     ))}
                   </select>
                 )}
                 {isOwnerRole && (
                   <button onClick={() => setShowSalarySettings(!showSalarySettings)}
                     className={`p-2 rounded-xl transition-all ${showSalarySettings ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                     <Lock className="w-4 h-4" />
                   </button>
                 )}
               </div>

               {/* Salary Settings Panel */}
               {showSalarySettings && isOwnerRole && (
                 <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-4 space-y-3">
                   <h3 className="text-sm font-bold text-white">Salary Settings</h3>
                   <div className="grid grid-cols-3 gap-3">
                     <div>
                       <label className="text-xs text-slate-400 block mb-1">Allowed Leaves/Month</label>
                       <input type="number" min="0" value={salarySettingsForm.allowedLeaves}
                         onChange={e => setSalarySettingsForm(p => ({...p, allowedLeaves: e.target.value}))}
                         className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm" />
                     </div>
                     <div>
                       <label className="text-xs text-slate-400 block mb-1">Calculation Basis (days)</label>
                       <input type="number" min="1" value={salarySettingsForm.basis}
                         onChange={e => setSalarySettingsForm(p => ({...p, basis: e.target.value}))}
                         className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm" />
                     </div>
                     <div>
                       <label className="text-xs text-slate-400 block mb-1">Pay Day (of month)</label>
                       <input type="number" min="1" max="28" value={salarySettingsForm.payDay}
                         onChange={e => setSalarySettingsForm(p => ({...p, payDay: e.target.value}))}
                         className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm" />
                     </div>
                   </div>
                   {/* Fiscal Period Configuration */}
                   <div className="border-t border-slate-700 pt-3 mt-3">
                     <label className="text-xs font-bold text-slate-300 block mb-2">Fiscal Period Type</label>
                     <div className="grid grid-cols-2 gap-2">
                       {([
                         ['monthly_calendar', 'Calendar Month', '1st - End of month'],
                         ['monthly_custom', 'Custom Monthly', `${salarySettingsForm.fiscalStartDay || '8'}th - ${Math.max(1, parseInt(salarySettingsForm.fiscalStartDay || '8') - 1)}th`],
                         ['weekly', 'Weekly', '7-day periods'],
                         ['biweekly', 'Bi-Weekly', '14-day periods'],
                       ] as [string, string, string][]).map(([val, label, desc]) => (
                         <button key={val}
                           onClick={() => setSalarySettingsForm(p => ({ ...p, fiscalType: val }))}
                           className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                             salarySettingsForm.fiscalType === val
                               ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-400'
                               : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600'
                           }`}>
                           <span className="font-bold block">{label}</span>
                           <span className="text-[10px] opacity-70">{desc}</span>
                         </button>
                       ))}
                     </div>
                     {salarySettingsForm.fiscalType === 'monthly_custom' && (
                       <div className="mt-2">
                         <label className="text-xs text-slate-400 block mb-1">Period Start Day</label>
                         <input type="number" min="1" max="28" value={salarySettingsForm.fiscalStartDay}
                           onChange={e => setSalarySettingsForm(p => ({ ...p, fiscalStartDay: e.target.value }))}
                           className="w-24 bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm" />
                         <span className="text-[10px] text-slate-500 ml-2">e.g., 8 means 8th to 7th of next month</span>
                       </div>
                     )}
                   </div>

                   <button onClick={async () => {
                     try {
                       const res = await fetch('/api/salary-settings', {
                         method: 'PUT', headers: { 'Content-Type': 'application/json' },
                         body: JSON.stringify({
                           businessId: currentUser.businessId,
                           allowedLeavesPerMonth: parseInt(salarySettingsForm.allowedLeaves) || 1,
                           leaveCalculationBasis: parseInt(salarySettingsForm.basis) || 30,
                           salaryPayDay: parseInt(salarySettingsForm.payDay) || 8,
                           fiscalPeriodType: salarySettingsForm.fiscalType || 'monthly_calendar',
                           fiscalPeriodStartDay: parseInt(salarySettingsForm.fiscalStartDay) || 1,
                         })
                       });
                       if (res.ok) { toast.success('Saved', 'Salary & fiscal settings updated'); setShowSalarySettings(false); }
                     } catch { toast.error('Error', 'Failed to save'); }
                   }} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-bold">
                     Save Settings
                   </button>
                   <p className="text-xs text-slate-500">Pay day: {salarySettingsForm.payDay}th of next month • Per-day rate: Base Salary ÷ {salarySettingsForm.basis}</p>
                 </div>
               )}

               {/* Search */}
               <div className="relative mb-4">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                 <input type="text" value={salarySearch} onChange={e => setSalarySearch(e.target.value)}
                   placeholder="Search employee..." className="w-full bg-slate-800 text-white border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500" />
               </div>

               {/* Summary bar */}
               {(() => {
                 const disbursedTotal = visibleData.reduce((sum, s) => sum + (disbursedAmounts[s.staffId] || 0), 0);
                 const remainingTotal = totalNet - disbursedTotal;
                 const paidCount = visibleData.filter(s => (disbursedAmounts[s.staffId] || 0) >= s.netPayout && s.netPayout > 0).length;
                 return (
                   <>
                     <div className="grid grid-cols-3 gap-3 mb-2">
                       <div className="bg-slate-800 rounded-xl p-3 text-center">
                         <p className="text-[10px] font-bold text-slate-500 uppercase">Gross</p>
                         <p className="text-lg font-black text-white">{formatCurrency(totalGross)}</p>
                       </div>
                       <div className="bg-slate-800 rounded-xl p-3 text-center">
                         <p className="text-[10px] font-bold text-slate-500 uppercase">Advances</p>
                         <p className="text-lg font-black text-red-400">-{formatCurrency(totalAdvances)}</p>
                       </div>
                       <div className="bg-slate-800 rounded-xl p-3 text-center">
                         <p className="text-[10px] font-bold text-slate-500 uppercase">Balance Due</p>
                         <p className="text-lg font-black text-emerald-400">{formatCurrency(totalNet)}</p>
                       </div>
                     </div>
                     {paidCount > 0 && (
                       <div className="grid grid-cols-2 gap-3 mb-4">
                         <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5 text-center">
                           <p className="text-[10px] font-bold text-emerald-400/70 uppercase">Paid ({paidCount})</p>
                           <p className="text-base font-black text-emerald-400">{formatCurrency(disbursedTotal)}</p>
                         </div>
                         <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2.5 text-center">
                           <p className="text-[10px] font-bold text-amber-400/70 uppercase">Remaining ({visibleData.length - paidCount})</p>
                           <p className="text-base font-black text-amber-400">{formatCurrency(remainingTotal)}</p>
                         </div>
                       </div>
                     )}
                   </>
                 );
               })()}

               {/* Disburse All button */}
               {(() => {
                 const unpaidStaff = visibleData.filter(s => {
                   const paid = disbursedAmounts[s.staffId] || 0;
                   return s.netPayout > 0 && paid < s.netPayout;
                 });
                 const remainingBulkTotal = unpaidStaff.reduce((sum, s) => sum + Math.max(0, s.netPayout - (disbursedAmounts[s.staffId] || 0)), 0);
                 const allPaid = unpaidStaff.length === 0 && visibleData.length > 0;

                 return isOwnerRole && visibleData.length > 0 && (
                   allPaid ? (
                     <div className="mb-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                       <span className="text-sm font-bold text-emerald-400">All salaries disbursed for this period</span>
                     </div>
                   ) : unpaidStaff.length > 0 ? (
                     <button
                       disabled={disbursingStaff === 'bulk'}
                       onClick={async () => {
                         if (!confirm(`Disburse remaining salary for ${unpaidStaff.length} staff members? Total: ${formatCurrency(remainingBulkTotal)}`)) return;
                         setDisbursingStaff('bulk');
                         try {
                           const [yr, mo] = salaryMonth.split('-').map(Number);
                           const periodStart = `${yr}-${String(mo).padStart(2, '0')}-01`;
                           const periodEnd = `${yr}-${String(mo).padStart(2, '0')}-${String(new Date(yr, mo, 0).getDate()).padStart(2, '0')}`;
                           const res = await fetch('/api/salary-disbursements/bulk', {
                             method: 'POST',
                             headers: { 'Content-Type': 'application/json' },
                             body: JSON.stringify({
                               businessId: currentUser.businessId,
                               periodStart, periodEnd,
                               disbursedBy: currentUser.id,
                               disbursements: unpaidStaff.map(s => ({
                                 staffId: s.staffId, storeId: s.storeId || effectiveStoreId, staffName: s.name,
                                 grossSalary: s.gross, totalAdvances: s.monthlyAdvanceTotal,
                                 leaveDeductions: s.leaveDeduction, commissions: s.commissionTotal,
                                 netPayout: Math.max(0, s.netPayout - (disbursedAmounts[s.staffId] || 0)),
                               })),
                             }),
                           });
                           if (res.ok) {
                             const result = await res.json();
                             const updated = { ...disbursedAmounts };
                             for (const s of unpaidStaff) updated[s.staffId] = s.netPayout;
                             setDisbursedAmounts(updated);
                             toast.success('All Salaries Disbursed', `${result.data?.disbursedCount || unpaidStaff.length} staff • ${formatCurrency(result.data?.totalAmount || remainingBulkTotal)}`);
                           }
                         } catch { toast.error('Error', 'Failed to disburse'); }
                         finally { setDisbursingStaff(null); }
                       }}
                       className="w-full mb-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-50 transition-colors"
                     >
                       {disbursingStaff === 'bulk' ? 'Disbursing...' : `Disburse All (${unpaidStaff.length} staff • ${formatCurrency(remainingBulkTotal)})`}
                     </button>
                   ) : null
                 );
               })()}

               {salaryLoading ? (
                 <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
               ) : visibleData.length === 0 ? (
                 <div className="text-center py-12 text-slate-500">No staff found for this period</div>
               ) : salaryViewMode === 'list' ? (
                 /* LIST VIEW — collapsible cards */
                 <div className="space-y-2">
                   {visibleData.map(staff => renderSalaryCard(staff))}
                 </div>
               ) : (
                 /* MILLER VIEW — Store column → Staff cards */
                 <div className="flex gap-3 min-h-[400px]">
                   {/* Store column */}
                   <div className="w-1/3 min-w-[140px] space-y-1 overflow-y-auto">
                     {Array.from(storeGroups.entries()).map(([storeId, group]) => {
                       const storeTotal = group.staff.reduce((s, d) => s + d.netPayout, 0);
                       return (
                         <button key={storeId}
                           onClick={() => setSalaryMillerStoreId(storeId === salaryMillerStoreId ? null : storeId)}
                           className={`w-full text-left p-3 rounded-xl transition-all ${
                             salaryMillerStoreId === storeId
                               ? 'bg-indigo-600 text-white'
                               : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                           }`}>
                           <div className="flex items-center gap-2">
                             <Building2 className="w-4 h-4 shrink-0" />
                             <span className="font-bold text-sm truncate">{group.storeName}</span>
                           </div>
                           <div className="flex justify-between mt-1 text-xs">
                             <span className={salaryMillerStoreId === storeId ? 'text-indigo-200' : 'text-slate-500'}>{group.staff.length} staff</span>
                             <span className={salaryMillerStoreId === storeId ? 'text-indigo-200 font-bold' : 'text-emerald-400 font-bold'}>{formatCurrency(storeTotal)}</span>
                           </div>
                         </button>
                       );
                     })}
                   </div>
                   {/* Staff cards column */}
                   <div className="flex-1 space-y-2 overflow-y-auto">
                     {salaryMillerStoreId && storeGroups.has(salaryMillerStoreId) ? (
                       storeGroups.get(salaryMillerStoreId)!.staff.map(staff => renderSalaryCard(staff, true))
                     ) : (
                       <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                         <div className="text-center">
                           <Building2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                           <p>Select a store</p>
                         </div>
                       </div>
                     )}
                   </div>
                 </div>
               )}
             </div>
           );
         }

         // --- ADVANCES VIEW (existing) ---
         // Helper to render a single advance card (reused in grid and hierarchy views)
         const renderAdvanceCard = (req: CashRequest, compact?: boolean) => {
            const isHighValue = req.amount > highValueAdvanceThreshold;
            const isOwnerRequest = req.requesterRole?.toUpperCase() === 'OWNER';
            const isManagerRequest = req.requesterRole?.toUpperCase() === 'MANAGER';
            const isSelfRequest = req.requesterId === currentUser.id ||
                                 req.requesterId === currentUser.staffId ||
                                 (req.requesterName && currentUser.name && req.requesterName.toLowerCase() === currentUser.name.toLowerCase());

            // Tiered approval: under cash_advance_limit (2000) → store manager approves; above → owner approves
            // Find the store manager for this request's store
            const reqStoreManagers = staff.filter(s =>
              (s.storeId === req.storeId || (s as any).managedStores?.some((ms: any) => ms.storeId === req.storeId)) &&
              (s.isManager || s.role === 'Manager' || s.roles?.includes('Manager'))
            );
            const storeManagerName = reqStoreManagers.length > 0 ? reqStoreManagers[0].name : 'Manager';
            // Check if requester is the store manager (even if their designation says "Barber" etc.)
            const isRequesterTheManager = reqStoreManagers.some(m => m.id === req.requesterId || m.staffId === req.requesterId);
            // Get the requester's cash advance limit (default 2000)
            const requesterStaff = staff.find(s => s.id === req.requesterId || s.staffId === req.requesterId);
            const advanceLimit = requesterStaff?.cashAdvanceLimit || 2000;
            const isUnderLimit = isOwnerRequest ? true : req.amount < advanceLimit;

            // Under limit: manager approves, owner sees "Pending with Manager"
            // Over limit or high value or manager/requester-is-manager request: owner approves
            const canApproveRole = isUnderLimit && !isManagerRequest && !isRequesterTheManager
              ? (canApproveAdvances && !isOwner) || (isOwner && reqStoreManagers.length === 0) // manager approves; owner only if no manager exists
              : isOwner || (canApproveAdvances && !isHighValue && !isManagerRequest && !isRequesterTheManager); // owner approves
            const canApprove = canApproveRole && (!isSelfRequest || isOnlyApprover);

            return (
               <div key={req.id} className={`bg-slate-800 border border-slate-700 rounded-2xl p-4 flex flex-col gap-3 ${compact ? '' : ''}`}>
                  <div className="flex justify-between items-start">
                     <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white">{req.requesterName}</h4>
                          <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded uppercase">{req.requesterRole}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{new Date(req.requestDate).toLocaleDateString()}</p>
                     </div>
                     <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                        req.status === 'APPROVED' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                        req.status === 'REJECTED' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                        'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
                     }`}>
                        {req.status}
                     </span>
                  </div>

                  <div className="bg-slate-900/50 p-3 rounded-xl">
                     <p className="text-2xl font-black text-white">{formatCurrency(req.amount)}</p>
                     <p className="text-sm text-slate-400 mt-1">"{req.reason}"</p>
                  </div>

                  {req.status === 'PENDING' && (canApproveAdvances || isOwner) ? (
                     <div className="mt-auto pt-3 flex gap-2">
                        <button
                              onClick={() => onProcessRequest(req.id, 'REJECTED')}
                              className="flex-1 py-2 bg-slate-700 hover:bg-red-500/20 hover:text-red-400 text-slate-300 rounded-xl font-bold text-xs"
                           >
                              {t('advances.reject')}
                           </button>
                        {canApprove ? (
                           <button
                              onClick={() => onProcessRequest(req.id, 'APPROVED')}
                              className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg"
                           >
                              {t('advances.approve')}
                           </button>
                        ) : isSelfRequest && !isOnlyApprover ? (
                           <div className="flex-1 py-2 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 cursor-not-allowed">
                              <AlertCircle className="w-3 h-3" /> {t('advances.cannotSelfApprove')}
                           </div>
                        ) : isOwner && isUnderLimit && !isManagerRequest && !isRequesterTheManager ? (
                           <div className="flex-1 py-2 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 cursor-not-allowed">
                              <AlertCircle className="w-3 h-3" /> Pending with {storeManagerName}
                           </div>
                        ) : (
                           <div className="flex-1 py-2 bg-slate-700/30 border border-slate-700 text-slate-500 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 cursor-not-allowed">
                              <AlertCircle className="w-3 h-3" /> {t('advances.ownerOnly')}
                           </div>
                        )}
                     </div>
                  ) : req.status === 'PENDING' ? (
                     <div className="mt-auto pt-2 text-xs text-slate-500 text-right">
                        {t('advances.pendingWith', { role: (isHighValue || isManagerRequest || !isUnderLimit || (isSelfRequest && reqStoreManagers.some(m => m.id === req.requesterId || m.staffId === req.requesterId))) && !isOwnerRequest ? 'Owner' : storeManagerName })}
                     </div>
                  ) : (
                     <div className="mt-auto pt-2 text-xs text-slate-500 text-right">
                        {t('advances.processedBy', { name: (req as any).processedByName || req.processedBy })}
                     </div>
                  )}
               </div>
            );
         };

         return (
         <div className="space-y-6">
            {subTabBar}
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
               <div className="text-center sm:text-left">
                  <h3 className="text-xl font-bold text-white">{t('advances.title')}</h3>
                  <p className="text-slate-400 text-sm">{t('advances.subtitle')}</p>
               </div>
               <div className="flex items-center justify-center sm:justify-end gap-2">
                  {(isOwner || isManager) && (
                    <button onClick={() => setIsOwnerCashInOpen(true)} className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 sm:px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg text-sm sm:text-base">
                      <ArrowDownCircle className="w-5 h-5" /> Owner Cash-In
                    </button>
                  )}
                  <button onClick={() => setIsRequestModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 sm:px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg text-sm sm:text-base">
                    <HandCoins className="w-5 h-5" /> {t('advances.requestAdvance')}
                  </button>
               </div>
            </div>

            {/* Filter bar */}
            <div className="flex flex-col sm:flex-row gap-3">
               <div className="relative flex-1">
                  <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                  <input
                     type="text"
                     placeholder={t('advances.searchPlaceholder', 'Search by name or reason...')}
                     value={advanceSearchQuery}
                     onChange={(e) => setAdvanceSearchQuery(e.target.value)}
                     className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-white focus:border-indigo-500 outline-none"
                  />
               </div>
               {/* Status filter pills */}
               <div className="flex gap-1.5 flex-wrap sm:flex-nowrap">
                  {(['all', 'PENDING', 'APPROVED', 'REJECTED'] as const).map(status => (
                     <button
                        key={status}
                        onClick={() => setAdvanceStatusFilter(status)}
                        className={`px-3 py-2.5 rounded-2xl text-sm font-medium transition-all whitespace-nowrap ${
                           advanceStatusFilter === status
                              ? status === 'PENDING' ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-400'
                              : status === 'APPROVED' ? 'bg-green-500/20 border border-green-500/50 text-green-400'
                              : status === 'REJECTED' ? 'bg-red-500/20 border border-red-500/50 text-red-400'
                              : 'bg-indigo-600 text-white border border-indigo-500'
                              : 'bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600'
                        }`}
                     >
                        {status === 'all' ? t('common:all', 'All') : status.charAt(0) + status.slice(1).toLowerCase()}
                     </button>
                  ))}
               </div>
               {/* View mode toggle */}
               <div className="flex bg-slate-800 border border-slate-700 rounded-2xl p-1 sm:ml-auto self-stretch sm:self-auto">
                  <button
                     onClick={() => setAdvanceViewMode('grid')}
                     className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 sm:flex-initial ${
                        advanceViewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'
                     }`}
                  >
                     <Grid2X2 className="w-4 h-4" />
                     {t('common:grid', 'Grid')}
                  </button>
                  <button
                     onClick={() => setAdvanceViewMode('hierarchy')}
                     className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 sm:flex-initial ${
                        advanceViewMode === 'hierarchy' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'
                     }`}
                  >
                     <Columns3 className="w-4 h-4" />
                     {t('common:hierarchy', 'Hierarchy')}
                  </button>
               </div>
            </div>

            {/* Content */}
            {filteredAdvances.length === 0 ? (
               <div className="text-center py-10 text-slate-500 bg-slate-800/30 rounded-2xl border border-dashed border-slate-700">
                  <HandCoins className="w-10 h-10 mx-auto mb-3 opacity-50" />
                  <p>{t('advances.noRequests')}</p>
               </div>
            ) : advanceViewMode === 'grid' ? (
               /* ─── Grid View: grouped by store ─── */
               <div className="space-y-6">
                  {advancesByStore.map(group => (
                     <div key={group.storeId}>
                        <div className="flex items-center gap-2 mb-3">
                           <Building2 className="w-4 h-4 text-indigo-400" />
                           <h3 className="text-white font-bold text-sm">{group.storeName}</h3>
                           <span className="text-slate-500 text-xs">({group.requests.length})</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                           {group.requests.map(req => renderAdvanceCard(req))}
                        </div>
                     </div>
                  ))}
               </div>
            ) : (
               /* ─── Hierarchy View: Miller Columns ─── */
               <>
                  {/* Desktop: 3-column layout */}
                  <div className="hidden md:grid grid-cols-[260px_300px_1fr] gap-0 bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden" style={{ minHeight: '500px' }}>
                     {/* Column 1: Stores */}
                     <div className="border-r border-slate-700 overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('common:stores', 'Stores')}</span>
                        </div>
                        {advancesByStore.map(group => {
                           const totalAmount = group.requests.reduce((s, r) => s + r.amount, 0);
                           return (
                              <button
                                 key={group.storeId}
                                 onClick={() => { setAdvMillerSelectedStoreId(group.storeId); setAdvMillerSelectedStaff(null); }}
                                 className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${
                                    advMillerSelectedStoreId === group.storeId
                                       ? 'bg-indigo-600/20 text-white'
                                       : 'text-slate-300 hover:bg-slate-700/50'
                                 }`}
                              >
                                 <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
                                 <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium truncate">{group.storeName}</p>
                                    <p className="text-xs text-slate-500">{group.requests.length} advances &middot; {formatCurrency(totalAmount)}</p>
                                 </div>
                                 <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                              </button>
                           );
                        })}
                     </div>

                     {/* Column 2: Staff in selected store */}
                     <div className="border-r border-slate-700 overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('common:staff', 'Staff')}</span>
                        </div>
                        {advMillerSelectedStoreId ? (
                           advMillerStaffList.length > 0 ? (
                              advMillerStaffList.map(member => (
                                 <button
                                    key={member.id}
                                    onClick={() => setAdvMillerSelectedStaff(member.id)}
                                    className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${
                                       advMillerSelectedStaff === member.id
                                          ? 'bg-indigo-600/20 text-white'
                                          : 'text-slate-300 hover:bg-slate-700/50'
                                    }`}
                                 >
                                    <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                                       <User className="w-4 h-4 text-slate-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                       <div className="flex items-center gap-1.5">
                                          <p className="text-sm font-medium truncate">{member.name}</p>
                                          <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded uppercase">{member.role}</span>
                                       </div>
                                       <p className="text-xs text-slate-500">
                                          {member.pendingCount > 0 && <span className="text-yellow-500">{member.pendingCount} pending</span>}
                                          {member.pendingCount > 0 && ' · '}
                                          {formatCurrency(member.totalAmount)}
                                       </p>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                                 </button>
                              ))
                           ) : (
                              <div className="p-4 text-center text-slate-500 text-sm">{t('advances.noRequests')}</div>
                           )
                        ) : (
                           <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                              <p>{t('common:selectStore', 'Select a store')}</p>
                           </div>
                        )}
                     </div>

                     {/* Column 3: Advances for selected staff */}
                     <div className="overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('advances.title')}</span>
                        </div>
                        {advMillerSelectedStaff ? (
                           advMillerSelectedStaffRequests.length > 0 ? (
                              <div className="p-3 space-y-3">
                                 {advMillerSelectedStaffRequests.map(req => renderAdvanceCard(req, true))}
                              </div>
                           ) : (
                              <div className="p-4 text-center text-slate-500 text-sm">{t('advances.noRequests')}</div>
                           )
                        ) : (
                           <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                              <p>{t('common:selectStaff', 'Select a staff member')}</p>
                           </div>
                        )}
                     </div>
                  </div>

                  {/* Mobile: single column at a time */}
                  <div className="md:hidden">
                     {advMillerMobileColumn === 'stores' && (
                        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                           <div className="px-4 py-3 border-b border-slate-700">
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('common:stores', 'Stores')}</span>
                           </div>
                           {advancesByStore.map(group => {
                              const totalAmount = group.requests.reduce((s, r) => s + r.amount, 0);
                              return (
                                 <button
                                    key={group.storeId}
                                    onClick={() => { setAdvMillerSelectedStoreId(group.storeId); setAdvMillerSelectedStaff(null); setAdvMillerMobileColumn('staff'); }}
                                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-slate-300 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
                                 >
                                    <Building2 className="w-4 h-4 text-slate-400" />
                                    <div className="flex-1 min-w-0">
                                       <p className="text-sm font-medium">{group.storeName}</p>
                                       <p className="text-xs text-slate-500">{group.requests.length} advances &middot; {formatCurrency(totalAmount)}</p>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-500" />
                                 </button>
                              );
                           })}
                        </div>
                     )}

                     {advMillerMobileColumn === 'staff' && (
                        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                           <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-2">
                              <button onClick={() => setAdvMillerMobileColumn('stores')} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
                                 <ArrowLeft className="w-4 h-4 text-slate-400" />
                              </button>
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                 {advancesByStore.find(g => g.storeId === advMillerSelectedStoreId)?.storeName || t('common:staff', 'Staff')}
                              </span>
                           </div>
                           {advMillerStaffList.map(member => (
                              <button
                                 key={member.id}
                                 onClick={() => { setAdvMillerSelectedStaff(member.id); setAdvMillerMobileColumn('detail'); }}
                                 className="w-full flex items-center gap-3 px-4 py-3 text-left text-slate-300 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
                              >
                                 <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                                    <User className="w-4 h-4 text-slate-400" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                       <p className="text-sm font-medium">{member.name}</p>
                                       <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded uppercase">{member.role}</span>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                       {member.pendingCount > 0 && <span className="text-yellow-500">{member.pendingCount} pending</span>}
                                       {member.pendingCount > 0 && ' · '}
                                       {formatCurrency(member.totalAmount)}
                                    </p>
                                 </div>
                                 <ChevronRight className="w-4 h-4 text-slate-500" />
                              </button>
                           ))}
                        </div>
                     )}

                     {advMillerMobileColumn === 'detail' && advMillerSelectedStaff && (
                        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                           <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-2">
                              <button onClick={() => setAdvMillerMobileColumn('staff')} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
                                 <ArrowLeft className="w-4 h-4 text-slate-400" />
                              </button>
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                 {advMillerStaffList.find(m => m.id === advMillerSelectedStaff)?.name || t('advances.title')}
                              </span>
                           </div>
                           <div className="p-3 space-y-3">
                              {advMillerSelectedStaffRequests.map(req => renderAdvanceCard(req, true))}
                           </div>
                        </div>
                     )}
                  </div>
               </>
            )}
         </div>
         );
      })()}

      {/* 3. EXPENSES TAB */}
      {activeTab === 'expenses' && (() => {
         // Helper to render a single expense card
         const renderExpenseCard = (op: CashOp) => (
            <div key={op.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-4 flex flex-col gap-3">
               <div className="flex justify-between items-start">
                  <div>
                     <div className="flex items-center gap-2">
                        <h4 className="text-sm font-semibold text-white">{op.categoryName || op.category}</h4>
                        {op.subCategoryName && <span className="text-[11px] text-slate-400">/ {op.subCategoryName}</span>}
                        <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold border ${
                           op.type === 'IN' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>{op.type === 'IN' ? 'Cash In' : 'Expense'}</span>
                     </div>
                     <p className="text-[11px] text-slate-500 mt-0.5">{new Date(op.createdAt || op.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: tz })} {new Date(op.createdAt || op.date).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', timeZone: tz})}</p>
                  </div>
                  <p className={`text-base font-bold ${op.type === 'IN' ? 'text-green-400' : 'text-red-400'}`}>
                     {op.type === 'IN' ? '+' : '-'}{formatCurrency(op.amount)}
                  </p>
               </div>
               {op.description && (
                  <div className="bg-slate-900/50 p-3 rounded-xl">
                     <p className="text-sm text-slate-400">"{op.description}"</p>
                  </div>
               )}
               <div className="mt-auto pt-1 text-xs text-slate-500 flex justify-between items-center">
                  <span>{t('expenses.by')}: {op.performedBy}</span>
                  {isOwner && isEditableDate && (
                     <div className="flex items-center gap-1">
                        {onEditOp && (
                           <button
                              onClick={() => {
                                 setEditingOp(op);
                                 setEditForm({
                                    categoryId: op.categoryId || '',
                                    subCategoryId: op.subCategoryId || '',
                                    description: op.description || ''
                                 });
                              }}
                              className="text-slate-500 hover:text-indigo-400 transition-colors p-1"
                              title="Edit expense"
                           >
                              <Edit2 className="w-3.5 h-3.5" />
                           </button>
                        )}
                        <button
                           onClick={() => setDeletingOpId(op.id)}
                           className="text-slate-500 hover:text-red-400 transition-colors p-1"
                           title="Delete expense"
                        >
                           <Trash2 className="w-3.5 h-3.5" />
                        </button>
                     </div>
                  )}
               </div>
            </div>
         );

         return (
         <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
               <div>
                  <h3 className="text-xl font-bold text-white">{t('expenses.title')}</h3>
                  <p className="text-slate-400 text-sm">{t('expenses.subtitle')}</p>
               </div>
               <button onClick={() => setIsOpModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg">
                  <Plus className="w-5 h-5" /> {t('expenses.addTransaction')}
               </button>
            </div>

            {/* Filter bar */}
            <div className="flex flex-col sm:flex-row gap-3">
               <div className="relative flex-1">
                  <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                  <input
                     type="text"
                     placeholder={t('expenses.searchPlaceholder', 'Search by category, description, or person...')}
                     value={expenseSearchQuery}
                     onChange={(e) => setExpenseSearchQuery(e.target.value)}
                     className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-white focus:border-indigo-500 outline-none"
                  />
               </div>
               {/* Type filter pills */}
               <div className="flex gap-1.5 flex-wrap sm:flex-nowrap">
                  {(['all', 'OUT', 'IN'] as const).map(typ => (
                     <button
                        key={typ}
                        onClick={() => setExpenseTypeFilter(typ)}
                        className={`px-3 py-2.5 rounded-2xl text-sm font-medium transition-all whitespace-nowrap ${
                           expenseTypeFilter === typ
                              ? typ === 'OUT' ? 'bg-red-500/20 border border-red-500/50 text-red-400'
                              : typ === 'IN' ? 'bg-green-500/20 border border-green-500/50 text-green-400'
                              : 'bg-indigo-600 text-white border border-indigo-500'
                              : 'bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600'
                        }`}
                     >
                        {typ === 'all' ? t('common:all', 'All') : typ === 'OUT' ? t('expenses.expenseLabel', 'Expenses') : t('expenses.cashInLabel', 'Cash In')}
                     </button>
                  ))}
               </div>
               {/* View mode toggle */}
               <div className="flex bg-slate-800 border border-slate-700 rounded-2xl p-1 sm:ml-auto self-stretch sm:self-auto">
                  <button
                     onClick={() => setExpenseViewMode('grid')}
                     className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 sm:flex-initial ${
                        expenseViewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'
                     }`}
                  >
                     <Grid2X2 className="w-4 h-4" />
                     {t('common:grid', 'Grid')}
                  </button>
                  <button
                     onClick={() => setExpenseViewMode('hierarchy')}
                     className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 sm:flex-initial ${
                        expenseViewMode === 'hierarchy' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'
                     }`}
                  >
                     <Columns3 className="w-4 h-4" />
                     {t('common:hierarchy', 'Hierarchy')}
                  </button>
               </div>
            </div>

            {/* Content */}
            {filteredExpenses.length === 0 ? (
               <div className="text-center py-10 text-slate-500 bg-slate-800/30 rounded-2xl border border-dashed border-slate-700">
                  <Banknote className="w-10 h-10 mx-auto mb-3 opacity-50" />
                  <p>{t('expenses.noOperations')}</p>
               </div>
            ) : expenseViewMode === 'grid' ? (
               /* ─── Grid View: grouped by store ─── */
               <div className="space-y-6">
                  {expensesByStore.map(group => (
                     <div key={group.storeId}>
                        <div className="flex items-center gap-2 mb-3">
                           <Building2 className="w-4 h-4 text-indigo-400" />
                           <h3 className="text-white font-bold text-sm">{group.storeName}</h3>
                           <span className="text-slate-500 text-xs">({group.ops.length})</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                           {group.ops.map(op => renderExpenseCard(op))}
                        </div>
                     </div>
                  ))}
               </div>
            ) : (
               /* ─── Hierarchy View: Miller Columns (Store > Category > Expenses) ─── */
               <>
                  {/* Desktop: 3-column layout */}
                  <div className="hidden md:grid grid-cols-[260px_300px_1fr] gap-0 bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden" style={{ minHeight: '500px' }}>
                     {/* Column 1: Stores */}
                     <div className="border-r border-slate-700 overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('common:stores', 'Stores')}</span>
                        </div>
                        {expensesByStore.map(group => {
                           const totalOut = group.ops.filter(o => o.type === 'OUT').reduce((s, o) => s + o.amount, 0);
                           const totalIn = group.ops.filter(o => o.type === 'IN').reduce((s, o) => s + o.amount, 0);
                           return (
                              <button
                                 key={group.storeId}
                                 onClick={() => { setExpMillerSelectedStoreId(group.storeId); setExpMillerSelectedCategory(null); }}
                                 className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${
                                    expMillerSelectedStoreId === group.storeId
                                       ? 'bg-indigo-600/20 text-white'
                                       : 'text-slate-300 hover:bg-slate-700/50'
                                 }`}
                              >
                                 <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
                                 <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium truncate">{group.storeName}</p>
                                    <p className="text-xs text-slate-500">
                                       {group.ops.length} items
                                       {totalOut > 0 && <span className="text-red-400"> &middot; -{formatCurrency(totalOut)}</span>}
                                       {totalIn > 0 && <span className="text-green-400"> &middot; +{formatCurrency(totalIn)}</span>}
                                    </p>
                                 </div>
                                 <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                              </button>
                           );
                        })}
                     </div>

                     {/* Column 2: Categories in selected store */}
                     <div className="border-r border-slate-700 overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('expenses.category', 'Categories')}</span>
                        </div>
                        {expMillerSelectedStoreId ? (
                           expMillerCategoryList.length > 0 ? (
                              expMillerCategoryList.map(cat => (
                                 <button
                                    key={cat.category}
                                    onClick={() => setExpMillerSelectedCategory(cat.category)}
                                    className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${
                                       expMillerSelectedCategory === cat.category
                                          ? 'bg-indigo-600/20 text-white'
                                          : 'text-slate-300 hover:bg-slate-700/50'
                                    }`}
                                 >
                                    <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                                       <Banknote className="w-4 h-4 text-slate-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                       <p className="text-sm font-medium truncate">{cat.category}</p>
                                       <p className="text-xs text-slate-500">
                                          {cat.count} items
                                          {cat.totalOut > 0 && <span className="text-red-400"> &middot; -{formatCurrency(cat.totalOut)}</span>}
                                          {cat.totalIn > 0 && <span className="text-green-400"> &middot; +{formatCurrency(cat.totalIn)}</span>}
                                       </p>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                                 </button>
                              ))
                           ) : (
                              <div className="p-4 text-center text-slate-500 text-sm">{t('expenses.noOperations')}</div>
                           )
                        ) : (
                           <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                              <p>{t('common:selectStore', 'Select a store')}</p>
                           </div>
                        )}
                     </div>

                     {/* Column 3: Expenses for selected category */}
                     <div className="overflow-y-auto">
                        <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('expenses.title')}</span>
                        </div>
                        {expMillerSelectedCategory ? (
                           expMillerSelectedCategoryOps.length > 0 ? (
                              <div className="p-3 space-y-3">
                                 {expMillerSelectedCategoryOps.map(op => renderExpenseCard(op))}
                              </div>
                           ) : (
                              <div className="p-4 text-center text-slate-500 text-sm">{t('expenses.noOperations')}</div>
                           )
                        ) : (
                           <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                              <p>{t('expenses.selectCategory', 'Select a category')}</p>
                           </div>
                        )}
                     </div>
                  </div>

                  {/* Mobile: single column at a time */}
                  <div className="md:hidden">
                     {expMillerMobileColumn === 'stores' && (
                        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                           <div className="px-4 py-3 border-b border-slate-700">
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('common:stores', 'Stores')}</span>
                           </div>
                           {expensesByStore.map(group => {
                              const totalOut = group.ops.filter(o => o.type === 'OUT').reduce((s, o) => s + o.amount, 0);
                              const totalIn = group.ops.filter(o => o.type === 'IN').reduce((s, o) => s + o.amount, 0);
                              return (
                                 <button
                                    key={group.storeId}
                                    onClick={() => { setExpMillerSelectedStoreId(group.storeId); setExpMillerSelectedCategory(null); setExpMillerMobileColumn('categories'); }}
                                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-slate-300 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
                                 >
                                    <Building2 className="w-4 h-4 text-slate-400" />
                                    <div className="flex-1 min-w-0">
                                       <p className="text-sm font-medium">{group.storeName}</p>
                                       <p className="text-xs text-slate-500">
                                          {group.ops.length} items
                                          {totalOut > 0 && <span className="text-red-400"> &middot; -{formatCurrency(totalOut)}</span>}
                                          {totalIn > 0 && <span className="text-green-400"> &middot; +{formatCurrency(totalIn)}</span>}
                                       </p>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-500" />
                                 </button>
                              );
                           })}
                        </div>
                     )}

                     {expMillerMobileColumn === 'categories' && (
                        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                           <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-2">
                              <button onClick={() => setExpMillerMobileColumn('stores')} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
                                 <ArrowLeft className="w-4 h-4 text-slate-400" />
                              </button>
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                 {expensesByStore.find(g => g.storeId === expMillerSelectedStoreId)?.storeName || t('expenses.category', 'Categories')}
                              </span>
                           </div>
                           {expMillerCategoryList.map(cat => (
                              <button
                                 key={cat.category}
                                 onClick={() => { setExpMillerSelectedCategory(cat.category); setExpMillerMobileColumn('detail'); }}
                                 className="w-full flex items-center gap-3 px-4 py-3 text-left text-slate-300 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
                              >
                                 <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                                    <Banknote className="w-4 h-4 text-slate-400" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium">{cat.category}</p>
                                    <p className="text-xs text-slate-500">
                                       {cat.count} items
                                       {cat.totalOut > 0 && <span className="text-red-400"> &middot; -{formatCurrency(cat.totalOut)}</span>}
                                       {cat.totalIn > 0 && <span className="text-green-400"> &middot; +{formatCurrency(cat.totalIn)}</span>}
                                    </p>
                                 </div>
                                 <ChevronRight className="w-4 h-4 text-slate-500" />
                              </button>
                           ))}
                        </div>
                     )}

                     {expMillerMobileColumn === 'detail' && expMillerSelectedCategory && (
                        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                           <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-2">
                              <button onClick={() => setExpMillerMobileColumn('categories')} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
                                 <ArrowLeft className="w-4 h-4 text-slate-400" />
                              </button>
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                 {expMillerSelectedCategory}
                              </span>
                           </div>
                           <div className="p-3 space-y-3">
                              {expMillerSelectedCategoryOps.map(op => renderExpenseCard(op))}
                           </div>
                        </div>
                     )}
                  </div>
               </>
            )}
         </div>
         );
      })()}

      {/* 4. GALLA TAB */}
      {activeTab === 'galla' && (
        <div className="space-y-4">
          {!selectedStoreId ? (
            <div className="text-center py-20 text-slate-500">Select a store to view cash register</div>
          ) : gallaLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
            </div>
          ) : !gallaData ? (
            <div className="text-center py-20 text-slate-500">Unable to load data</div>
          ) : (
            <>
              {/* Status Banner */}
              {gallaData.status === 'opened' ? (
                <div className="flex items-center gap-3 px-4 py-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-emerald-300">Open</span>
                    {gallaData.openedBy && (
                      <span className="text-xs text-emerald-400/70 ml-2">
                        by {gallaData.openedBy} at {gallaData.openedAt ? new Date(gallaData.openedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    )}
                  </div>
                </div>
              ) : gallaData.status === 'closed' ? (
                <div className="flex items-center gap-3 px-4 py-3 bg-red-950/20 border border-red-800/30 rounded-xl">
                  <span className="w-2 h-2 rounded-full bg-red-400" />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-red-300">Closed</span>
                    {gallaData.closedBy && (
                      <span className="text-xs text-red-400/60 ml-2">
                        by {gallaData.closedBy} at {gallaData.closedAt ? new Date(gallaData.closedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 px-4 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl">
                  <AlertCircle className="w-4 h-4 text-slate-500" />
                  <span className="text-sm text-slate-400">Store was not opened on this date</span>
                </div>
              )}

              {/* Cash Flow Waterfall */}
              <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                {/* Opening Cash — editable when store is open */}
                {editingOpeningCash ? (
                  <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-800/30">
                    <span className="text-sm text-slate-300 shrink-0">Opening Cash</span>
                    <div className="flex-1" />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={openingCashInput}
                      onChange={e => setOpeningCashInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleUpdateOpeningCash(); if (e.key === 'Escape') setEditingOpeningCash(false); }}
                      autoFocus
                      className="w-28 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-sm text-white tabular-nums text-right focus:outline-none focus:border-indigo-500"
                    />
                    <button onClick={handleUpdateOpeningCash} disabled={savingOpeningCash} className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50">
                      {savingOpeningCash ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => setEditingOpeningCash(false)} className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/30 group">
                    <span className="text-sm text-slate-300">Opening Cash</span>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-slate-200">{formatCurrency(gallaData.openingCash)}</span>
                      {gallaData.status === 'opened' && (
                        <button
                          onClick={() => { setOpeningCashInput(String(gallaData.openingCash || '')); setEditingOpeningCash(true); }}
                          className="p-1 rounded-lg text-indigo-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
                          title="Update opening cash"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* INFLOWS header */}
                <div className="px-4 py-2 bg-emerald-950/30 border-y border-slate-800/50">
                  <span className="text-[11px] font-semibold tracking-wider text-emerald-500 uppercase">Inflows</span>
                </div>

                <GallaExpandableRow label="Service Revenue (Cash)" amount={gallaData.serviceCash} prefix="+" expanded={expandedGallaRow === 'service'} onToggle={() => setExpandedGallaRow(prev => prev === 'service' ? null : 'service')} hasItems={false} color="text-emerald-400" />
                <GallaExpandableRow label="Product Sales (Cash)" amount={gallaData.productCash} prefix="+" expanded={expandedGallaRow === 'product'} onToggle={() => setExpandedGallaRow(prev => prev === 'product' ? null : 'product')} hasItems={false} color="text-emerald-400" />
                <GallaExpandableRow label="Other Cash In" amount={gallaData.cashIn} prefix="+" expanded={expandedGallaRow === 'cashIn'} onToggle={() => setExpandedGallaRow(prev => prev === 'cashIn' ? null : 'cashIn')} hasItems={gallaData.cashInItems.length > 0} color="text-emerald-400">
                  {gallaData.cashInItems.map((item, i) => (
                    <GallaSubItem key={i} label={item.category} amount={item.amount} note={item.description} />
                  ))}
                </GallaExpandableRow>

                {/* OUTFLOWS header */}
                <div className="px-4 py-2 bg-red-950/20 border-y border-slate-800/50">
                  <span className="text-[11px] font-semibold tracking-wider text-red-400 uppercase">Outflows</span>
                </div>

                <GallaExpandableRow label="Store Expenses" amount={gallaData.expenses} prefix="-" expanded={expandedGallaRow === 'expenses'} onToggle={() => setExpandedGallaRow(prev => prev === 'expenses' ? null : 'expenses')} hasItems={gallaData.expenseItems.length > 0} color="text-red-400">
                  {gallaData.expenseItems.map((item, i) => (
                    <GallaSubItem key={i} label={item.category} amount={item.amount} note={item.description} />
                  ))}
                </GallaExpandableRow>
                <GallaExpandableRow label="Staff Advances" amount={gallaData.advances} prefix="-" expanded={expandedGallaRow === 'advances'} onToggle={() => setExpandedGallaRow(prev => prev === 'advances' ? null : 'advances')} hasItems={gallaData.advanceItems.length > 0} color="text-red-400">
                  {gallaData.advanceItems.map((item, i) => (
                    <GallaSubItem key={i} label={item.staffName} amount={item.amount} note={item.reason} />
                  ))}
                </GallaExpandableRow>
                <GallaExpandableRow label="Deposits to Bank" amount={gallaData.deposits} prefix="-" expanded={expandedGallaRow === 'deposits'} onToggle={() => setExpandedGallaRow(prev => prev === 'deposits' ? null : 'deposits')} hasItems={gallaData.depositItems.length > 0} color="text-red-400">
                  {gallaData.depositItems.map((item, i) => (
                    <GallaSubItem key={i} label={item.category} amount={item.amount} note={item.description} />
                  ))}
                </GallaExpandableRow>

                {/* BALANCE header */}
                <div className="px-4 py-2 bg-slate-800/50 border-y border-slate-800/50">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Balance</span>
                </div>

                <GallaWaterfallRow label="Expected Closing" amount={gallaData.expectedClosing} bold />
                {gallaData.status === 'closed' && gallaData.actualClosing != null && (
                  <>
                    <GallaWaterfallRow label="Actual Closing" amount={gallaData.actualClosing} bold />
                    <GallaVarianceRow variance={gallaData.variance} />
                  </>
                )}
              </div>

              {/* 7-Day History */}
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">Recent History (7 days)</h3>
                {gallaHistoryLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                  </div>
                ) : gallaHistory.length === 0 ? (
                  <div className="text-sm text-slate-500 text-center py-6">No history available</div>
                ) : (
                  <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                    <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-x-3 px-4 py-2 border-b border-slate-800 text-[11px] text-slate-500 font-medium uppercase tracking-wider">
                      <span>Date</span>
                      <span className="text-right">Open</span>
                      <span className="text-right">Close</span>
                      <span className="text-right">Var.</span>
                      <span className="text-right">Status</span>
                    </div>
                    {gallaHistory.map(row => {
                      const v = row.cashVariance != null ? parseFloat(String(row.cashVariance)) : null;
                      const vColor = v === null ? 'text-slate-500' : v === 0 ? 'text-emerald-400' : Math.abs(v) <= 100 ? 'text-amber-400' : 'text-red-400';
                      const isClosed = row.status === 'closed';
                      const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
                      return (
                        <button
                          key={row.operationDate}
                          onClick={() => {
                            const parts = row.operationDate.split('-');
                            setSelectedDate(new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])));
                          }}
                          className={`w-full grid grid-cols-[1fr_auto_auto_auto_auto] gap-x-3 px-4 py-2.5 text-sm hover:bg-slate-800/50 transition-colors border-b border-slate-800/50 last:border-b-0 ${
                            row.operationDate === dateStr ? 'bg-emerald-950/20' : ''
                          }`}
                        >
                          <span className="text-left text-slate-300">
                            {new Date(row.operationDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </span>
                          <span className="text-right tabular-nums text-slate-400">
                            {row.openingCash != null ? formatCurrency(parseFloat(String(row.openingCash))) : '—'}
                          </span>
                          <span className="text-right tabular-nums text-slate-400">
                            {row.closingCash != null ? formatCurrency(parseFloat(String(row.closingCash))) : '—'}
                          </span>
                          <span className={`text-right tabular-nums ${vColor}`}>
                            {v != null ? formatCurrency(v) : '—'}
                          </span>
                          <span className="text-right">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                              isClosed
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : row.status === 'opened'
                                  ? 'bg-blue-500/10 text-blue-400'
                                  : 'bg-slate-700 text-slate-400'
                            }`}>
                              {isClosed ? 'Closed' : row.status === 'opened' ? 'Open' : 'N/A'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* --- MODALS --- */}

      {/* Request Advance Modal */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-slate-700 p-6">
             <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white">{t('advances.requestAdvance')}</h3>
                <button onClick={() => setIsRequestModalOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
             </div>

             {currentUser.cashAdvanceLimit && (
                 <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3 mb-4">
                     <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">{t('advances.yourLimit')}</p>
                     <div className="flex justify-between items-end">
                        <span className="text-sm text-slate-300">{t('advances.remaining')}</span>
                        <span className="text-lg font-black text-white">
                           {formatCurrency(Math.max(0, currentUser.cashAdvanceLimit - getCurrentExposure()))}
                        </span>
                     </div>
                     <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                        <div
                           className="bg-indigo-500 h-full rounded-full"
                           style={{width: `${Math.min(100, (getCurrentExposure() / currentUser.cashAdvanceLimit) * 100)}%`}}
                        />
                     </div>
                 </div>
             )}

             {/* Salary context card */}
             {salaryInfoLoading && (
               <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-4 mb-4 flex items-center justify-center gap-2">
                 <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
                 <span className="text-xs text-cyan-400">Loading salary info...</span>
               </div>
             )}
             {!salaryInfoLoading && salaryInfo && (
               <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3 mb-4">
                 <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider mb-2">{salaryInfo.month} Salary</p>
                 <div className="space-y-1 text-sm">
                   <div className="flex justify-between"><span className="text-slate-400">Gross</span><span className="text-white font-semibold">{formatCurrency(salaryInfo.gross)}</span></div>
                   <div className="flex justify-between"><span className="text-slate-400">Advances</span><span className="text-red-400 font-semibold">-{formatCurrency(salaryInfo.advances)}</span></div>
                   <div className="border-t border-cyan-500/20 pt-1 mt-1 flex justify-between">
                     <span className="text-cyan-400 font-bold">Net Payout</span>
                     <span className={`font-black ${salaryInfo.netPayout > 0 ? 'text-cyan-400' : 'text-red-400'}`}>{formatCurrency(salaryInfo.netPayout)}</span>
                   </div>
                 </div>
                 {salaryInfo.netPayout <= 0 && (
                   <p className="text-[10px] text-amber-400 mt-2">Your salary balance for {salaryInfo.month} is fully utilized. Any advance will be deducted from next month's salary.</p>
                 )}
               </div>
             )}

             <form onSubmit={submitRequest} className="space-y-4">
                {(isOwner || canViewAllStores) && stores.filter(s => s.isActive).length > 1 && (
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Store</label>
                   <select
                     required
                     value={requestForm.storeId}
                     onChange={e => setRequestForm({...requestForm, storeId: e.target.value})}
                     className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none appearance-none"
                   >
                     <option value="">Select store...</option>
                     {stores.filter(s => s.isActive).map(store => (
                       <option key={store.storeId || store.id} value={store.storeId || store.id}>{store.name}</option>
                     ))}
                   </select>
                </div>
                )}
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('advances.amountLabel')}</label>
                   <input type="number" required min="1" onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()} value={requestForm.amount} onChange={e=>setRequestForm({...requestForm, amount: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none text-lg font-mono" placeholder={salaryInfo ? `Max from salary: ${Math.max(0, salaryInfo.netPayout)}` : '0.00'} />
                   {salaryInfo && requestForm.amount && parseFloat(requestForm.amount) > Math.max(0, salaryInfo.netPayout) && (
                     <p className="text-[10px] text-amber-400 mt-1.5 px-1">
                       {salaryInfo.netPayout > 0
                         ? `Exceeds remaining salary for ${salaryInfo.month}. Excess will carry to next month.`
                         : `Salary balance for ${salaryInfo.month} is fully utilized. Will be deducted from next month.`}
                     </p>
                   )}
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('advances.reasonLabel')}</label>
                   <textarea required value={requestForm.reason} onChange={e=>setRequestForm({...requestForm, reason: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder={t('advances.reasonPlaceholder')} rows={3} />
                </div>
                <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded-xl mt-2 shadow-lg">{t('advances.submitRequest')}</button>
             </form>
          </div>
        </div>
      )}

      {/* Owner Cash-In Modal */}
      {isOwnerCashInOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-emerald-500/30 p-6">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-xl font-bold text-white">Owner Cash-In</h3>
                <p className="text-xs text-slate-400 mt-0.5">Add cash to store drawer</p>
              </div>
              <button onClick={() => setIsOwnerCashInOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <div className="space-y-4">
              {/* Store (if multi-store) */}
              {stores.filter(s => s.isActive).length > 1 && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Store</label>
                  <div className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 text-white text-sm">
                    {stores.find(s => (s.storeId || s.id) === effectiveStoreId)?.name || 'Current store'}
                  </div>
                </div>
              )}

              {/* Amount */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()}
                  value={cashInForm.amount}
                  onChange={e => setCashInForm(f => ({ ...f, amount: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-emerald-500 outline-none text-lg font-mono"
                  placeholder="0.00"
                  autoFocus
                />
              </div>

              {/* Received By */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Received By (Responsibility)</label>
                <select
                  value={cashInForm.receivedBy}
                  onChange={e => setCashInForm(f => ({ ...f, receivedBy: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-emerald-500 outline-none appearance-none"
                >
                  <option value="">Select staff...</option>
                  {staff
                    .filter(s => s.storeId === effectiveStoreId || !effectiveStoreId)
                    .map(s => (
                      <option key={s.staffId || s.id} value={s.staffId || s.id}>{s.name}</option>
                    ))
                  }
                </select>
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Notes (optional)</label>
                <input
                  type="text"
                  value={cashInForm.notes}
                  onChange={e => setCashInForm(f => ({ ...f, notes: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-emerald-500 outline-none text-sm"
                  placeholder="e.g., For store expenses, change money"
                />
              </div>

              <button
                onClick={submitOwnerCashIn}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 rounded-xl mt-2 shadow-lg flex items-center justify-center gap-2"
              >
                <ArrowDownCircle className="w-5 h-5" /> Add Cash to Drawer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal - fetches from DB API */}
      {receiptModal.loading && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            <p className="text-slate-300 text-sm">Loading receipt...</p>
          </div>
        </div>
      )}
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
          store={stores.find(s => s.storeId === receiptModal.session?.storeId || s.id === receiptModal.session?.storeId) || null}
          onClose={() => setReceiptModal({ open: false, session: null, receipt: null, loading: false })}
          staff={{ [receiptModal.session.employeeId || '']: receiptModal.session.employeeName || 'Staff' }}
          receipt={receiptModal.receipt}
          businessId={currentUser.businessId}
        />
      )}

      {/* Add Operation Modal */}
      {isOpModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 p-6">
             <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white">{t('expenses.addCashTransaction')}</h3>
                <button onClick={() => setIsOpModalOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
             </div>
             <form onSubmit={submitOp} className="space-y-4">
                <div className="flex gap-2 bg-slate-800 p-1 rounded-xl">
                   <button type="button" onClick={() => setOpForm({...opForm, type: 'IN'})} className={`flex-1 py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${opForm.type === 'IN' ? 'bg-green-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}>
                      <ArrowUpCircle className="w-4 h-4" /> {t('expenses.cashIn')}
                   </button>
                   <button type="button" onClick={() => setOpForm({...opForm, type: 'OUT'})} className={`flex-1 py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${opForm.type === 'OUT' ? 'bg-red-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}>
                      <ArrowDownCircle className="w-4 h-4" /> {t('expenses.cashOut')}
                   </button>
                </div>

                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('expenses.category')}</label>
                   {expenseCategories.length > 0 ? (
                     <select
                       required
                       value={opForm.categoryId}
                       onChange={e => { setOpForm({...opForm, categoryId: e.target.value, subCategoryId: '', category: '', amount: '', description: '', isProductPurchase: false, productId: '', vendorId: '', quantity: ''}); setSelectedSalaryStaff(''); setProductSearch(''); setVendorSearch(''); }}
                       className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none appearance-none"
                     >
                       <option value="">{t('expenses.selectCategory', 'Select category...')}</option>
                       {expenseCategories.map(cat => (
                         <option key={cat.id} value={cat.id}>{cat.name}</option>
                       ))}
                     </select>
                   ) : (
                     <input type="text" required value={opForm.category} onChange={e=>setOpForm({...opForm, category: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder={opForm.type === 'IN' ? t('expenses.categoryPlaceholderIn') : t('expenses.categoryPlaceholderOut')} />
                   )}
                </div>
                {/* Sub-category dropdown — only shown when selected category has sub-categories */}
                {(() => {
                  const selectedCat = expenseCategories.find(c => c.id === opForm.categoryId);
                  const subs = selectedCat?.subCategories || [];
                  if (subs.length === 0) return null;
                  return (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('expenses.subCategory', 'Sub-Category')}</label>
                      <select
                        value={opForm.subCategoryId}
                        onChange={e => setOpForm({...opForm, subCategoryId: e.target.value})}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none appearance-none"
                      >
                        <option value="">{t('expenses.selectSubCategory', 'None (optional)')}</option>
                        {subs.map(sub => (
                          <option key={sub.id} value={sub.id}>{sub.name}</option>
                        ))}
                      </select>
                    </div>
                  );
                })()}
                {/* Salary Staff Selector — when Salaries category is selected */}
                {opForm.type === 'OUT' && isSalaryCategory && salaryStaffList.length > 0 && (
                  <div className="space-y-2 bg-slate-800/30 rounded-xl p-3 border border-blue-500/20">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 block">Select Employee</label>
                    <div className="relative">
                      <select
                        value={selectedSalaryStaff}
                        onChange={e => {
                          const sid = e.target.value;
                          setSelectedSalaryStaff(sid);
                          setShowSalaryDropdown(false);
                          if (sid) {
                            const staff = salaryStaffList.find(s => s.staffId === sid);
                            if (staff) {
                              const now = new Date();
                              const monthName = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
                              const todayStr = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                              const gross = staff.totalPayout;
                              const adv = staff.advanceBalance;
                              const net = Math.max(0, gross - adv);
                              let desc = `${monthName} Salary, ${staff.name}: Salary: ₹${staff.baseSalary.toLocaleString('en-IN')}`;
                              if (staff.commissionTotal > 0) desc += ` + Commission: ₹${staff.commissionTotal.toLocaleString('en-IN')}`;
                              if (adv > 0) desc += ` - Cash Advance: ₹${adv.toLocaleString('en-IN')}`;
                              desc += ` = ₹${net.toLocaleString('en-IN')} (Paid: ${todayStr})`;
                              setOpForm({
                                ...opForm,
                                amount: String(net),
                                description: desc,
                              });
                            }
                          } else {
                            setOpForm({ ...opForm, amount: '', description: '' });
                          }
                        }}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-blue-500 outline-none appearance-none text-sm"
                      >
                        <option value="">Select staff member...</option>
                        {salaryStaffList.map(s => (
                          <option key={s.staffId} value={s.staffId}>
                            {s.name} — Net: ₹{Math.max(0, s.netPayout).toLocaleString('en-IN')}{s.advanceBalance > 0 ? ` (Adv: ₹${s.advanceBalance.toLocaleString('en-IN')})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedSalaryStaff && (() => {
                      const staff = salaryStaffList.find(s => s.staffId === selectedSalaryStaff);
                      if (!staff) return null;
                      const net = Math.max(0, staff.totalPayout - staff.advanceBalance);
                      return (
                        <div className="space-y-1 text-xs px-1">
                          <div className="flex items-center gap-3">
                            {staff.baseSalary > 0 && (
                              <span className="text-blue-400">Salary: ₹{staff.baseSalary.toLocaleString('en-IN')}</span>
                            )}
                            {staff.commissionTotal > 0 && (
                              <span className="text-emerald-400">+ Commission: ₹{staff.commissionTotal.toLocaleString('en-IN')}</span>
                            )}
                          </div>
                          {staff.advanceBalance > 0 && (
                            <div className="text-red-400">− Cash Advance: ₹{staff.advanceBalance.toLocaleString('en-IN')}</div>
                          )}
                          <div className="text-white font-bold">Net Payout: ₹{net.toLocaleString('en-IN')}</div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('advances.amountLabel')}</label>
                   <input type="number" required min="0.01" step="0.01" onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()} value={opForm.amount} onChange={e=>setOpForm({...opForm, amount: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none font-mono" placeholder="0.00" />
                </div>
                {/* Product Purchase Toggle — only for Cash OUT */}
                {opForm.type === 'OUT' && (
                  <div className="flex items-center gap-3 bg-slate-800/50 rounded-xl p-3 border border-slate-700/50">
                    <button
                      type="button"
                      onClick={() => {
                        const toggled = !opForm.isProductPurchase;
                        setOpForm({...opForm, isProductPurchase: toggled, productId: '', vendorId: '', quantity: ''});
                        setProductSearch('');
                        setVendorSearch('');
                      }}
                      className={`relative w-10 h-5 rounded-full transition-colors ${opForm.isProductPurchase ? 'bg-indigo-600' : 'bg-slate-600'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${opForm.isProductPurchase ? 'translate-x-5' : ''}`} />
                    </button>
                    <span className="text-sm text-slate-300 font-semibold">Product Purchase</span>
                  </div>
                )}

                {/* Product Purchase Fields */}
                {opForm.type === 'OUT' && opForm.isProductPurchase && (
                  <div className="space-y-3 bg-slate-800/30 rounded-xl p-3 border border-indigo-500/20">
                    {/* Product Selector */}
                    <div className="relative">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Product</label>
                      <input
                        type="text"
                        value={productSearch}
                        onChange={e => { setProductSearch(e.target.value); setShowProductDropdown(true); }}
                        onFocus={() => setShowProductDropdown(true)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none text-sm"
                        placeholder="Search product by name, brand, SKU..."
                      />
                      {opForm.productId && (
                        <button type="button" onClick={() => { setOpForm({...opForm, productId: '', vendorId: '', quantity: '', amount: ''}); setProductSearch(''); }} className="absolute right-3 top-8 text-slate-400 hover:text-white">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      {showProductDropdown && !opForm.productId && (
                        <div className="absolute z-50 mt-1 w-full bg-slate-800 border border-slate-700 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                          {productsList
                            .filter(p => {
                              const q = productSearch.toLowerCase();
                              return !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
                            })
                            .slice(0, 20)
                            .map(p => (
                              <button
                                type="button"
                                key={p.productId}
                                onClick={() => {
                                  setOpForm({
                                    ...opForm,
                                    productId: p.productId,
                                    vendorId: p.vendorId || opForm.vendorId,
                                    amount: p.costPrice && opForm.quantity ? String(p.costPrice * parseFloat(opForm.quantity || '1')) : opForm.amount,
                                  });
                                  setProductSearch(p.name + (p.brand ? ` (${p.brand})` : ''));
                                  setShowProductDropdown(false);
                                  if (p.vendorId) {
                                    const v = vendorsList.find(v => v.vendorId === p.vendorId);
                                    if (v) setVendorSearch(v.name);
                                  }
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-slate-700 transition-colors border-b border-slate-700/50 last:border-0"
                              >
                                <span className="text-sm text-white font-medium">{p.name}</span>
                                {p.brand && <span className="text-xs text-slate-400 ml-2">{p.brand}</span>}
                                {p.costPrice > 0 && <span className="text-xs text-emerald-400 ml-2">₹{p.costPrice}</span>}
                              </button>
                            ))}
                          {productsList.filter(p => { const q = productSearch.toLowerCase(); return !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q); }).length === 0 && (
                            <div className="px-4 py-3 text-sm text-slate-400 text-center">No products found</div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Vendor Selector */}
                    <div className="relative">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Pay to Vendor</label>
                      <input
                        type="text"
                        value={vendorSearch}
                        onChange={e => { setVendorSearch(e.target.value); setShowVendorDropdown(true); }}
                        onFocus={() => setShowVendorDropdown(true)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none text-sm"
                        placeholder="Search vendor..."
                      />
                      {opForm.vendorId && (
                        <button type="button" onClick={() => { setOpForm({...opForm, vendorId: ''}); setVendorSearch(''); }} className="absolute right-3 top-8 text-slate-400 hover:text-white">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      {showVendorDropdown && !opForm.vendorId && (
                        <div className="absolute z-50 mt-1 w-full bg-slate-800 border border-slate-700 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                          {vendorsList
                            .filter(v => {
                              const q = vendorSearch.toLowerCase();
                              return !q || v.name.toLowerCase().includes(q) || v.contactName.toLowerCase().includes(q);
                            })
                            .slice(0, 20)
                            .map(v => (
                              <button
                                type="button"
                                key={v.vendorId}
                                onClick={() => {
                                  setOpForm({...opForm, vendorId: v.vendorId});
                                  setVendorSearch(v.name);
                                  setShowVendorDropdown(false);
                                }}
                                className="w-full text-left px-4 py-2 hover:bg-slate-700 transition-colors border-b border-slate-700/50 last:border-0"
                              >
                                <span className="text-sm text-white font-medium">{v.name}</span>
                                {v.contactName && <span className="text-xs text-slate-400 ml-2">{v.contactName}</span>}
                              </button>
                            ))}
                          {vendorsList.filter(v => { const q = vendorSearch.toLowerCase(); return !q || v.name.toLowerCase().includes(q) || v.contactName.toLowerCase().includes(q); }).length === 0 && (
                            <div className="px-4 py-3 text-sm text-slate-400 text-center">No vendors found</div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Quantity + auto-calculated amount */}
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Quantity</label>
                      <input
                        type="number"
                        required
                        min="1"
                        step="1"
                        value={opForm.quantity}
                        onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()}
                        onChange={e => {
                          const qty = e.target.value;
                          const selectedProduct = productsList.find(p => p.productId === opForm.productId);
                          const newAmount = selectedProduct?.costPrice && qty ? String(selectedProduct.costPrice * parseFloat(qty)) : opForm.amount;
                          setOpForm({...opForm, quantity: qty, amount: newAmount});
                        }}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none text-sm font-mono"
                        placeholder="Enter quantity"
                      />
                    </div>
                    {opForm.productId && opForm.quantity && (
                      <div className="text-xs text-slate-400 px-1">
                        Unit cost: ₹{(productsList.find(p => p.productId === opForm.productId)?.costPrice || 0).toLocaleString('en-IN')} × {opForm.quantity} = <span className="text-amber-400 font-semibold">₹{opForm.amount ? parseFloat(opForm.amount).toLocaleString('en-IN') : '0'}</span>
                      </div>
                    )}
                  </div>
                )}

                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('expenses.description')}</label>
                   <input type="text" value={opForm.description} onChange={e=>setOpForm({...opForm, description: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder={t('expenses.descriptionPlaceholder')} />
                </div>
                <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded-xl mt-2 shadow-lg">{t('expenses.saveRecord')}</button>
             </form>
          </div>
        </div>
      )}

      {/* Edit Expense Modal (Owner only) */}
      {editingOp && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 p-6">
             <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white">Edit Expense</h3>
                <button onClick={() => setEditingOp(null)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
             </div>
             <form onSubmit={async (e) => {
                e.preventDefault();
                if (!editingOp || !onEditOp) return;
                setEditSaving(true);
                try {
                  const res = await fetch(`/api/cash-ops/${editingOp.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      categoryId: editForm.categoryId || undefined,
                      subCategoryId: editForm.subCategoryId || undefined,
                      description: editForm.description
                    })
                  });
                  if (res.ok) {
                    const updated = await res.json();
                    onEditOp({ ...editingOp, ...updated, performedBy: editingOp.performedBy });
                    setEditingOp(null);
                    toast.success('Updated', 'Expense updated successfully');
                  } else {
                    toast.error('Error', 'Failed to update expense');
                  }
                } catch {
                  toast.error('Error', 'Failed to update expense');
                } finally {
                  setEditSaving(false);
                }
             }} className="space-y-4">
                {/* Current info */}
                <div className="bg-slate-800 rounded-xl p-3 flex justify-between items-center">
                   <div>
                      <p className="text-xs text-slate-500">Amount</p>
                      <p className={`text-lg font-bold ${editingOp.type === 'IN' ? 'text-green-400' : 'text-red-400'}`}>
                         {editingOp.type === 'IN' ? '+' : '-'}{formatCurrency(editingOp.amount)}
                      </p>
                   </div>
                   <div className="text-right">
                      <p className="text-xs text-slate-500">Recorded by</p>
                      <p className="text-sm text-white">{editingOp.performedBy}</p>
                   </div>
                </div>

                {/* Category dropdown */}
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Category</label>
                   {expenseCategories.length > 0 ? (
                     <select
                       value={editForm.categoryId}
                       onChange={e => setEditForm({...editForm, categoryId: e.target.value, subCategoryId: ''})}
                       className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none appearance-none"
                     >
                       <option value="">Select category...</option>
                       {expenseCategories.map(cat => (
                         <option key={cat.id} value={cat.id}>{cat.name}</option>
                       ))}
                     </select>
                   ) : (
                     <p className="text-sm text-slate-400 py-2">{editingOp.categoryName || editingOp.category}</p>
                   )}
                </div>

                {/* Sub-category dropdown */}
                {(() => {
                  const selectedCat = expenseCategories.find(c => c.id === editForm.categoryId);
                  const subs = selectedCat?.subCategories || [];
                  if (subs.length === 0) return null;
                  return (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Sub-Category</label>
                      <select
                        value={editForm.subCategoryId}
                        onChange={e => setEditForm({...editForm, subCategoryId: e.target.value})}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none appearance-none"
                      >
                        <option value="">None (optional)</option>
                        {subs.map(sub => (
                          <option key={sub.id} value={sub.id}>{sub.name}</option>
                        ))}
                      </select>
                    </div>
                  );
                })()}

                {/* Description */}
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Description</label>
                   <input type="text" value={editForm.description} onChange={e=>setEditForm({...editForm, description: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder="Description" />
                </div>

                <button type="submit" disabled={editSaving} className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black py-3 rounded-xl mt-2 shadow-lg flex items-center justify-center gap-2">
                   {editSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                   Save Changes
                </button>
             </form>
          </div>
        </div>
      )}

      {/* Delete Expense Confirmation */}
      {deletingOpId && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-sm rounded-2xl shadow-2xl border border-red-500/30 p-6">
            <div className="text-center mb-5">
              <div className="w-14 h-14 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-7 h-7 text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-white">Delete Expense?</h3>
              <p className="text-slate-400 text-sm mt-1">This expense will be permanently removed.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeletingOpId(null)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700">Cancel</button>
              <button
                onClick={async () => {
                  try {
                    const res = await fetch(`/api/cash-ops/${deletingOpId}?businessId=${currentUser?.businessId}`, { method: 'DELETE' });
                    if (res.ok) {
                      toast.success('Deleted', 'Expense has been removed');
                      // Refresh data
                      window.location.reload();
                    } else {
                      const data = await res.json();
                      toast.error('Error', data.message || 'Cannot delete this expense');
                    }
                  } catch { toast.error('Error', 'Failed to delete'); }
                  setDeletingOpId(null);
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl flex items-center justify-center gap-2">
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

/* --- Galla Sub-components --- */

const GallaWaterfallRow: React.FC<{ label: string; amount: number; bold?: boolean }> = ({ label, amount, bold }) => (
  <div className={`flex items-center justify-between px-4 py-3 border-b border-slate-800/30 ${bold ? 'bg-slate-800/20' : ''}`}>
    <span className={`text-sm ${bold ? 'font-semibold text-white' : 'text-slate-300'}`}>{label}</span>
    <span className={`tabular-nums ${bold ? 'font-semibold text-white' : 'text-slate-200'}`}>{formatCurrency(amount)}</span>
  </div>
);

const GallaExpandableRow: React.FC<{
  label: string;
  amount: number;
  prefix: '+' | '-';
  expanded: boolean;
  onToggle: () => void;
  hasItems: boolean;
  color: string;
  children?: React.ReactNode;
}> = ({ label, amount, prefix, expanded, onToggle, hasItems, color, children }) => (
  <div>
    <button
      onClick={hasItems ? onToggle : undefined}
      className={`w-full flex items-center justify-between px-4 py-3 border-b border-slate-800/30 ${hasItems ? 'hover:bg-slate-800/30 cursor-pointer' : 'cursor-default'} transition-colors`}
    >
      <div className="flex items-center gap-2">
        <span className={`text-xs font-medium ${color}`}>({prefix})</span>
        <span className="text-sm text-slate-300">{label}</span>
        {hasItems && (
          expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
        )}
      </div>
      <span className={`tabular-nums text-sm ${color}`}>
        {formatCurrency(amount)}
      </span>
    </button>
    {expanded && hasItems && (
      <div className="bg-slate-800/20 border-b border-slate-800/30">
        {children}
      </div>
    )}
  </div>
);

const GallaSubItem: React.FC<{ label: string; amount: number; note?: string }> = ({ label, amount, note }) => (
  <div className="flex items-start justify-between px-6 py-2 border-b border-slate-800/20 last:border-b-0">
    <div className="flex-1 min-w-0">
      <span className="text-xs text-slate-400">{label}</span>
      {note && <p className="text-[11px] text-slate-500 truncate">{note}</p>}
    </div>
    <span className="text-xs tabular-nums text-slate-400 ml-3">{formatCurrency(amount)}</span>
  </div>
);

const GallaVarianceRow: React.FC<{ variance: number | null }> = ({ variance }) => {
  if (variance == null) return null;
  const color = variance === 0 ? 'text-emerald-400' : variance > 0 ? 'text-amber-400' : 'text-red-400';
  const Icon = variance === 0 ? Minus : variance > 0 ? TrendingUp : TrendingDown;
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-slate-800/20">
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm font-semibold text-white">Variance</span>
      </div>
      <span className={`tabular-nums font-semibold ${color}`}>{formatCurrency(variance)}</span>
    </div>
  );
};
