import React, { useState, useEffect } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Wallet, Check, Clock } from 'lucide-react';
import { formatCurrency } from '../constants';

interface SalaryHistoryProps {
  currentUser: { id?: string; staffId?: string; businessId?: string; storeId?: string; name?: string; userType?: string };
  onBack?: () => void;
}

export const SalaryHistory: React.FC<SalaryHistoryProps> = ({ currentUser, onBack }) => {
  const isOwner = currentUser.userType === 'owner';
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [y, m] = month.split('-').map(Number);
  const periodStart = `${y}-${String(m).padStart(2, '0')}-01`;
  const periodEnd = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const monthLabel = new Date(y, m - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  useEffect(() => {
    if (!currentUser.businessId) return;
    setLoading(true);
    fetch(`/api/salary-disbursements?businessId=${currentUser.businessId}&periodStart=${periodStart}&periodEnd=${periodEnd}`)
      .then(r => r.json())
      .then(j => {
        const all = j.data?.disbursements || [];
        // Employees see only their own; owners see all
        const filtered = isOwner ? all : all.filter((d: any) => d.staffId === currentUser.id || d.staffId === currentUser.staffId);
        setRecords(filtered);
      })
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  }, [currentUser.businessId, currentUser.id, currentUser.staffId, periodStart, periodEnd, isOwner]);

  const handlePrev = () => {
    const d = new Date(y, m - 2);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const handleNext = () => {
    const d = new Date(y, m);
    const now = new Date();
    if (d <= now) setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const totalDisbursed = records.reduce((sum, r) => sum + (r.netPayout || 0), 0);

  return (
    <div className="animate-in fade-in duration-500 space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </button>
        )}
        <div className="flex-1">
          <h1 className="text-xl font-black text-white">{isOwner ? 'Salary Disbursements' : 'My Salary'}</h1>
          <p className="text-slate-400 text-xs">Payslip records by month</p>
        </div>
      </div>

      {/* Month picker */}
      <div className="flex items-center justify-center gap-4">
        <button onClick={handlePrev} className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronLeft className="w-4 h-4 text-slate-300" /></button>
        <span className="text-sm font-bold text-white min-w-[140px] text-center">{monthLabel}</span>
        <button onClick={handleNext} className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronRight className="w-4 h-4 text-slate-300" /></button>
      </div>

      {/* Summary */}
      {records.length > 0 && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-center">
          <p className="text-[10px] font-bold text-emerald-400/70 uppercase tracking-wider">Total Disbursed</p>
          <p className="text-2xl font-black text-emerald-400">{formatCurrency(totalDisbursed)}</p>
          <p className="text-xs text-slate-500 mt-1">{records.length} staff member{records.length !== 1 ? 's' : ''}</p>
        </div>
      )}

      {/* Records */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : records.length === 0 ? (
        <div className="text-center py-12">
          <Wallet className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 text-sm">No salary disbursed for {monthLabel}</p>
          <p className="text-slate-500 text-xs mt-1">Salaries will appear here once disbursed by the owner</p>
        </div>
      ) : (
        <div className="space-y-2">
          {records.map((r: any) => (
            <div key={r.id} className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-sm font-bold text-white">{r.staffName}</p>
                  <p className="text-[10px] text-slate-500">{r.paymentMethod || 'CASH'} • {new Date(r.disbursedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Paid</span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-400"><span>Gross Salary</span><span className="text-white">{formatCurrency(r.grossSalary)}</span></div>
                {r.commissions > 0 && <div className="flex justify-between text-slate-400"><span>+ Commissions</span><span className="text-emerald-400">{formatCurrency(r.commissions)}</span></div>}
                {r.totalAdvances > 0 && <div className="flex justify-between text-slate-400"><span>- Advances</span><span className="text-red-400">-{formatCurrency(r.totalAdvances)}</span></div>}
                {r.leaveDeductions > 0 && <div className="flex justify-between text-slate-400"><span>- Leave Deductions</span><span className="text-red-400">-{formatCurrency(r.leaveDeductions)}</span></div>}
                <div className="flex justify-between border-t border-slate-700 pt-1.5 mt-1">
                  <span className="font-bold text-emerald-400">Net Payout</span>
                  <span className="font-black text-emerald-400">{formatCurrency(r.netPayout)}</span>
                </div>
              </div>
              {r.notes && <p className="text-[10px] text-slate-500 mt-2 italic">{r.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
