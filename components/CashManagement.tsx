import React, { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActiveSession, Employee, Store, PaymentMethod, CashRequest, CashOp } from '../types';
import { formatCurrency } from '../constants';
import { isSameDay } from '../utils/date';
import { IndianRupee, CreditCard, Banknote, Calendar, ChevronLeft, ChevronRight, TrendingUp, Wallet, Building2, User, ArrowRight, HandCoins, ArrowDownCircle, ArrowUpCircle, Plus, Check, X, AlertCircle, Lock, Eye, Receipt, Clock, Heart, Printer, Share2, Download } from 'lucide-react';
import { useToast } from '../src/contexts';
import { useRoleBasedFiltering } from '../src/hooks/useRoleBasedFiltering';

interface CashManagementProps {
  currentUser: Employee;
  stores: Store[];
  staff: Employee[];
  requests: CashRequest[];
  ops: CashOp[];
  onRequestAdvance: (req: CashRequest) => void;
  onProcessRequest: (reqId: string, status: 'APPROVED' | 'REJECTED') => void;
  onAddOp: (op: CashOp) => void;
}

export const CashManagement: React.FC<CashManagementProps> = ({
  currentUser, stores, staff, requests, ops,
  onRequestAdvance, onProcessRequest, onAddOp
}) => {
  const { t } = useTranslation(['cash', 'common']);
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'advances' | 'expenses'>('overview');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [history, setHistory] = useState<ActiveSession[]>([]);
  const [openingBalance, setOpeningBalance] = useState<number>(0);

  // Modal States
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<ActiveSession | null>(null);
  
  // Forms
  const [requestForm, setRequestForm] = useState({ amount: '', reason: '' });
  const [opForm, setOpForm] = useState({ type: 'OUT' as 'IN' | 'OUT', category: '', amount: '', description: '' });

  // Fetch sessions from database
  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const response = await fetch('/api/service-history');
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
  }, [selectedDate]);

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
    isShopIncharge,
    canViewOpeningCash,
    canApproveAdvances,
    canConfirmClosing,
    canViewAllStores
  } = useRoleBasedFiltering({ currentUser, data: [] });

  const effectiveStoreId = (isOwner || canViewAllStores) ? selectedStoreId : (currentUser.storeId || 'st1');
  const showAggregate = (isOwner || canViewAllStores) && !selectedStoreId;

  // Fetch opening balance for selected store
  useEffect(() => {
    const fetchOpeningBalance = async () => {
      if (!effectiveStoreId || showAggregate) {
        setOpeningBalance(0);
        return;
      }
      
      try {
        const response = await fetch(`/api/store-operations/expected-balance/${effectiveStoreId}`);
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

  // Check if there are other approvers (managers/owners/shop_incharge) in the system besides current user
  const otherApprovers = useMemo(() => {
    return staff.filter(s =>
      s.id !== currentUser.id &&
      s.staffId !== currentUser.staffId &&
      (s.role === 'Owner' || s.role === 'Manager' || s.role === 'ShopIncharge' ||
       s.roles?.includes('Owner') || s.roles?.includes('Manager') || s.roles?.includes('ShopIncharge') ||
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

  // 2. Cash Requests (Advances)
  const viewRequests = useMemo(() => {
    let filtered = requests;
    if (showAggregate) return filtered; // Owner sees all

    filtered = filtered.filter(r => r.storeId === effectiveStoreId);

    // Barber sees only their own
    if (!isOwner && !isManager) {
      filtered = filtered.filter(r => r.requesterId === currentUser.id);
    }
    return filtered.sort((a,b) => b.requestDate - a.requestDate);
  }, [requests, showAggregate, effectiveStoreId, isOwner, isManager, currentUser.id]);

  // 3. Cash Operations (Expenses/In)
  const viewOps = useMemo(() => {
    let filtered = ops.filter(o => isSameDay(new Date(o.date), selectedDate));
    if (showAggregate) return filtered;
    return filtered.filter(o => o.storeId === effectiveStoreId);
  }, [ops, selectedDate, showAggregate, effectiveStoreId]);

  // 4. Combined All Transactions (Sessions + Approved Advances + Expenses)
  type TransactionItem = {
    type: 'session' | 'advance' | 'expense';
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
      transactions.push({
        type: 'session',
        id: session.id,
        time: session.endTime || session.startTime,
        description: session.client?.name || 'Walk-in',
        person: session.employeeName || 'Unknown',
        amount: (session.totalAmount || 0) + (session.tipAmount || 0),
        isOutflow: false,
        originalData: session
      });
    });
    
    // Add approved advances (outflow - money given to employee)
    viewRequests
      .filter(r => r.status === 'APPROVED' && isSameDay(new Date(r.processedAt || r.requestDate), selectedDate))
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
    
    // Add expenses (outflow)
    viewOps
      .filter(op => op.type === 'OUT')
      .forEach(op => {
        transactions.push({
          type: 'expense',
          id: String(op.id),
          time: op.date,
          description: `${op.category}: ${op.description || 'No description'}`,
          person: op.performedBy || 'Unknown',
          amount: op.amount,
          isOutflow: true,
          originalData: op
        });
      });
    
    // Sort by time descending (most recent first)
    return transactions.sort((a, b) => b.time - a.time);
  }, [viewSessions, viewRequests, viewOps, selectedDate]);


  // --- Calculations ---

  const calculateTotals = (sessions: ActiveSession[], currentOps: CashOp[], currentRequests: CashRequest[]) => {
    let totalSales = 0;
    let cashCollected = 0;
    let onlineCollected = 0;
    let upiCollected = 0;
    let tips = 0;

    sessions.forEach(s => {
      totalSales += (s.totalAmount || 0);
      tips += (s.tipAmount || 0);

      if (s.splitPayments) {
        cashCollected += (s.splitPayments[PaymentMethod.CASH] || 0);
        onlineCollected += (s.splitPayments[PaymentMethod.ONLINE] || 0);
        upiCollected += (s.splitPayments[PaymentMethod.UPI] || 0);
      } else {
        if (s.paymentMethod === PaymentMethod.CASH) cashCollected += (s.totalAmount + (s.tipAmount || 0));
        else if (s.paymentMethod === PaymentMethod.ONLINE) onlineCollected += (s.totalAmount + (s.tipAmount || 0));
        else if (s.paymentMethod === PaymentMethod.UPI) upiCollected += (s.totalAmount + (s.tipAmount || 0));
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
    calculateTotals(viewSessions, viewOps, requests),
    [viewSessions, viewOps, requests, openingBalance]
  ); 

  // --- Handlers ---

  const submitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestForm.amount || !requestForm.reason) return;

    const amount = parseFloat(requestForm.amount);

    if (amount <= 0) {
        toast.warning(t('errors.invalidAmount'), t('errors.enterValidAmount'));
        return;
    }

    // Check Limits
    if (currentUser.cashAdvanceLimit) {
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
      storeId: currentUser.storeId || 'st1',
      amount: amount,
      reason: requestForm.reason,
      status: 'PENDING',
      requestDate: Date.now()
    });
    setIsRequestModalOpen(false);
    setRequestForm({ amount: '', reason: '' });
  };

  const submitOp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opForm.amount || !opForm.category || !effectiveStoreId) return;

    const amount = parseFloat(opForm.amount);
    if (amount <= 0) {
         toast.warning(t('errors.invalidAmount'), t('errors.enterValidAmount'));
         return;
    }

    onAddOp({
      id: `op_${Date.now()}`,
      type: opForm.type,
      amount: amount,
      category: opForm.category,
      description: opForm.description,
      storeId: effectiveStoreId, // Use currently viewed store
      performedBy: currentUser.name,
      date: Date.now()
    });
    setIsOpModalOpen(false);
    setOpForm({ type: 'OUT', category: '', amount: '', description: '' });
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

      {/* Tabs */}
      <div className="flex bg-slate-800 p-1 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
         {[
           { id: 'overview', label: t('tabs.dailyOverview'), icon: TrendingUp },
           { id: 'advances', label: t('tabs.cashAdvances'), icon: HandCoins },
           { id: 'expenses', label: t('tabs.storeExpenses'), icon: Banknote, hidden: !isManager && !isOwner && !isAccountant && !isShopIncharge }
         ].map(tab => !tab.hidden && (
           <button
             key={tab.id}
             onClick={() => setActiveTab(tab.id as any)}
             className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all ${activeTab === tab.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
           >
             <tab.icon className="w-4 h-4" /> {tab.label}
           </button>
         ))}
      </div>

      {/* Owner Aggregate View: Store Grid (Only visible on Overview when no store selected) */}
      {showAggregate && activeTab === 'overview' && (
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {stores.filter(store => store.isActive).map(store => {
               const storeUUID = store.storeId || store.id;
               const storeSessions = dailyHistory.filter(h => h.storeId === storeUUID);
               // Simple totals for grid preview
               const stTotal = storeSessions.reduce((acc, s) => acc + s.totalAmount + (s.tipAmount || 0), 0);
               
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
                     <p className="text-slate-400 text-xs mb-4">{store.managerName ? `${t('labels.manager')}: ${store.managerName}` : t('labels.noManager')}</p>

                     <div className="pt-4 border-t border-slate-700/50 flex justify-between items-end">
                        <div>
                           <p className="text-[10px] font-bold text-slate-500 uppercase">{t('labels.totalSales')}</p>
                           <p className="text-xl font-black text-white group-hover:text-indigo-300 transition-colors">{formatCurrency(stTotal)}</p>
                        </div>
                        <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-indigo-400 -translate-x-2 group-hover:translate-x-0 transition-all opacity-0 group-hover:opacity-100" />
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
             <div className="p-4 sm:p-6 border-b border-slate-700/50 flex justify-between items-center">
                <h3 className="font-bold text-white text-lg">{t('labels.salesHistory')}</h3>
                <span className="text-xs font-bold text-slate-500 uppercase bg-slate-800 px-3 py-1 rounded-lg border border-slate-700">
                   {t('labels.transactions', { count: allTransactions.length })}
                </span>
             </div>
             <div className="overflow-x-auto">
               <table className="w-full text-left text-sm">
                 <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                   <tr>
                     <th className="px-6 py-4">{t('labels.time')}</th>
                     <th className="px-6 py-4">{t('labels.type', 'Type')}</th>
                     <th className="px-6 py-4">{t('labels.description', 'Description')}</th>
                     {(isOwner || isManager) && <th className="px-6 py-4">{t('labels.by', 'By')}</th>}
                     <th className="px-6 py-4 text-right">{t('labels.amount')}</th>
                     <th className="px-6 py-4 text-center">{t('labels.actions', 'Actions')}</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-700/50">
                   {allTransactions.length === 0 ? (
                      <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500 italic">{t('labels.noTransactions')}</td></tr>
                   ) : (
                      allTransactions.map(txn => {
                        const time = new Date(txn.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', timeZone: 'Asia/Kolkata'});
                        const session = txn.type === 'session' ? txn.originalData as ActiveSession : null;
                        return (
                          <tr key={`${txn.type}-${txn.id}`} className="hover:bg-slate-800/80 transition-colors">
                            <td className="px-6 py-4 font-mono text-slate-400">{time}</td>
                            <td className="px-6 py-4">
                              {txn.type === 'session' && (
                                <span className="text-[10px] font-bold bg-green-500/10 text-green-400 px-2 py-1 rounded border border-green-500/20">SALE</span>
                              )}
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
                            <td className="px-6 py-4 text-center">
                              {txn.type === 'session' && session && (
                                <button
                                  onClick={() => setSelectedReceipt(session)}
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
                   )}
                 </tbody>
               </table>
             </div>
          </div>
        </div>
      )}

      {/* 2. ADVANCES TAB */}
      {activeTab === 'advances' && (
         <div className="space-y-6">
            <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
               <div>
                  <h3 className="text-xl font-bold text-white">{t('advances.title')}</h3>
                  <p className="text-slate-400 text-sm">{t('advances.subtitle')}</p>
               </div>
               <button onClick={() => setIsRequestModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg">
                  <HandCoins className="w-5 h-5" /> {t('advances.requestAdvance')}
               </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
               {viewRequests.length === 0 ? (
                   <div className="col-span-full py-12 text-center text-slate-500 italic bg-slate-800/30 rounded-2xl border-2 border-dashed border-slate-700">{t('advances.noRequests')}</div>
               ) : (
                   viewRequests.map(req => {
                      const isHighValue = req.amount > 5000;
                      const isManagerRequest = req.requesterRole?.toUpperCase() === 'MANAGER' || req.requesterRole?.toUpperCase() === 'SHOPINCHARGE';
                      // Check if this is the current user's own request (compare by ID, staffId, or name)
                      const isSelfRequest = req.requesterId === currentUser.id ||
                                           req.requesterId === currentUser.staffId ||
                                           (req.requesterName && currentUser.name && req.requesterName.toLowerCase() === currentUser.name.toLowerCase());
                      // Use permission-based check instead of hardcoded role check
                      // Managers/ShopIncharge can only be approved by Owner; high value requests also need Owner
                      // Accountants cannot approve advances (canApproveAdvances will be false)
                      // Self-approval is blocked UNLESS user is the only approver in the system
                      const canApproveRole = isOwner || (canApproveAdvances && !isHighValue && !isManagerRequest);
                      const canApprove = canApproveRole && (!isSelfRequest || isOnlyApprover);
                      
                      return (
                         <div key={req.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-4 flex flex-col gap-3">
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
                                   {!isSelfRequest && (
                                      <button
                                         onClick={() => onProcessRequest(req.id, 'REJECTED')}
                                         className="flex-1 py-2 bg-slate-700 hover:bg-red-500/20 hover:text-red-400 text-slate-300 rounded-xl font-bold text-xs"
                                      >
                                         {t('advances.reject')}
                                      </button>
                                   )}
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
                                   ) : (
                                      <div className="flex-1 py-2 bg-slate-700/30 border border-slate-700 text-slate-500 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 cursor-not-allowed">
                                         <AlertCircle className="w-3 h-3" /> {t('advances.ownerOnly')}
                                      </div>
                                   )}
                                </div>
                             ) : req.status === 'PENDING' ? (
                                <div className="mt-auto pt-2 text-xs text-slate-500 text-right">
                                   {t('advances.pendingWith', { role: isHighValue || isManagerRequest ? 'Owner' : 'Manager' })}
                                </div>
                             ) : (
                                <div className="mt-auto pt-2 text-xs text-slate-500 text-right">
                                   {t('advances.processedBy', { name: (req as any).processedByName || req.processedBy })}
                                </div>
                             )}
                         </div>
                      );
                   })
               )}
            </div>
         </div>
      )}

      {/* 3. EXPENSES TAB */}
      {activeTab === 'expenses' && (isManager || isOwner || isAccountant || isShopIncharge) && (
         <div className="space-y-6">
            <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
               <div>
                  <h3 className="text-xl font-bold text-white">{t('expenses.title')}</h3>
                  <p className="text-slate-400 text-sm">{t('expenses.subtitle')}</p>
               </div>
               <button onClick={() => setIsOpModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg">
                  <Plus className="w-5 h-5" /> {t('expenses.addTransaction')}
               </button>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
                <table className="w-full text-left text-sm">
                   <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                      <tr>
                         <th className="px-6 py-4">{t('labels.time')}</th>
                         <th className="px-6 py-4">{t('expenses.category')}</th>
                         <th className="px-6 py-4">{t('expenses.description')}</th>
                         <th className="px-6 py-4">{t('expenses.by')}</th>
                         <th className="px-6 py-4 text-right">{t('labels.amount')}</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-700/50">
                      {viewOps.length === 0 ? (
                         <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-500 italic">{t('expenses.noOperations')}</td></tr>
                      ) : (
                         [...viewOps].reverse().map(op => (
                            <tr key={op.id} className="hover:bg-slate-800/50">
                               <td className="px-6 py-4 text-slate-400 font-mono">{new Date(op.date).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', timeZone: 'Asia/Kolkata'})}</td>
                               <td className="px-6 py-4 text-white font-bold">{op.category}</td>
                               <td className="px-6 py-4 text-slate-300">{op.description}</td>
                               <td className="px-6 py-4 text-slate-400 text-xs">{op.performedBy}</td>
                               <td className={`px-6 py-4 text-right font-mono font-bold ${op.type === 'IN' ? 'text-green-400' : 'text-red-400'}`}>
                                  {op.type === 'IN' ? '+' : '-'}{formatCurrency(op.amount)}
                               </td>
                            </tr>
                         ))
                      )}
                   </tbody>
                </table>
            </div>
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

             <form onSubmit={submitRequest} className="space-y-4">
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('advances.amountLabel')}</label>
                   <input type="number" required min="1" onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()} value={requestForm.amount} onChange={e=>setRequestForm({...requestForm, amount: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none text-lg font-mono" placeholder="0.00" />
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

      {/* Receipt Modal */}
      {selectedReceipt && (() => {
        // Calculate duration
        const startTime = selectedReceipt.startTime;
        const endTime = selectedReceipt.endTime || Date.now();
        const durationMs = endTime - startTime;
        const durationMins = Math.round(durationMs / (1000 * 60));
        
        // Find store details
        const receiptStore = stores.find(s => s.storeId === selectedReceipt.storeId || s.id === selectedReceipt.storeId);
        const storeName = selectedReceipt.storeName || receiptStore?.name || 'Salon';
        const storeAddress = receiptStore?.address || '';
        
        return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
             {/* Header - Store Branding */}
             <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 p-5 text-center">
                <div className="flex justify-end mb-2">
                   <button onClick={() => setSelectedReceipt(null)} className="text-white/80 hover:text-white p-1">
                      <X className="w-5 h-5" />
                   </button>
                </div>
                <div className="flex justify-center mb-3">
                   <div className="bg-white/20 p-3 rounded-2xl">
                      <Receipt className="w-8 h-8 text-white" />
                   </div>
                </div>
                <h2 className="text-2xl font-black text-white">{storeName}</h2>
                {storeAddress && (
                  <p className="text-indigo-200 text-sm mt-1">{storeAddress}</p>
                )}
                <div className="mt-3 pt-3 border-t border-white/20">
                   <p className="text-white/90 font-bold text-lg">
                     {new Date(endTime).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                   </p>
                </div>
             </div>

             {/* Content */}
             <div className="p-5 space-y-4 max-h-[55vh] overflow-y-auto">
                {/* Receipt Number & Timing */}
                <div className="bg-slate-800/70 rounded-xl p-4 space-y-3">
                   <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500">Receipt #</span>
                      <span className="text-white font-mono font-bold">{selectedReceipt.id.slice(-8).toUpperCase()}</span>
                   </div>
                   <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/50">
                      <div className="text-center">
                         <p className="text-[10px] text-slate-500 uppercase mb-1">Start</p>
                         <p className="text-white font-bold text-sm">
                           {new Date(startTime).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                         </p>
                      </div>
                      <div className="text-center border-x border-slate-700/50">
                         <p className="text-[10px] text-slate-500 uppercase mb-1">End</p>
                         <p className="text-white font-bold text-sm">
                           {new Date(endTime).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} </p>
                      </div>
                      <div className="text-center">
                         <p className="text-[10px] text-slate-500 uppercase mb-1">Duration</p>
                         <p className="text-emerald-400 font-bold text-sm">{durationMins} min</p>
                      </div>
                   </div>
                </div>

                {/* Client & Stylist Info */}
                <div className="flex gap-3">
                   <div className="flex-1 bg-slate-800/50 rounded-xl p-3">
                      <p className="text-[10px] text-slate-500 uppercase mb-1">Customer</p>
                      <div className="flex items-center gap-2">
                         <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center text-indigo-400 font-bold text-sm">
                            {(selectedReceipt.client?.name || 'G').charAt(0)}
                         </div>
                         <div>
                            <p className="text-white font-bold text-sm">{selectedReceipt.client?.name || 'Walk-in'}</p>
                            {selectedReceipt.client?.phone && (
                              <p className="text-slate-500 text-xs">{selectedReceipt.client.phone}</p>
                            )}
                         </div>
                      </div>
                   </div>
                   {selectedReceipt.employeeName && (
                     <div className="flex-1 bg-slate-800/50 rounded-xl p-3">
                        <p className="text-[10px] text-slate-500 uppercase mb-1">Served By</p>
                        <div className="flex items-center gap-2">
                           <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center text-emerald-400 font-bold text-sm">
                              {selectedReceipt.employeeName.charAt(0)}
                           </div>
                           <p className="text-white font-bold text-sm">{selectedReceipt.employeeName}</p>
                        </div>
                     </div>
                   )}
                </div>

                {/* Services List */}
                <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                   <div className="px-4 py-3 border-b border-slate-700/50 flex justify-between items-center">
                      <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t('labels.services', 'Services')}</h5>
                      <span className="text-xs text-slate-500">{selectedReceipt.services.length} item(s)</span>
                   </div>
                   <div className="divide-y divide-slate-700/50">
                      {selectedReceipt.services.map((service, idx) => (
                        <div key={idx} className="flex justify-between items-center px-4 py-3">
                           <span className="text-slate-300">{service.name}</span>
                           <span className="text-white font-mono font-medium">{formatCurrency(service.price)}</span>
                        </div>
                      ))}
                   </div>
                   <div className="px-4 py-3 border-t border-slate-700/50 flex justify-between items-center bg-slate-800/80">
                      <span className="text-slate-400 font-medium">Subtotal</span>
                      <span className="text-white font-mono font-bold">{formatCurrency(selectedReceipt.totalAmount || 0)}</span>
                   </div>
                </div>

                {/* Tip */}
                {(selectedReceipt.tipAmount as number) > 0 && (
                  <div className="flex justify-between items-center px-4 py-3 bg-pink-500/10 rounded-xl border border-pink-500/20">
                     <span className="flex items-center gap-2 text-pink-400">
                        <Heart className="w-4 h-4" /> {t('labels.tip', 'Gratuity')}
                     </span>
                     <span className="text-pink-400 font-mono font-bold">+{formatCurrency(selectedReceipt.tipAmount as number)}</span>
                  </div>
                )}

                {/* Payment Breakdown */}
                <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                   <div className="px-4 py-3 border-b border-slate-700/50">
                      <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t('labels.paymentBreakdown', 'Payment Method')}</h5>
                   </div>
                   <div className="divide-y divide-slate-700/50">
                      {selectedReceipt.splitPayments?.[PaymentMethod.CASH] ? (
                        <div className="flex justify-between items-center px-4 py-3">
                           <span className="flex items-center gap-2 text-green-400">
                              <Banknote className="w-4 h-4" /> {t('labels.cash', 'Cash')}
                           </span>
                           <span className="text-green-400 font-mono font-medium">{formatCurrency(selectedReceipt.splitPayments[PaymentMethod.CASH])}</span>
                        </div>
                      ) : null}
                      {selectedReceipt.splitPayments?.[PaymentMethod.UPI] ? (
                        <div className="flex justify-between items-center px-4 py-3">
                           <span className="flex items-center gap-2 text-orange-400">
                              <IndianRupee className="w-4 h-4" /> {t('labels.upi', 'UPI')}
                           </span>
                           <span className="text-orange-400 font-mono font-medium">{formatCurrency(selectedReceipt.splitPayments[PaymentMethod.UPI])}</span>
                        </div>
                      ) : null}
                      {selectedReceipt.splitPayments?.[PaymentMethod.ONLINE] ? (
                        <div className="flex justify-between items-center px-4 py-3">
                           <span className="flex items-center gap-2 text-blue-400">
                              <CreditCard className="w-4 h-4" /> {t('labels.card', 'Card/Online')}
                           </span>
                           <span className="text-blue-400 font-mono font-medium">{formatCurrency(selectedReceipt.splitPayments[PaymentMethod.ONLINE])}</span>
                        </div>
                      ) : null}
                      {!selectedReceipt.splitPayments && selectedReceipt.paymentMethod && (
                        <div className="flex justify-between items-center px-4 py-3">
                           <span className="text-slate-300">{selectedReceipt.paymentMethod}</span>
                           <span className="text-white font-mono font-medium">{formatCurrency((selectedReceipt.totalAmount || 0) + (selectedReceipt.tipAmount || 0))}</span>
                        </div>
                      )}
                   </div>
                </div>

                {/* Grand Total */}
                <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 rounded-xl p-4">
                   <div className="flex justify-between items-center">
                      <div>
                         <span className="text-indigo-200 text-xs uppercase font-bold">{t('labels.grandTotal', 'Total Amount')}</span>
                         <p className="text-white/60 text-[10px]">Including all taxes</p>
                      </div>
                      <span className="text-3xl font-black text-white">
                        {formatCurrency((selectedReceipt.totalAmount || 0) + ((selectedReceipt.tipAmount as number) || 0))}
                      </span>
                   </div>
                </div>

                {/* Thank You Message */}
                <div className="text-center py-3">
                   <p className="text-slate-400 text-sm">Thank you for visiting!</p>
                   <p className="text-slate-500 text-xs mt-1">We hope to see you again soon.</p>
                </div>
             </div>

             {/* Footer */}
             <div className="p-4 border-t border-slate-700 bg-slate-800/50 space-y-3">
                {/* Print & Share Buttons */}
                <div className="flex gap-3">
                   <button
                      onClick={() => {
                        // Create printable receipt
                        const printContent = `
                          <html>
                            <head>
                              <title>Receipt - ${storeName}</title>
                              <style>
                                body { font-family: 'Segoe UI', sans-serif; max-width: 300px; margin: 0 auto; padding: 20px; }
                                .header { text-align: center; border-bottom: 2px dashed #ccc; padding-bottom: 15px; margin-bottom: 15px; }
                                .store-name { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
                                .store-address { font-size: 12px; color: #666; }
                                .date { font-size: 14px; margin-top: 10px; }
                                .section { margin: 15px 0; }
                                .section-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #666; border-bottom: 1px solid #eee; padding-bottom: 5px; margin-bottom: 10px; }
                                .row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13px; }
                                .time-row { display: flex; justify-content: space-around; text-align: center; margin: 10px 0; }
                                .time-item { flex: 1; }
                                .time-label { font-size: 10px; color: #666; text-transform: uppercase; }
                                .time-value { font-size: 14px; font-weight: bold; }
                                .total { font-size: 20px; font-weight: bold; text-align: right; border-top: 2px solid #000; padding-top: 10px; margin-top: 10px; }
                                .footer { text-align: center; margin-top: 20px; padding-top: 15px; border-top: 2px dashed #ccc; font-size: 12px; color: #666; }
                                .receipt-no { font-size: 11px; color: #888; }
                              </style>
                            </head>
                            <body>
                              <div class="header">
                                <div class="store-name">${storeName}</div>
                                ${storeAddress ? `<div class="store-address">${storeAddress}</div>` : ''}
                                <div class="date">${new Date(endTime).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</div>
                                <div class="receipt-no">Receipt #${selectedReceipt.id.slice(-8).toUpperCase()}</div>
                              </div>
                              
                              <div class="time-row">
                                <div class="time-item"><div class="time-label">Start</div><div class="time-value">${new Date(startTime).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}</div></div>
                                <div class="time-item"><div class="time-label">End</div><div class="time-value">${new Date(endTime).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}</div></div>
                                <div class="time-item"><div class="time-label">Duration</div><div class="time-value">${durationMins} min</div></div>
                              </div>
                              
                              <div class="section">
                                <div class="row"><span>Customer:</span><span>${selectedReceipt.client?.name || 'Walk-in'}</span></div>
                                ${selectedReceipt.employeeName ? `<div class="row"><span>Served by:</span><span>${selectedReceipt.employeeName}</span></div>` : ''}
                              </div>
                              
                              <div class="section">
                                <div class="section-title">Services</div>
                                ${selectedReceipt.services.map(s => `<div class="row"><span>${s.name}</span><span>₹${s.price}</span></div>`).join('')}
                              </div>
                              
                              ${(selectedReceipt.tipAmount as number) > 0 ? `<div class="row"><span>Gratuity</span><span>+₹${selectedReceipt.tipAmount}</span></div>` : ''}
                              
                              <div class="section">
                                <div class="section-title">Payment</div>
                                ${selectedReceipt.splitPayments?.[PaymentMethod.CASH] ? `<div class="row"><span>Cash</span><span>₹${selectedReceipt.splitPayments[PaymentMethod.CASH]}</span></div>` : ''}
                                ${selectedReceipt.splitPayments?.[PaymentMethod.UPI] ? `<div class="row"><span>UPI</span><span>₹${selectedReceipt.splitPayments[PaymentMethod.UPI]}</span></div>` : ''}
                                ${selectedReceipt.splitPayments?.[PaymentMethod.ONLINE] ? `<div class="row"><span>Card/Online</span><span>₹${selectedReceipt.splitPayments[PaymentMethod.ONLINE]}</span></div>` : ''}
                              </div>
                              
                              <div class="total">Total: ₹${(selectedReceipt.totalAmount || 0) + ((selectedReceipt.tipAmount as number) || 0)}</div>
                              
                              <div class="footer">
                                <p>Thank you for visiting!</p>
                                <p>We hope to see you again soon.</p>
                              </div>
                            </body>
                          </html>
                        `;
                        const printWindow = window.open('', '_blank', 'width=400,height=600');
                        if (printWindow) {
                          printWindow.document.write(printContent);
                          printWindow.document.close();
                          printWindow.focus();
                          setTimeout(() => printWindow.print(), 250);
                        }
                      }}
                      className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                   >
                      <Printer className="w-4 h-4" /> Print
                   </button>
                   <button
                      onClick={async () => {
                        const shareText = `Receipt from ${storeName}\n` +
                          `Date: ${new Date(endTime).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}\n` +
                          `Customer: ${selectedReceipt.client?.name || 'Walk-in'}\n` +
                          `Services: ${selectedReceipt.services.map(s => s.name).join(', ')}\n` +
                          `Duration: ${durationMins} min\n` +
                          `Total: ₹${(selectedReceipt.totalAmount || 0) + ((selectedReceipt.tipAmount as number) || 0)}\n` +
                          `\nThank you for visiting!`;
                        
                        if (navigator.share) {
                          try {
                            await navigator.share({
                              title: `Receipt - ${storeName}`,
                              text: shareText
                            });
                          } catch (err) {
                            // User cancelled or share failed
                            console.log('Share cancelled');
                          }
                        } else {
                          // Fallback: copy to clipboard
                          await navigator.clipboard.writeText(shareText);
                          toast.success('Copied!', 'Receipt details copied to clipboard');
                        }
                      }}
                      className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                   >
                      <Share2 className="w-4 h-4" /> Share
                   </button>
                </div>
                <button
                   onClick={() => setSelectedReceipt(null)}
                   className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
                >
                   {t('common:close', 'Close')}
                </button>
             </div>
          </div>
        </div>
        );
      })()}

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
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('advances.amountLabel')}</label>
                   <input type="number" required min="0.01" step="0.01" onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()} value={opForm.amount} onChange={e=>setOpForm({...opForm, amount: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none font-mono" placeholder="0.00" />
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('expenses.category')}</label>
                   <input type="text" required value={opForm.category} onChange={e=>setOpForm({...opForm, category: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder={opForm.type === 'IN' ? t('expenses.categoryPlaceholderIn') : t('expenses.categoryPlaceholderOut')} />
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('expenses.description')}</label>
                   <input type="text" value={opForm.description} onChange={e=>setOpForm({...opForm, description: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder={t('expenses.descriptionPlaceholder')} />
                </div>
                <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded-xl mt-2 shadow-lg">{t('expenses.saveRecord')}</button>
             </form>
          </div>
        </div>
      )}

    </div>
  );
};
