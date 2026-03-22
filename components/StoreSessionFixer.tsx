import React, { useState, useEffect } from 'react';
import { ArrowLeft, AlertTriangle, Check, Loader2, Store as StoreIcon, Clock, IndianRupee, RefreshCw } from 'lucide-react';
import { useToast } from '../src/contexts/ToastContext';

interface StoreSessionFixerProps {
  businessId: string;
  onBack: () => void;
}

interface StaleStore {
  storeId: string;
  storeName: string;
  operationDate: string;
  openedAt: string;
  openingCash: number;
  carryForwardCash: number;
  totalTransactions: number;
  transactionsOnWrongDate: number;
  totalRevenue: number;
}

export const StoreSessionFixer: React.FC<StoreSessionFixerProps> = ({ businessId, onBack }) => {
  const toast = useToast();
  const [staleStores, setStaleStores] = useState<StaleStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [fixing, setFixing] = useState<string | null>(null);
  const [today, setToday] = useState('');

  // Fix form state
  const [fixForm, setFixForm] = useState<Record<string, {
    closingCash: string;
    openToday: boolean;
    openingCash: string;
    reassign: boolean;
  }>>({});

  const fetchStaleStores = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/owner/stale-stores?businessId=${businessId}`);
      if (res.ok) {
        const data = await res.json();
        setStaleStores(data.staleStores || []);
        setToday(data.today || '');
        // Initialize form state
        const forms: any = {};
        (data.staleStores || []).forEach((s: StaleStore) => {
          forms[s.storeId] = {
            closingCash: String(s.carryForwardCash || 0),
            openToday: true,
            openingCash: String(s.carryForwardCash || 0),
            reassign: true,
          };
        });
        setFixForm(forms);
      }
    } catch (error) {
      console.error('Failed to fetch stale stores:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStaleStores(); }, [businessId]);

  const handleFix = async (storeId: string) => {
    const form = fixForm[storeId];
    if (!form) return;

    setFixing(storeId);
    try {
      const res = await fetch('/api/owner/fix-store-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          closingCash: form.closingCash ? parseFloat(form.closingCash) : null,
          openToday: form.openToday,
          openingCash: form.openToday ? parseFloat(form.openingCash || '0') : null,
          reassignTransactions: form.reassign,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success('Fixed! Actions: ' + data.actions.join(', '));
        await fetchStaleStores();
      }
    } catch (error) {
      console.error('Failed to fix:', error);
    } finally {
      setFixing(null);
    }
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white">Store Session Fixer</h1>
          <p className="text-slate-400 text-sm">Fix unclosed store sessions and reassign transactions</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchStaleStores} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={onBack} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      ) : staleStores.length === 0 ? (
        <div className="text-center py-20 bg-slate-900 rounded-3xl border border-slate-800">
          <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-emerald-400" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">All stores are clean!</h3>
          <p className="text-slate-400 text-sm">No unclosed sessions found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {staleStores.map(store => {
            const form = fixForm[store.storeId] || {};
            return (
              <div key={store.storeId} className="bg-slate-900 border border-amber-500/30 rounded-2xl overflow-hidden">
                {/* Header */}
                <div className="p-4 bg-amber-500/5 border-b border-amber-500/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-amber-500/10 rounded-xl">
                        <AlertTriangle className="w-5 h-5 text-amber-400" />
                      </div>
                      <div>
                        <h3 className="text-white font-bold">{store.storeName}</h3>
                        <p className="text-amber-400 text-xs">Opened {formatDate(store.operationDate)} — still not closed</p>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-amber-500/20 text-amber-400 text-xs font-bold rounded-full">STALE</span>
                  </div>
                </div>

                {/* Info */}
                <div className="p-4 grid grid-cols-3 gap-3">
                  <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700">
                    <IndianRupee className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
                    <p className="text-lg font-bold text-white">₹{Number(store.carryForwardCash).toLocaleString('en-IN')}</p>
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Cash Balance</p>
                  </div>
                  <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700">
                    <StoreIcon className="w-4 h-4 text-blue-400 mx-auto mb-1" />
                    <p className="text-lg font-bold text-white">{store.totalTransactions}</p>
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Transactions</p>
                  </div>
                  <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700">
                    <Clock className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                    <p className="text-lg font-bold text-white">{store.transactionsOnWrongDate}</p>
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Wrong Date</p>
                  </div>
                </div>

                {/* Fix Form */}
                <div className="p-4 border-t border-slate-800 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Closing Cash (₹)</label>
                      <input
                        type="number"
                        value={form.closingCash || ''}
                        onChange={e => setFixForm(prev => ({ ...prev, [store.storeId]: { ...prev[store.storeId], closingCash: e.target.value } }))}
                        className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Opening Cash (₹) — Today</label>
                      <input
                        type="number"
                        value={form.openingCash || ''}
                        onChange={e => setFixForm(prev => ({ ...prev, [store.storeId]: { ...prev[store.storeId], openingCash: e.target.value } }))}
                        disabled={!form.openToday}
                        className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm disabled:opacity-40"
                      />
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={form.openToday || false} onChange={e => setFixForm(prev => ({ ...prev, [store.storeId]: { ...prev[store.storeId], openToday: e.target.checked } }))} className="rounded" />
                      Open store for today
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={form.reassign || false} onChange={e => setFixForm(prev => ({ ...prev, [store.storeId]: { ...prev[store.storeId], reassign: e.target.checked } }))} className="rounded" />
                      Reassign today's transactions
                    </label>
                  </div>
                  <button
                    onClick={() => handleFix(store.storeId)}
                    disabled={fixing === store.storeId}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    {fixing === store.storeId ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    Fix This Store
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
