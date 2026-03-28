import React, { useState, useEffect, useMemo } from 'react';
import { formatCurrency } from '../constants';
import { Employee, Store } from '../types';
import { ArrowLeft, Search, CreditCard, Check, AlertTriangle, Building2, User, Phone, Loader2, Settings, ChevronDown, ChevronUp, Receipt } from 'lucide-react';
import { useToast } from '../src/contexts';
import { ReceiptModal } from './ReceiptModal';

interface CreditEntry {
  sessionId: string;
  clientName: string | null;
  clientPhone: string | null;
  totalAmount: number;
  creditAmount: number;
  paymentMethod: string;
  employeeName: string;
  employeeId: string;
  storeId: string;
  storeName: string;
  services: string;
  businessDate: string;
  isSettled: boolean;
  settlementId: string | null;
  settlementAmount: number | null;
  settlementMethod: string | null;
  settledAt: string | null;
  settledByName: string | null;
}

interface CreditReportProps {
  currentUser: Employee;
  stores: Store[];
  onBack: () => void;
}

export const CreditReport: React.FC<CreditReportProps> = ({ currentUser, stores, onBack }) => {
  const toast = useToast();
  const [entries, setEntries] = useState<CreditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const isOwner = (currentUser.role?.toLowerCase() === 'owner') || (currentUser.roles || []).map((r: string) => r.toLowerCase()).includes('owner');
  const [filterStore, setFilterStore] = useState<string>(() => isOwner ? 'all' : (currentUser.storeId || 'all'));
  const [filterStatus, setFilterStatus] = useState<'outstanding' | 'settled' | 'all'>('outstanding');
  const [searchQuery, setSearchQuery] = useState('');
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [settleMethod, setSettleMethod] = useState<string>('CASH');
  const [creditLimit, setCreditLimit] = useState(1000);
  const [showSettings, setShowSettings] = useState(false);
  const [limitInput, setLimitInput] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [receiptEntry, setReceiptEntry] = useState<CreditEntry | null>(null);

  const fetchCredits = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        businessId: currentUser.businessId || '',
        status: filterStatus === 'outstanding' ? '' : filterStatus,
      });
      if (filterStore !== 'all') params.set('storeId', filterStore);
      const res = await fetch(`/api/credit-report?${params}`);
      if (res.ok) {
        const data = await res.json();
        setEntries(data.data || []);
      }
    } catch { setEntries([]); }
    setLoading(false);
  };

  useEffect(() => { fetchCredits(); }, [filterStore, filterStatus, currentUser.businessId]);

  useEffect(() => {
    fetch(`/api/credit-report/limit?businessId=${currentUser.businessId}`)
      .then(r => r.json()).then(d => { setCreditLimit(d.creditLimit || 1000); setLimitInput(String(d.creditLimit || 1000)); })
      .catch(() => {});
  }, [currentUser.businessId]);

  const filtered = useMemo(() => {
    if (!searchQuery) return entries;
    const q = searchQuery.toLowerCase();
    return entries.filter(e =>
      e.clientName?.toLowerCase().includes(q) ||
      e.clientPhone?.includes(q) ||
      e.employeeName?.toLowerCase().includes(q) ||
      e.storeName?.toLowerCase().includes(q)
    );
  }, [entries, searchQuery]);

  const totalOutstanding = filtered.filter(e => !e.isSettled).reduce((s, e) => s + e.creditAmount, 0);
  const totalSettled = filtered.filter(e => e.isSettled).reduce((s, e) => s + (e.settlementAmount || e.creditAmount), 0);
  const outstandingCount = filtered.filter(e => !e.isSettled).length;

  const handleSettle = async (sessionId: string) => {
    const entry = entries.find(e => e.sessionId === sessionId);
    try {
      const res = await fetch('/api/credit-report/settle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          businessId: currentUser.businessId,
          settlementMethod: settleMethod,
          settledBy: currentUser.staffId || currentUser.id,
        })
      });
      if (res.ok) {
        const msg = settleMethod === 'CASH'
          ? 'Payment collected and added to Galla'
          : `Payment collected via ${settleMethod}`;
        toast.success('Payment Collected', msg);
        setSettlingId(null);
        if (entry) setReceiptEntry(entry);
        fetchCredits();
      } else {
        const err = await res.json();
        toast.error('Failed', err.error || 'Could not collect payment');
      }
    } catch {
      toast.error('Error', 'Network error');
    }
  };

  const handleUpdateLimit = async () => {
    const val = parseFloat(limitInput);
    if (isNaN(val) || val < 0) { toast.error('Invalid', 'Enter a valid amount'); return; }
    try {
      const res = await fetch('/api/credit-report/limit', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: currentUser.businessId, creditLimit: val })
      });
      if (res.ok) {
        setCreditLimit(val);
        toast.success('Updated', `Credit limit set to ${formatCurrency(val)}`);
        setShowSettings(false);
      }
    } catch { toast.error('Error', 'Failed to update'); }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-white">Credit Report</h2>
          <p className="text-slate-400 text-xs">Track outstanding credit & settlements</p>
        </div>
        {isOwner && (
          <button onClick={() => setShowSettings(!showSettings)} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white">
            <Settings className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Credit limit settings */}
      {showSettings && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">Credit Settings</h3>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <label className="text-xs text-slate-400 block mb-1">Max Credit Limit per Customer (₹)</label>
              <input type="number" value={limitInput} onChange={e => setLimitInput(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none" />
            </div>
            <button onClick={handleUpdateLimit} className="mt-5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-bold">Save</button>
          </div>
          <p className="text-xs text-slate-500">Current limit: {formatCurrency(creditLimit)}</p>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-slate-800 rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Outstanding</p>
          <p className="text-lg font-black text-red-400">{formatCurrency(totalOutstanding)}</p>
          <p className="text-[10px] text-slate-500">{outstandingCount} entries</p>
        </div>
        <div className="bg-slate-800 rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Settled</p>
          <p className="text-lg font-black text-emerald-400">{formatCurrency(totalSettled)}</p>
        </div>
        <div className="bg-slate-800 rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Credit Limit</p>
          <p className="text-lg font-black text-white">{formatCurrency(creditLimit)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search name, phone..."
            className="w-full bg-slate-800 text-white border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500" />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)}
          className="bg-slate-800 text-white border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold">
          <option value="outstanding">Outstanding</option>
          <option value="settled">Settled</option>
          <option value="all">All</option>
        </select>
        {isOwner && (
          <select value={filterStore} onChange={e => setFilterStore(e.target.value)}
            className="bg-slate-800 text-white border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold">
            <option value="all">All Stores</option>
            {stores.filter(s => s.isActive).map(s => (
              <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Credit entries */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-500">
          <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>{filterStatus === 'outstanding' ? 'No outstanding credits' : 'No credit records found'}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(entry => {
            const isExpanded = expandedId === entry.sessionId;
            return (
              <div key={entry.sessionId} className={`bg-slate-800 border rounded-2xl overflow-hidden transition-all ${entry.isSettled ? 'border-emerald-500/20' : 'border-red-500/20'}`}>
                {/* Header row */}
                <button onClick={() => setExpandedId(isExpanded ? null : entry.sessionId)}
                  className="w-full p-4 flex items-center justify-between text-left">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-white font-bold text-sm truncate">{entry.clientName || 'Guest'}</h3>
                      {entry.isSettled ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">Settled</span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/10 text-red-400">Outstanding</span>
                      )}
                    </div>
                    <p className="text-slate-500 text-xs mt-0.5">{entry.storeName} · {entry.employeeName} · {new Date(entry.businessDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <p className={`font-black text-base ${entry.isSettled ? 'text-emerald-400' : 'text-red-400'}`}>{formatCurrency(entry.creditAmount)}</p>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </button>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="px-4 pb-4 space-y-3 border-t border-slate-700/50 pt-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1 text-slate-400">
                        <User className="w-3 h-3" /> {entry.clientName || 'Guest'}
                      </div>
                      <div className="flex items-center gap-1 text-slate-400">
                        <Phone className="w-3 h-3" /> {entry.clientPhone || 'No phone'}
                      </div>
                    </div>
                    {entry.services && (
                      <p className="text-xs text-slate-400">Services: {entry.services}</p>
                    )}
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Total bill: {formatCurrency(entry.totalAmount)}</span>
                      <span>Credit: {formatCurrency(entry.creditAmount)}</span>
                    </div>

                    {entry.isSettled ? (
                      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-xs space-y-2">
                        <p className="text-emerald-400 font-bold">Settled on {entry.settledAt ? new Date(entry.settledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</p>
                        <p className="text-slate-400">Method: {entry.settlementMethod} · By: {entry.settledByName}</p>
                        <button onClick={() => setReceiptEntry(entry)}
                          className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-bold">
                          <Receipt className="w-3 h-3" /> Generate Receipt
                        </button>
                      </div>
                    ) : (
                      <>
                        {settlingId === entry.sessionId ? (
                          <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 space-y-3">
                            <p className="text-sm font-bold text-white">Settle {formatCurrency(entry.creditAmount)}</p>
                            <div className="flex gap-2">
                              {['CASH', 'UPI', 'CARD', 'ONLINE'].map(m => (
                                <button key={m} onClick={() => setSettleMethod(m)}
                                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${settleMethod === m ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                                  {m}
                                </button>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <button onClick={() => setSettlingId(null)}
                                className="flex-1 py-2 bg-slate-800 text-slate-400 rounded-lg text-sm font-bold">Cancel</button>
                              <button onClick={() => handleSettle(entry.sessionId)}
                                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-1">
                                <Check className="w-4 h-4" /> Settle
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => { setSettlingId(entry.sessionId); setSettleMethod('CASH'); }}
                            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2">
                            <Check className="w-4 h-4" /> Collect Payment
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {/* Receipt Modal */}
      {receiptEntry && (
        <ReceiptModal
          appointment={{
            id: receiptEntry.sessionId,
            client: { name: receiptEntry.clientName || 'Guest', phone: receiptEntry.clientPhone || '' },
            services: receiptEntry.services ? receiptEntry.services.split(', ').map(name => ({ name, price: 0 })) : [],
            totalAmount: receiptEntry.creditAmount,
            tipAmount: 0,
            paymentMethod: (receiptEntry.settlementMethod || receiptEntry.paymentMethod || 'CASH') as any,
            splitPayments: { [receiptEntry.settlementMethod || 'CASH']: receiptEntry.creditAmount } as any,
            startTime: new Date(receiptEntry.businessDate).getTime(),
            endTime: receiptEntry.settledAt ? new Date(receiptEntry.settledAt).getTime() : Date.now(),
            status: 'completed',
            employeeId: receiptEntry.employeeId,
            employeeName: receiptEntry.employeeName,
            notes: `Credit Settlement — Original date: ${new Date(receiptEntry.businessDate).toLocaleDateString('en-IN')}`,
          } as any}
          store={stores.find(s => (s.storeId || s.id) === receiptEntry.storeId) || null}
          onClose={() => setReceiptEntry(null)}
          staff={{ [receiptEntry.employeeId]: receiptEntry.employeeName }}
          businessName=""
          businessId={currentUser.businessId}
        />
      )}
    </div>
  );
};
