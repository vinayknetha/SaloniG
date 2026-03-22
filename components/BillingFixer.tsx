import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Search, Loader2, Pencil, X, Check, Ban, Banknote, Smartphone, CreditCard, Globe, Clock } from 'lucide-react';

interface BillingFixerProps {
  businessId: string;
  stores: { storeId?: string; id?: string; name: string }[];
  userId?: string;
  onBack: () => void;
}

interface Bill {
  id: string;
  clientName: string;
  clientPhone: string;
  employeeName: string;
  totalAmount: number;
  tipAmount: number;
  paymentMethod: string;
  splitPayments: Record<string, number>;
  services: { name: string; price: number }[];
  endTime: string;
  businessDate: string;
  storeId: string;
  storeName: string;
}

const PAYMENT_METHODS = [
  { id: 'CASH', label: 'Cash', icon: Banknote, color: 'text-emerald-400' },
  { id: 'UPI', label: 'UPI', icon: Smartphone, color: 'text-blue-400' },
  { id: 'CARD', label: 'Card', icon: CreditCard, color: 'text-orange-400' },
  { id: 'ONLINE', label: 'Online', icon: Globe, color: 'text-purple-400' },
];

const formatINR = (n: number) => `₹${(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const BillingFixer: React.FC<BillingFixerProps> = ({ businessId, stores, userId, onBack }) => {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [businessDate, setBusinessDate] = useState('');
  const [storeFilter, setStoreFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [voidingBill, setVoidingBill] = useState<Bill | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit form
  const [editPayment, setEditPayment] = useState('');
  const [editSplitPayments, setEditSplitPayments] = useState<Record<string, number>>({});
  const [editAmount, setEditAmount] = useState('');
  const [editTip, setEditTip] = useState('');
  const [editClientName, setEditClientName] = useState('');
  const [editReason, setEditReason] = useState('');
  const [voidReason, setVoidReason] = useState('');

  const fetchBills = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId });
      if (storeFilter) params.set('storeId', storeFilter);
      if (searchQuery) params.set('search', searchQuery);
      const res = await fetch(`/api/billing/search?${params}`);
      if (res.ok) {
        const data = await res.json();
        setBills(data.bills || []);
        if (data.businessDate) setBusinessDate(data.businessDate);
      }
    } catch {}
    setLoading(false);
  }, [businessId, storeFilter, searchQuery]);

  useEffect(() => { fetchBills(); }, [fetchBills]);

  const openEdit = (bill: Bill) => {
    setEditingBill(bill);
    setEditPayment(bill.paymentMethod);
    setEditSplitPayments(bill.splitPayments || {});
    setEditAmount(String(bill.totalAmount));
    setEditTip(String(bill.tipAmount || 0));
    setEditClientName(bill.clientName || '');
    setEditReason('');
  };

  const handlePaymentChange = (method: string) => {
    setEditPayment(method);
    const amt = parseFloat(editAmount) || 0;
    const newSplit: Record<string, number> = {};
    PAYMENT_METHODS.forEach(p => { newSplit[p.id] = p.id === method ? amt : 0; });
    setEditSplitPayments(newSplit);
  };

  const saveEdit = async () => {
    if (!editingBill || !editReason.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/billing/${editingBill.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentMethod: editPayment,
          splitPayments: editSplitPayments,
          totalAmount: parseFloat(editAmount),
          tipAmount: parseFloat(editTip),
          clientName: editClientName,
          reason: editReason,
          editedBy: userId,
          businessId,
        }),
      });
      if (res.ok) {
        setEditingBill(null);
        await fetchBills();
      }
    } catch {}
    setSaving(false);
  };

  const handleVoid = async () => {
    if (!voidingBill || !voidReason.trim()) return;
    setSaving(true);
    try {
      await fetch(`/api/billing/${voidingBill.id}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: voidReason, voidedBy: userId, businessId }),
      });
      setVoidingBill(null);
      setVoidReason('');
      await fetchBills();
    } catch {}
    setSaving(false);
  };

  const formatTime = (t: string) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  const bdDisplay = businessDate ? new Date(businessDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Today';

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-black text-white">Fix Billing</h1>
          <p className="text-slate-400 text-sm">Edit bills for {bdDisplay}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search client, employee, phone..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
          />
        </div>
        {stores.length > 1 && (
          <select value={storeFilter} onChange={e => setStoreFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:border-indigo-500 outline-none">
            <option value="">All Stores</option>
            {stores.map(s => <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {/* Bills List */}
      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>
      ) : bills.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 rounded-2xl border border-slate-800">
          <Clock className="w-8 h-8 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 font-medium">No bills found</p>
          <p className="text-slate-600 text-sm mt-1">{searchQuery ? 'Try a different search' : 'No completed sessions for today'}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-slate-500">{bills.length} bill{bills.length !== 1 ? 's' : ''} found</p>
          {bills.map(bill => {
            const PayIcon = PAYMENT_METHODS.find(p => p.id === bill.paymentMethod)?.icon || Banknote;
            const payColor = PAYMENT_METHODS.find(p => p.id === bill.paymentMethod)?.color || 'text-slate-400';
            return (
              <div key={bill.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-white text-sm">{bill.clientName || 'Guest'}</span>
                      <span className="text-[10px] text-slate-500">{formatTime(bill.endTime)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {(bill.services || []).map((s, i) => (
                        <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{s.name} {formatINR(s.price)}</span>
                      ))}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>{bill.employeeName}</span>
                      <span>·</span>
                      <span>{bill.storeName}</span>
                      <span>·</span>
                      <span className={`flex items-center gap-1 ${payColor}`}>
                        <PayIcon className="w-3 h-3" /> {bill.paymentMethod}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-3">
                    <span className="text-lg font-black text-white">{formatINR(bill.totalAmount)}</span>
                    <button onClick={() => openEdit(bill)}
                      className="p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg border border-indigo-500/20 transition-colors">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editingBill && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-white">Edit Bill</h3>
              <button onClick={() => setEditingBill(null)} className="p-1 text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Client */}
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Client Name</label>
                <input value={editClientName} onChange={e => setEditClientName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 text-white text-sm outline-none" />
              </div>

              {/* Amount + Tip */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Amount (₹)</label>
                  <input type="number" value={editAmount} onChange={e => { setEditAmount(e.target.value); handlePaymentChange(editPayment); }}
                    className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 text-white text-sm outline-none" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Tip (₹)</label>
                  <input type="number" value={editTip} onChange={e => setEditTip(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 text-white text-sm outline-none" />
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-2">Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map(pm => {
                    const Icon = pm.icon;
                    const isSelected = editPayment === pm.id;
                    return (
                      <button key={pm.id} onClick={() => handlePaymentChange(pm.id)}
                        className={`p-3 rounded-xl border flex items-center gap-2 transition-all ${
                          isSelected ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-slate-800 border-slate-700 hover:border-slate-600'
                        }`}>
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-indigo-400' : 'text-slate-500'}`} />
                        <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-slate-400'}`}>{pm.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-indigo-400 ml-auto" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Split Payments */}
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-2">Split Payment (₹)</label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map(pm => (
                    <div key={pm.id} className="flex items-center gap-2">
                      <span className={`text-xs w-14 ${pm.color}`}>{pm.label}</span>
                      <input type="number" value={editSplitPayments[pm.id] || 0}
                        onChange={e => setEditSplitPayments(prev => ({ ...prev, [pm.id]: parseFloat(e.target.value) || 0 }))}
                        className="flex-1 bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-2 text-white text-sm outline-none" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Reason for Change *</label>
                <input value={editReason} onChange={e => setEditReason(e.target.value)}
                  placeholder="e.g., Wrong payment method — was UPI not CASH"
                  className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 text-white text-sm outline-none" />
              </div>

              {/* Void option */}
              <button onClick={() => { setEditingBill(null); setVoidingBill(editingBill); }}
                className="w-full py-2 text-red-400 hover:text-red-300 text-xs font-bold flex items-center justify-center gap-1.5">
                <Ban className="w-3.5 h-3.5" /> Void / Cancel This Bill
              </button>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-3">
              <button onClick={() => setEditingBill(null)} className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700">Cancel</button>
              <button onClick={saveEdit} disabled={saving || !editReason.trim()}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold rounded-xl flex items-center justify-center gap-2">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Confirmation */}
      {voidingBill && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-sm rounded-2xl shadow-2xl border border-red-500/30 p-6">
            <div className="text-center mb-4">
              <div className="w-14 h-14 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Ban className="w-7 h-7 text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-white">Void Bill?</h3>
              <p className="text-slate-400 text-sm mt-1">{voidingBill.clientName} — {formatINR(voidingBill.totalAmount)}</p>
            </div>
            <div className="mb-4">
              <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Reason *</label>
              <input value={voidReason} onChange={e => setVoidReason(e.target.value)} placeholder="Why is this bill being voided?"
                className="w-full bg-slate-800 border border-slate-600 focus:border-red-500 rounded-xl py-2 px-3 text-white text-sm outline-none" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setVoidingBill(null); setVoidReason(''); }} className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700">Cancel</button>
              <button onClick={handleVoid} disabled={saving || !voidReason.trim()}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-bold rounded-xl">Void Bill</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
