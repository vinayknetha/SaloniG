import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Search, Loader2, Pencil, X, Check, Ban, Banknote, Smartphone, CreditCard, Globe, Clock, ChevronLeft, ChevronRight, CalendarDays, History, ArrowRight, Receipt, Percent, Tag } from 'lucide-react';
import { useToast } from '../src/contexts/ToastContext';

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
  receiptNumber?: string;
  discountPercentage?: number;
  discountAmount?: number;
  discountReason?: string;
  productSales?: { productName: string; quantity: number; unitPrice: number; totalAmount: number }[];
  productSalesTotal?: number;
}

const PAYMENT_METHODS = [
  { id: 'CASH', label: 'Cash', icon: Banknote, color: 'text-emerald-400' },
  { id: 'UPI', label: 'UPI', icon: Smartphone, color: 'text-blue-400' },
  { id: 'CARD', label: 'Card', icon: CreditCard, color: 'text-orange-400' },
  { id: 'ONLINE', label: 'Online', icon: Globe, color: 'text-purple-400' },
];

const formatINR = (n: number) => `₹${(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const BillingFixer: React.FC<BillingFixerProps> = ({ businessId, stores, userId, onBack }) => {
  const toast = useToast();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [businessDate, setBusinessDate] = useState('');
  const [storeFilter, setStoreFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [voidingBill, setVoidingBill] = useState<Bill | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [editableDate, setEditableDate] = useState('');
  const [billTab, setBillTab] = useState<'all' | 'edited'>('all');
  const [auditBill, setAuditBill] = useState<Bill | null>(null);
  const [auditLog, setAuditLog] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Edit form
  const [editPayment, setEditPayment] = useState('');
  const [editSplitPayments, setEditSplitPayments] = useState<Record<string, number>>({});
  const [editAmount, setEditAmount] = useState('');
  const [editTip, setEditTip] = useState('');
  const [editClientName, setEditClientName] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editDiscountPct, setEditDiscountPct] = useState('');
  const [editDiscountAmt, setEditDiscountAmt] = useState('');
  const [editDiscountReason, setEditDiscountReason] = useState('');
  const [voidReason, setVoidReason] = useState('');

  const formatDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const isToday = (d: Date) => formatDateStr(d) === formatDateStr(new Date());

  const fetchBills = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId, date: formatDateStr(selectedDate) });
      if (storeFilter) params.set('storeId', storeFilter);
      if (searchQuery) params.set('search', searchQuery);
      const res = await fetch(`/api/billing/search?${params}`);
      if (res.ok) {
        const data = await res.json();
        setBills(data.bills || []);
        if (data.businessDate) setBusinessDate(data.businessDate);
        if (data.editableDate) setEditableDate(data.editableDate);
      }
    } catch {}
    setLoading(false);
  }, [businessId, storeFilter, searchQuery, selectedDate]);

  const fetchAuditLog = async (billId: string) => {
    setAuditLoading(true);
    try {
      const res = await fetch(`/api/billing/${billId}/audit`);
      if (res.ok) setAuditLog(await res.json());
    } catch {}
    setAuditLoading(false);
  };

  const goDay = (offset: number) => {
    setSelectedDate(prev => {
      const d = new Date(prev);
      d.setDate(d.getDate() + offset);
      if (d > new Date()) return prev;
      return d;
    });
  };

  useEffect(() => { fetchBills(); }, [fetchBills]);

  const openEdit = (bill: Bill) => {
    setEditingBill(bill);
    setEditPayment(bill.paymentMethod);
    setEditSplitPayments(bill.splitPayments || {});
    setEditAmount(String(parseFloat(String(bill.totalAmount)) + (bill.productSalesTotal || 0)));
    setEditTip(String(bill.tipAmount || 0));
    setEditClientName(bill.clientName || '');
    setEditDiscountPct(String(bill.discountPercentage || 0));
    setEditDiscountAmt(String(bill.discountAmount || 0));
    setEditDiscountReason(bill.discountReason || '');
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
          discountPercentage: parseFloat(editDiscountPct) || 0,
          discountAmount: parseFloat(editDiscountAmt) || 0,
          discountReason: editDiscountReason,
          reason: editReason,
          editedBy: userId,
          businessId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEditingBill(null);
        toast.success('Bill Updated', 'Changes saved and receipt updated');
        await fetchBills();
      } else {
        toast.error(data.message || 'Failed to save changes');
      }
    } catch (e) {
      toast.error('Failed to save changes');
    }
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
  const formatDate = (t: string) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const bdDisplay = businessDate ? new Date(businessDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Today';

  const canEdit = editableDate && formatDateStr(selectedDate) === editableDate;

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-black text-white">Fix Billing</h1>
          <p className="text-slate-400 text-sm">Edit bills for {bdDisplay}</p>
        </div>
      </div>

      {/* Date Picker */}
      <div className="flex items-center justify-center bg-slate-800/50 border border-slate-700 rounded-xl p-2">
        <button onClick={() => goDay(-1)} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 px-4 min-w-[200px] justify-center text-sm font-bold text-slate-200">
          <CalendarDays className="w-4 h-4 text-amber-400" />
          {isToday(selectedDate) ? 'Today' : selectedDate.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          {isToday(selectedDate) && <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-bold">TODAY</span>}
        </div>
        <button onClick={() => goDay(1)} disabled={isToday(selectedDate)} className={`p-2 rounded-lg transition-colors ${isToday(selectedDate) ? 'text-slate-600 cursor-not-allowed' : 'hover:bg-slate-700 text-slate-400 hover:text-white'}`}>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search client, employee, receipt #, amount, service..."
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

      {/* All / Edited Tabs */}
      <div className="flex gap-1 bg-slate-800 p-1 rounded-xl w-fit">
        <button onClick={() => setBillTab('all')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${billTab === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          All {bills.length > 0 && <span className="ml-1 text-xs opacity-70">({bills.length})</span>}
        </button>
        <button onClick={() => setBillTab('edited')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${billTab === 'edited' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Edited {bills.filter((b: any) => b.isEdited).length > 0 && <span className="ml-1 text-xs opacity-70">({bills.filter((b: any) => b.isEdited).length})</span>}
        </button>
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
          {(() => {
            const filteredBills = billTab === 'edited' ? bills.filter((b: any) => b.isEdited) : bills;
            if (filteredBills.length === 0 && billTab === 'edited') {
              return (
                <div className="text-center py-12 bg-slate-900 rounded-2xl border border-slate-800">
                  <Check className="w-8 h-8 text-emerald-500 mx-auto mb-3" />
                  <p className="text-slate-400 font-medium">No edited bills</p>
                  <p className="text-slate-600 text-sm mt-1">All bills are in their original state</p>
                </div>
              );
            }
            return <>
          <p className="text-xs text-slate-500">{filteredBills.length} bill{filteredBills.length !== 1 ? 's' : ''} {billTab === 'edited' ? 'edited' : 'found'}</p>
          {filteredBills.map((bill: any) => {
            const PayIcon = PAYMENT_METHODS.find(p => p.id === bill.paymentMethod)?.icon || Banknote;
            const payColor = PAYMENT_METHODS.find(p => p.id === bill.paymentMethod)?.color || 'text-slate-400';
            return (
              <div key={bill.id}
                onClick={() => canEdit ? openEdit(bill) : undefined}
                className={`bg-slate-900 border border-slate-800 rounded-xl p-4 transition-colors ${canEdit ? 'hover:border-indigo-500/40 cursor-pointer' : ''}`}>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    {/* Receipt number + time row */}
                    <div className="flex items-center gap-2 mb-1.5">
                      {bill.receiptNumber ? (
                        <span className="text-[11px] font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <Receipt className="w-3 h-3" />
                          {bill.receiptNumber}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-600 bg-slate-800 px-2 py-0.5 rounded-md">No receipt</span>
                      )}
                      <span className="text-[10px] text-slate-500">{formatTime(bill.endTime)}</span>
                      {bill.isEdited && <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">EDITED</span>}
                    </div>
                    {/* Client name */}
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-white text-sm">{bill.clientName || 'Guest'}</span>
                    </div>
                    {/* Services */}
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {(bill.services || []).map((s: any, i: number) => (
                        <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{s.name} {formatINR(s.price)}</span>
                      ))}
                    </div>
                    {/* Product sales */}
                    {bill.productSales && bill.productSales.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-1.5">
                        {bill.productSales.map((p, i) => (
                          <span key={`p${i}`} className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400">🛒 {p.productName} ×{p.quantity} {formatINR(p.totalAmount)}</span>
                        ))}
                      </div>
                    )}
                    {/* Discount badge */}
                    {(bill.discountPercentage > 0 || bill.discountAmount > 0) && (
                      <div className="flex items-center gap-1 mb-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 flex items-center gap-1">
                          <Tag className="w-2.5 h-2.5" />
                          {bill.discountPercentage > 0 ? `${bill.discountPercentage}% off` : ''} {bill.discountAmount > 0 ? `(-${formatINR(bill.discountAmount)})` : ''}
                        </span>
                      </div>
                    )}
                    {/* Meta row */}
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
                  <div className="flex items-center gap-1.5 ml-3">
                    <span className="text-lg font-black text-white">{formatINR(parseFloat(String(bill.totalAmount)) + (bill.productSalesTotal || 0))}</span>
                    <button onClick={(e) => { e.stopPropagation(); setAuditBill(bill); fetchAuditLog(bill.id); }}
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg border border-slate-700 transition-colors"
                      title="Change History">
                      <History className="w-3.5 h-3.5" />
                    </button>
                    {canEdit ? (
                      <button onClick={(e) => { e.stopPropagation(); openEdit(bill); }}
                        className="p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg border border-indigo-500/20 transition-colors"
                        title="Edit Bill">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="p-2 bg-slate-800 text-slate-600 rounded-lg border border-slate-700 cursor-not-allowed" title="Can only edit current business day bills">
                        <Pencil className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </>;
          })()}
        </div>
      )}

      {/* Edit Receipt Modal */}
      {editingBill && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            {/* Receipt-style header */}
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-center flex-shrink-0">
              <h2 className="text-lg font-black text-white">Edit Receipt</h2>
              {editingBill.receiptNumber && (
                <p className="text-indigo-100 text-xs font-mono font-bold">{editingBill.receiptNumber}</p>
              )}
              <p className="text-indigo-200/70 text-[10px]">{editingBill.storeName}</p>
            </div>

            {/* Receipt body */}
            <div className="p-4 overflow-y-auto flex-1">
              {/* Receipt meta (read-only) */}
              <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                {editingBill.receiptNumber && (
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">Receipt #</span>
                    <span className="text-slate-800 font-bold font-mono">{editingBill.receiptNumber}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-500">Date</span>
                  <span className="text-slate-800 font-medium">{formatDate(editingBill.endTime)} {formatTime(editingBill.endTime)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Staff</span>
                  <span className="text-slate-800 font-medium">{editingBill.employeeName}</span>
                </div>
              </div>

              {/* Client name (editable) */}
              <div className="border-b border-dashed border-slate-300 pb-3 mb-3">
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Client</label>
                <input value={editClientName} onChange={e => setEditClientName(e.target.value)}
                  className="w-full bg-slate-100 border border-slate-200 focus:border-indigo-400 rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none font-bold" />
              </div>

              {/* Services (read-only) */}
              <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Services</h4>
                {(editingBill.services || []).length > 0 ? (editingBill.services || []).map((svc: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-xs mb-1">
                    <span className="text-slate-700">{idx + 1}. {svc.name}</span>
                    <span className="text-slate-800 font-medium">₹{Number(svc.price || 0).toFixed(0)}</span>
                  </div>
                )) : (
                  <p className="text-xs text-slate-400">No services listed</p>
                )}
              </div>

              {/* Discount (editable) */}
              <div className="border-b border-dashed border-slate-300 pb-3 mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2 flex items-center gap-1">
                  <Percent className="w-3 h-3" /> Discount
                </h4>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Percentage (%)</label>
                    <input type="number" value={editDiscountPct} onChange={e => setEditDiscountPct(e.target.value)}
                      className="w-full bg-slate-100 border border-slate-200 focus:border-indigo-400 rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">Amount (₹)</label>
                    <input type="number" value={editDiscountAmt} onChange={e => setEditDiscountAmt(e.target.value)}
                      className="w-full bg-slate-100 border border-slate-200 focus:border-indigo-400 rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none" />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Discount Reason</label>
                  <input value={editDiscountReason} onChange={e => setEditDiscountReason(e.target.value)}
                    placeholder="e.g., Loyalty customer, coupon"
                    className="w-full bg-slate-100 border border-slate-200 focus:border-indigo-400 rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none placeholder-slate-400" />
                </div>
              </div>

              {/* Amount + Tip (editable) */}
              <div className="border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Total Amount (₹)</label>
                    <input type="number" value={editAmount} onChange={e => { setEditAmount(e.target.value); handlePaymentChange(editPayment); }}
                      className="w-full bg-slate-100 border border-slate-200 focus:border-indigo-400 rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Tip (₹)</label>
                    <input type="number" value={editTip} onChange={e => setEditTip(e.target.value)}
                      className="w-full bg-slate-100 border border-slate-200 focus:border-indigo-400 rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none" />
                  </div>
                </div>
              </div>

              {/* Payment Method (editable) */}
              <div className="border-b border-dashed border-slate-300 pb-3 mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Payment Method</h4>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map(pm => {
                    const Icon = pm.icon;
                    const isSelected = editPayment === pm.id;
                    return (
                      <button key={pm.id} onClick={() => handlePaymentChange(pm.id)}
                        className={`p-2 rounded-lg border flex items-center gap-2 transition-all text-sm ${
                          isSelected ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-bold' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                        }`}>
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-indigo-500' : 'text-slate-400'}`} />
                        {pm.label}
                        {isSelected && <Check className="w-3.5 h-3.5 text-indigo-500 ml-auto" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Split Payments */}
              <div className="border-b border-dashed border-slate-300 pb-3 mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Split Payment (₹)</h4>
                <div className="grid grid-cols-4 gap-1.5">
                  {PAYMENT_METHODS.map(pm => (
                    <div key={pm.id} className="flex flex-col items-center gap-0.5">
                      <span className="text-[9px] text-slate-500 font-medium">{pm.label}</span>
                      <input type="number" value={editSplitPayments[pm.id] || 0}
                        onChange={e => setEditSplitPayments(prev => ({ ...prev, [pm.id]: parseFloat(e.target.value) || 0 }))}
                        className="w-full bg-slate-100 border border-slate-200 rounded-lg py-1 px-1.5 text-slate-800 text-xs text-center outline-none" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Void option */}
              <button onClick={() => { setEditingBill(null); setVoidingBill(editingBill); }}
                className="w-full py-2 text-red-500 hover:text-red-600 text-xs font-bold flex items-center justify-center gap-1.5">
                <Ban className="w-3.5 h-3.5" /> Void / Cancel This Bill
              </button>
            </div>

            {/* Sticky footer: reason + actions — always visible */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex-shrink-0 space-y-2">
              <div>
                <label className="text-[10px] font-bold text-red-500 uppercase block mb-1">Reason for Change *</label>
                <input id="edit-reason-input" value={editReason} onChange={e => setEditReason(e.target.value)}
                  placeholder="e.g., Wrong payment method — was UPI not CASH"
                  className={`w-full bg-white border rounded-lg py-1.5 px-2.5 text-slate-800 text-sm outline-none placeholder-slate-400 transition-colors ${
                    !editReason.trim() ? 'border-red-300 focus:border-red-400' : 'border-slate-200 focus:border-indigo-400'
                  }`} />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setEditingBill(null)} className="flex-1 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl transition-colors text-sm">
                  Cancel
                </button>
                <button onClick={() => {
                    if (!editReason.trim()) {
                      document.getElementById('edit-reason-input')?.focus();
                      return;
                    }
                    saveEdit();
                  }} disabled={saving}
                  className={`flex-1 py-2.5 font-bold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm ${
                    !editReason.trim() ? 'bg-slate-300 text-slate-400' : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Modal */}
      {auditBill && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white">Change History</h3>
                <p className="text-xs text-slate-500">
                  {auditBill.receiptNumber && <span className="text-indigo-400 font-mono mr-2">{auditBill.receiptNumber}</span>}
                  {auditBill.clientName} — {formatINR(auditBill.totalAmount)}
                </p>
              </div>
              <button onClick={() => { setAuditBill(null); setAuditLog([]); }} className="p-1 text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {auditLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>
              ) : auditLog.length === 0 ? (
                <div className="text-center py-12">
                  <Check className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">No changes — original bill</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {auditLog.map((entry: any, i: number) => {
                    const before = typeof entry.before === 'string' ? JSON.parse(entry.before) : entry.before;
                    const after = typeof entry.after === 'string' ? JSON.parse(entry.after) : entry.after;
                    const changedAt = new Date(entry.changedAt);

                    // Calculate diffs
                    const diffs: { field: string; from: string; to: string }[] = [];
                    if (before && after) {
                      if (before.payment_method !== after.payment_method) {
                        diffs.push({ field: 'Payment', from: before.payment_method, to: after.payment_method });
                      }
                      if (String(before.total_amount) !== String(after.total_amount)) {
                        diffs.push({ field: 'Amount', from: `₹${before.total_amount}`, to: `₹${after.total_amount}` });
                      }
                      if (String(before.tip_amount) !== String(after.tip_amount)) {
                        diffs.push({ field: 'Tip', from: `₹${before.tip_amount}`, to: `₹${after.tip_amount}` });
                      }
                      if (before.client_name !== after.client_name) {
                        diffs.push({ field: 'Client', from: before.client_name, to: after.client_name });
                      }
                      if (String(before.discount_percentage || 0) !== String(after.discount_percentage || 0)) {
                        diffs.push({ field: 'Discount %', from: `${before.discount_percentage || 0}%`, to: `${after.discount_percentage || 0}%` });
                      }
                      if (String(before.discount_amount || 0) !== String(after.discount_amount || 0)) {
                        diffs.push({ field: 'Discount ₹', from: `₹${before.discount_amount || 0}`, to: `₹${after.discount_amount || 0}` });
                      }
                      if (JSON.stringify(before.split_payments) !== JSON.stringify(after.split_payments)) {
                        diffs.push({ field: 'Split', from: JSON.stringify(before.split_payments), to: JSON.stringify(after.split_payments) });
                      }
                      if (before.status !== after.status) {
                        diffs.push({ field: 'Status', from: before.status, to: after.status });
                      }
                    }

                    return (
                      <div key={entry.id || i} className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            entry.actionType === 'voided' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {entry.actionType === 'voided' ? 'Voided' : 'Edited'}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {changedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} {changedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}
                          </span>
                        </div>

                        {/* Delta/Diff */}
                        {diffs.length > 0 && (
                          <div className="space-y-1.5 mb-2">
                            {diffs.map((d, j) => (
                              <div key={j} className="flex items-center gap-2 text-xs">
                                <span className="text-slate-500 w-20 shrink-0">{d.field}</span>
                                <span className="text-red-400 line-through bg-red-500/10 px-1.5 py-0.5 rounded">{d.from || '—'}</span>
                                <ArrowRight className="w-3 h-3 text-slate-600 shrink-0" />
                                <span className="text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">{d.to || '—'}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Reason + Who */}
                        <div className="flex items-center gap-2 text-[10px] text-slate-500">
                          <span>By: {entry.changedBy}</span>
                          {entry.reason && <span>· Reason: <span className="text-slate-400">{entry.reason}</span></span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
              <p className="text-slate-400 text-sm mt-1">
                {voidingBill.receiptNumber && <span className="text-indigo-400 font-mono mr-1">{voidingBill.receiptNumber}</span>}
                {voidingBill.clientName} — {formatINR(voidingBill.totalAmount)}
              </p>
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
