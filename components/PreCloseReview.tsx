import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../constants';
import { Store } from '../types';
import { X, AlertTriangle, Check, Loader2, User, ArrowDownCircle, ArrowUpCircle, HandCoins, CreditCard, Smartphone, Banknote, Building2 } from 'lucide-react';

interface PreCloseData {
  operationDate: string;
  openingCash: number;
  openedAt: string;
  openedByName: string;
  employees: Array<{
    employeeId: string;
    name: string;
    sessions: number;
    total: number;
    tips: number;
    cash: number;
    upi: number;
    card: number;
    online: number;
    credit: number;
  }>;
  totalSessions: number;
  totalRevenue: number;
  totalCash: number;
  totalUpi: number;
  totalCard: number;
  totalOnline: number;
  totalCredit: number;
  totalTips: number;
  cashOps: Array<{ type: string; category: string; amount: number; description: string; performedBy: string }>;
  totalCashIn: number;
  totalCashOut: number;
  advances: Array<{ name: string; amount: number }>;
  totalAdvances: number;
  expectedBalance: number;
}

interface PreCloseReviewProps {
  storeId: string;
  businessId: string;
  storeName: string;
  onConfirmClose: (physicalCash: number) => void;
  onCancel: () => void;
}

export const PreCloseReview: React.FC<PreCloseReviewProps> = ({ storeId, businessId, storeName, onConfirmClose, onCancel }) => {
  const [data, setData] = useState<PreCloseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [physicalCash, setPhysicalCash] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchReview = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/store-operations/pre-close-review/${storeId}?businessId=${businessId}`);
        if (res.ok) {
          const result = await res.json();
          setData(result.data);
          setPhysicalCash(String(Math.round(result.data.expectedBalance)));
        } else {
          const err = await res.json();
          setError(err.message || 'Failed to load review');
        }
      } catch {
        setError('Network error');
      }
      setLoading(false);
    };
    fetchReview();
  }, [storeId, businessId]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center">
        <div className="bg-slate-900 rounded-2xl p-8 flex items-center gap-3 text-white">
          <Loader2 className="w-6 h-6 animate-spin" /> Loading day summary...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center">
          <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-white font-bold mb-2">Cannot Close Store</p>
          <p className="text-slate-400 text-sm mb-4">{error}</p>
          <button onClick={onCancel} className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold">Go Back</button>
        </div>
      </div>
    );
  }

  const variance = parseFloat(physicalCash || '0') - data.expectedBalance;
  const dateLabel = new Date(data.operationDate).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-slate-900 border-b border-slate-700 p-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-lg font-bold text-white">Store Closing Review</h2>
            <p className="text-slate-400 text-xs">{storeName} · {dateLabel}</p>
          </div>
          <button onClick={onCancel} className="text-slate-400 hover:text-white p-1"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-4 space-y-4">
          {/* Opening */}
          <div className="flex justify-between items-center bg-slate-800/50 rounded-xl p-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-400" />
              <span className="text-sm text-slate-300">Opening Balance</span>
            </div>
            <span className="text-white font-bold">{formatCurrency(data.openingCash)}</span>
          </div>

          {/* Sessions by Employee */}
          <div className="bg-slate-800/50 rounded-xl p-3 space-y-2">
            <div className="flex justify-between items-center mb-1">
              <h3 className="text-xs font-bold text-slate-500 uppercase">Sessions ({data.totalSessions})</h3>
              <span className="text-emerald-400 font-bold text-sm">{formatCurrency(data.totalRevenue)}</span>
            </div>
            {data.employees.map(emp => (
              <div key={emp.employeeId} className="flex justify-between items-center text-sm py-1 border-t border-slate-700/30">
                <div>
                  <span className="text-white font-medium">{emp.name}</span>
                  <span className="text-slate-500 text-xs ml-2">({emp.sessions} sess)</span>
                </div>
                <div className="text-right">
                  <span className="text-white font-bold">{formatCurrency(emp.total)}</span>
                  <div className="text-[10px] text-slate-500">
                    {emp.cash > 0 && <span className="text-green-400">₹{emp.cash} cash</span>}
                    {emp.upi > 0 && <span className="text-violet-400 ml-1">₹{emp.upi} UPI</span>}
                    {emp.credit > 0 && <span className="text-amber-400 ml-1">₹{emp.credit} credit</span>}
                  </div>
                </div>
              </div>
            ))}
            {data.employees.length === 0 && <p className="text-slate-500 text-sm italic">No sessions today</p>}
          </div>

          {/* Payment Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-2 text-center">
              <Banknote className="w-4 h-4 text-green-400 mx-auto mb-1" />
              <p className="text-green-400 font-bold text-sm">{formatCurrency(data.totalCash)}</p>
              <p className="text-[10px] text-slate-500">Cash</p>
            </div>
            <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-2 text-center">
              <Smartphone className="w-4 h-4 text-violet-400 mx-auto mb-1" />
              <p className="text-violet-400 font-bold text-sm">{formatCurrency(data.totalUpi)}</p>
              <p className="text-[10px] text-slate-500">UPI</p>
            </div>
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-2 text-center">
              <CreditCard className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-blue-400 font-bold text-sm">{formatCurrency(data.totalCard + data.totalOnline)}</p>
              <p className="text-[10px] text-slate-500">Card/Online</p>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2 text-center">
              <AlertTriangle className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <p className="text-amber-400 font-bold text-sm">{formatCurrency(data.totalCredit)}</p>
              <p className="text-[10px] text-slate-500">Credit</p>
            </div>
          </div>

          {/* Cash Operations */}
          {data.cashOps.length > 0 && (
            <div className="bg-slate-800/50 rounded-xl p-3 space-y-1.5">
              <h3 className="text-xs font-bold text-slate-500 uppercase mb-1">Cash Operations</h3>
              {data.cashOps.map((op, i) => (
                <div key={i} className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    {op.type === 'IN' ? <ArrowDownCircle className="w-3.5 h-3.5 text-emerald-400" /> : <ArrowUpCircle className="w-3.5 h-3.5 text-red-400" />}
                    <span className="text-slate-300">{op.category}{op.description ? `: ${op.description}` : ''}</span>
                  </div>
                  <span className={`font-bold ${op.type === 'IN' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {op.type === 'IN' ? '+' : '-'}{formatCurrency(op.amount)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between text-xs text-slate-400 border-t border-slate-700/30 pt-1">
                <span>Cash In: +{formatCurrency(data.totalCashIn)}</span>
                <span>Cash Out: -{formatCurrency(data.totalCashOut)}</span>
              </div>
            </div>
          )}

          {/* Advances */}
          {data.advances.length > 0 && (
            <div className="bg-slate-800/50 rounded-xl p-3 space-y-1.5">
              <h3 className="text-xs font-bold text-slate-500 uppercase mb-1">Cash Advances</h3>
              {data.advances.map((adv, i) => (
                <div key={i} className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <HandCoins className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-slate-300">{adv.name}</span>
                  </div>
                  <span className="text-red-400 font-bold">-{formatCurrency(adv.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between text-xs text-slate-400 border-t border-slate-700/30 pt-1">
                <span>Total Advances</span>
                <span>-{formatCurrency(data.totalAdvances)}</span>
              </div>
            </div>
          )}

          {/* Expected Balance */}
          <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4">
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-bold text-white">Expected Cash in Drawer</span>
              <span className="text-xl font-black text-indigo-400">{formatCurrency(data.expectedBalance)}</span>
            </div>
            <div className="text-[10px] text-slate-400 space-y-0.5">
              <div className="flex justify-between"><span>Opening</span><span>{formatCurrency(data.openingCash)}</span></div>
              <div className="flex justify-between"><span>+ Cash from sales</span><span>+{formatCurrency(data.totalCash)}</span></div>
              {data.totalCashIn > 0 && <div className="flex justify-between"><span>+ Cash-in</span><span>+{formatCurrency(data.totalCashIn)}</span></div>}
              {data.totalCashOut > 0 && <div className="flex justify-between"><span>- Expenses</span><span>-{formatCurrency(data.totalCashOut)}</span></div>}
              {data.totalAdvances > 0 && <div className="flex justify-between"><span>- Advances</span><span>-{formatCurrency(data.totalAdvances)}</span></div>}
            </div>
          </div>

          {/* Physical Cash Count */}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 space-y-3">
            <label className="text-sm font-bold text-white block">Physical Cash Count (₹)</label>
            <input
              type="number"
              value={physicalCash}
              onChange={e => setPhysicalCash(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 px-4 text-white text-lg font-bold text-center focus:border-indigo-500 outline-none"
              placeholder="Enter actual cash"
            />
            {physicalCash && (
              <div className={`text-center text-sm font-bold ${Math.abs(variance) < 1 ? 'text-emerald-400' : Math.abs(variance) <= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                {Math.abs(variance) < 1 ? 'Exact match ✓' : variance > 0 ? `+${formatCurrency(variance)} over` : `${formatCurrency(variance)} short`}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button onClick={onCancel}
              className="flex-1 py-3 bg-slate-800 text-slate-400 rounded-xl font-bold text-sm">
              Go Back & Fix
            </button>
            <button
              onClick={() => onConfirmClose(parseFloat(physicalCash) || data.expectedBalance)}
              className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2">
              <Check className="w-4 h-4" /> Confirm Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
