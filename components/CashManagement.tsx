import React, { useState, useMemo, useEffect } from 'react';
import { ActiveSession, Employee, Store, PaymentMethod, CashRequest, CashOp } from '../types';
import { formatCurrency } from '../constants';
import { isSameDay } from '../utils/date';
import { IndianRupee, CreditCard, Banknote, Calendar, ChevronLeft, ChevronRight, TrendingUp, Wallet, Building2, User, ArrowRight, HandCoins, ArrowDownCircle, ArrowUpCircle, Plus, Check, X, AlertCircle } from 'lucide-react';
import { useToast } from '../src/contexts';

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
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'advances' | 'expenses'>('overview');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [history, setHistory] = useState<ActiveSession[]>([]);

  // Modal States
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  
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
        toast.error('Unable to load sales data', 'Please refresh the page to try again.');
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

  // --- View Context ---
  const isOwner = currentUser.role === 'Owner';
  const isManager = currentUser.role === 'Manager';
  const effectiveStoreId = isOwner ? selectedStoreId : (currentUser.storeId || 'st1');
  const showAggregate = isOwner && !selectedStoreId;

  // Check if there are other approvers (managers/owners) in the system besides current user
  const otherApprovers = useMemo(() => {
    return staff.filter(s =>
      s.id !== currentUser.id &&
      s.staffId !== currentUser.staffId &&
      (s.role === 'Owner' || s.role === 'Manager' || s.roles?.includes('Owner') || s.roles?.includes('Manager'))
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

    const drawerBalance = cashCollected + cashIn - cashOut - advancesPaid;

    return { totalSales, cashCollected, onlineCollected, upiCollected, tips, cashIn, cashOut, advancesPaid, drawerBalance };
  };

  const totals = calculateTotals(viewSessions, viewOps, requests); 

  // --- Handlers ---

  const submitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestForm.amount || !requestForm.reason) return;

    const amount = parseFloat(requestForm.amount);

    if (amount <= 0) {
        toast.warning('Invalid Amount', 'Please enter a valid positive amount.');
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
            toast.error('Limit Exceeded', `This amount exceeds your Cash Advance Limit. Limit: ${formatCurrency(currentUser.cashAdvanceLimit)}, Current: ${formatCurrency(currentExposure)}, Remaining: ${formatCurrency(Math.max(0, currentUser.cashAdvanceLimit - currentExposure))}`);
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
         toast.warning('Invalid Amount', 'Please enter a valid positive amount.');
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
            {showAggregate ? 'Network Cash Galla' : isOwner ? 'Store Cash Galla' : isManager ? 'Store Cash Galla' : 'My Collection'}
          </h2>
          <p className="text-slate-400 text-sm mt-1">
             {showAggregate ? 'Aggregated finances across all locations.' : 
              (isOwner || isManager) ? `Financial overview for ${stores.find(s=> (s.storeId || s.id) === effectiveStoreId)?.name || 'Store'}` : 
              'Your daily sales tracking.'}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-slate-800 p-1.5 rounded-xl border border-slate-700">
          <button onClick={handlePrevDay} className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 px-2 min-w-[140px] justify-center text-sm font-bold text-slate-200">
             <Calendar className="w-4 h-4 text-indigo-400" />
             {isToday ? 'Today' : selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </div>
          <button onClick={handleNextDay} disabled={isToday} className={`p-2 rounded-lg transition-colors ${isToday ? 'text-slate-600' : 'hover:bg-slate-700 text-slate-400 hover:text-white'}`}>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-800 p-1 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
         {[
           { id: 'overview', label: 'Daily Overview', icon: TrendingUp },
           { id: 'advances', label: 'Cash Advances', icon: HandCoins },
           { id: 'expenses', label: 'Store Expenses', icon: Banknote, hidden: !isManager && !isOwner }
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
                            <span className="bg-green-500/10 text-green-400 text-[10px] font-bold px-2 py-1 rounded-full uppercase">Active</span>
                        ) : (
                            <span className="bg-slate-700 text-slate-400 text-[10px] font-bold px-2 py-1 rounded-full uppercase">Inactive</span>
                        )}
                     </div>
                     <h3 className="font-bold text-white text-lg mb-1">{store.name}</h3>
                     <p className="text-slate-400 text-xs mb-4">{store.managerName ? `Mgr: ${store.managerName}` : 'No Manager'}</p>
                     
                     <div className="pt-4 border-t border-slate-700/50 flex justify-between items-end">
                        <div>
                           <p className="text-[10px] font-bold text-slate-500 uppercase">Total Sales</p>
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
             <ChevronLeft className="w-4 h-4" /> Back to All Stores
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
                           <p className="text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">Net Cash in Drawer</p>
                           <h3 className="text-4xl font-black text-white mb-1">{formatCurrency(totals.drawerBalance)}</h3>
                           <p className="text-slate-400 text-xs mt-1">
                              Sales + In ({totals.cashIn}) - Out ({totals.cashOut}) - Advances ({totals.advancesPaid})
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
               <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Total Sales Revenue</p>
               <h3 className="text-2xl font-black text-white mb-1">{formatCurrency(totals.totalSales)}</h3>
               <div className="flex items-center gap-2 text-slate-400 text-xs font-bold">
                  <TrendingUp className="w-3 h-3" /> Includes Tips: {formatCurrency(totals.tips)}
               </div>
            </div>

            {/* Physical Cash (Sales Only) */}
            <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg relative overflow-hidden">
               <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Sales Cash</p>
               <h3 className="text-2xl font-black text-green-400 mb-1">{formatCurrency(totals.cashCollected)}</h3>
               <p className="text-slate-400 text-xs">From Clients</p>
            </div>

            {/* UPI & Online */}
            <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg relative overflow-hidden">
               <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Digital Payments</p>
               <h3 className="text-2xl font-black text-blue-400 mb-1">{formatCurrency(totals.upiCollected + totals.onlineCollected)}</h3>
               <p className="text-slate-400 text-xs">UPI & Card</p>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden mt-2">
             <div className="p-4 sm:p-6 border-b border-slate-700/50 flex justify-between items-center">
                <h3 className="font-bold text-white text-lg">Sales History</h3>
                <span className="text-xs font-bold text-slate-500 uppercase bg-slate-800 px-3 py-1 rounded-lg border border-slate-700">
                   {viewSessions.length} Transactions
                </span>
             </div>
             <div className="overflow-x-auto">
               <table className="w-full text-left text-sm">
                 <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                   <tr>
                     <th className="px-6 py-4">Time</th>
                     <th className="px-6 py-4">Client</th>
                     {(isOwner || isManager) && <th className="px-6 py-4">Barber</th>}
                     <th className="px-6 py-4">Method</th>
                     <th className="px-6 py-4 text-right">Amount</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-700/50">
                   {viewSessions.length === 0 ? (
                      <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-500 italic">No transactions found for this date.</td></tr>
                   ) : (
                      [...viewSessions].reverse().map(session => {
                        const time = new Date(session.endTime || 0).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                        const total = (session.totalAmount || 0) + (session.tipAmount || 0);
                        return (
                          <tr key={session.id} className="hover:bg-slate-800/80 transition-colors">
                            <td className="px-6 py-4 font-mono text-slate-400">{time}</td>
                            <td className="px-6 py-4 font-bold text-white">{session.client?.name}</td>
                            {(isOwner || isManager) && (
                                <td className="px-6 py-4 text-slate-300">
                                   <div className="flex items-center gap-2">
                                     <User className="w-3 h-3 text-slate-500" />
                                     {session.employeeName || 'Unknown'}
                                   </div>
                                </td>
                            )}
                            <td className="px-6 py-4">
                               <div className="flex gap-1">
                                  {session.splitPayments?.[PaymentMethod.CASH] ? <span className="text-[10px] font-bold bg-green-500/10 text-green-400 px-2 py-0.5 rounded border border-green-500/20">CASH</span> : null}
                                  {session.splitPayments?.[PaymentMethod.UPI] ? <span className="text-[10px] font-bold bg-orange-500/10 text-orange-400 px-2 py-0.5 rounded border border-orange-500/20">UPI</span> : null}
                                  {session.splitPayments?.[PaymentMethod.ONLINE] ? <span className="text-[10px] font-bold bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20">CARD</span> : null}
                               </div>
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-bold text-white">{formatCurrency(total)}</td>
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
                  <h3 className="text-xl font-bold text-white">Cash Advance Requests</h3>
                  <p className="text-slate-400 text-sm">Request funds from daily cash.</p>
               </div>
               <button onClick={() => setIsRequestModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg">
                  <HandCoins className="w-5 h-5" /> Request Advance
               </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
               {viewRequests.length === 0 ? (
                   <div className="col-span-full py-12 text-center text-slate-500 italic bg-slate-800/30 rounded-2xl border-2 border-dashed border-slate-700">No requests found.</div>
               ) : (
                   viewRequests.map(req => {
                      const isHighValue = req.amount > 5000;
                      const isManagerRequest = req.requesterRole?.toUpperCase() === 'MANAGER';
                      // Check if this is the current user's own request (compare by ID, staffId, or name)
                      const isSelfRequest = req.requesterId === currentUser.id ||
                                           req.requesterId === currentUser.staffId ||
                                           (req.requesterName && currentUser.name && req.requesterName.toLowerCase() === currentUser.name.toLowerCase());
                      // Managers can only be approved by Owner; high value requests also need Owner
                      // Self-approval is blocked UNLESS user is the only approver in the system
                      const canApproveRole = isOwner || (isManager && !isHighValue && !isManagerRequest);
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

                             {req.status === 'PENDING' && (isManager || isOwner) ? (
                                <div className="mt-auto pt-3 flex gap-2">
                                   {!isSelfRequest && (
                                      <button
                                         onClick={() => onProcessRequest(req.id, 'REJECTED')}
                                         className="flex-1 py-2 bg-slate-700 hover:bg-red-500/20 hover:text-red-400 text-slate-300 rounded-xl font-bold text-xs"
                                      >
                                         Reject
                                      </button>
                                   )}
                                   {canApprove ? (
                                      <button
                                         onClick={() => onProcessRequest(req.id, 'APPROVED')}
                                         className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg"
                                      >
                                         Approve
                                      </button>
                                   ) : isSelfRequest && !isOnlyApprover ? (
                                      <div className="flex-1 py-2 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 cursor-not-allowed">
                                         <AlertCircle className="w-3 h-3" /> Cannot Self-Approve
                                      </div>
                                   ) : (
                                      <div className="flex-1 py-2 bg-slate-700/30 border border-slate-700 text-slate-500 rounded-xl font-bold text-[10px] flex items-center justify-center gap-1 cursor-not-allowed">
                                         <AlertCircle className="w-3 h-3" /> Owner Only
                                      </div>
                                   )}
                                </div>
                             ) : req.status === 'PENDING' ? (
                                <div className="mt-auto pt-2 text-xs text-slate-500 text-right">
                                   Pending with {isHighValue || isManagerRequest ? 'Owner' : 'Manager'}
                                </div>
                             ) : (
                                <div className="mt-auto pt-2 text-xs text-slate-500 text-right">
                                   Processed by {(req as any).processedByName || req.processedBy}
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
      {activeTab === 'expenses' && (isManager || isOwner) && (
         <div className="space-y-6">
            <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
               <div>
                  <h3 className="text-xl font-bold text-white">Daily Operations</h3>
                  <p className="text-slate-400 text-sm">Record cash In/Out (Utilities, Bills, etc).</p>
               </div>
               <button onClick={() => setIsOpModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg">
                  <Plus className="w-5 h-5" /> Add Transaction
               </button>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
                <table className="w-full text-left text-sm">
                   <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                      <tr>
                         <th className="px-6 py-4">Time</th>
                         <th className="px-6 py-4">Category</th>
                         <th className="px-6 py-4">Description</th>
                         <th className="px-6 py-4">By</th>
                         <th className="px-6 py-4 text-right">Amount</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-700/50">
                      {viewOps.length === 0 ? (
                         <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-500 italic">No operations recorded today.</td></tr>
                      ) : (
                         [...viewOps].reverse().map(op => (
                            <tr key={op.id} className="hover:bg-slate-800/50">
                               <td className="px-6 py-4 text-slate-400 font-mono">{new Date(op.date).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</td>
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
                <h3 className="text-xl font-bold text-white">Request Advance</h3>
                <button onClick={() => setIsRequestModalOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
             </div>
             
             {currentUser.cashAdvanceLimit && (
                 <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3 mb-4">
                     <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">Your Limit</p>
                     <div className="flex justify-between items-end">
                        <span className="text-sm text-slate-300">Remaining</span>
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
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Amount (₹)</label>
                   <input type="number" required min="1" onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()} value={requestForm.amount} onChange={e=>setRequestForm({...requestForm, amount: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none text-lg font-mono" placeholder="0.00" />
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Reason</label>
                   <textarea required value={requestForm.reason} onChange={e=>setRequestForm({...requestForm, reason: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder="e.g. Personal emergency" rows={3} />
                </div>
                <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded-xl mt-2 shadow-lg">Submit Request</button>
             </form>
          </div>
        </div>
      )}

      {/* Add Operation Modal */}
      {isOpModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 p-6">
             <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white">Add Cash Transaction</h3>
                <button onClick={() => setIsOpModalOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
             </div>
             <form onSubmit={submitOp} className="space-y-4">
                <div className="flex gap-2 bg-slate-800 p-1 rounded-xl">
                   <button type="button" onClick={() => setOpForm({...opForm, type: 'IN'})} className={`flex-1 py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${opForm.type === 'IN' ? 'bg-green-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}>
                      <ArrowUpCircle className="w-4 h-4" /> Cash IN
                   </button>
                   <button type="button" onClick={() => setOpForm({...opForm, type: 'OUT'})} className={`flex-1 py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${opForm.type === 'OUT' ? 'bg-red-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}>
                      <ArrowDownCircle className="w-4 h-4" /> Cash OUT
                   </button>
                </div>

                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Amount (₹)</label>
                   <input type="number" required min="0.01" step="0.01" onKeyDown={(e) => ['-', 'e'].includes(e.key) && e.preventDefault()} value={opForm.amount} onChange={e=>setOpForm({...opForm, amount: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none font-mono" placeholder="0.00" />
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Category</label>
                   <input type="text" required value={opForm.category} onChange={e=>setOpForm({...opForm, category: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder={opForm.type === 'IN' ? 'e.g. Deposit, Petty Cash Refill' : 'e.g. Electricity, Snacks, Repairs'} />
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Description</label>
                   <input type="text" value={opForm.description} onChange={e=>setOpForm({...opForm, description: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder="Optional details..." />
                </div>
                <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded-xl mt-2 shadow-lg">Save Record</button>
             </form>
          </div>
        </div>
      )}

    </div>
  );
};
