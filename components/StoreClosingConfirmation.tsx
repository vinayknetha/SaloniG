import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DoorClosed,
  IndianRupee,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Check
} from 'lucide-react';
import { formatCurrency } from '../constants';

interface StoreClosingConfirmationProps {
  storeName: string;
  storeId: string;
  businessId: string;
  currentUser: {
    id: string;
    staffId?: string;
    name: string;
    role: string;
    canConfirmClosing?: boolean;
  };
  onClose: () => void;
  onConfirmClose: (data: ClosingConfirmationData) => Promise<boolean>;
}

interface ClosingConfirmationData {
  physicalCashCount: number;
  expectedBalance: number;
  variance: number;
  varianceNotes?: string;
  confirmedBy: string;
}

interface DailySummary {
  openingBalance: number;
  totalCashIn: number;
  totalCashOut: number;
  totalSalesCash: number;
  totalSalesUpi: number;
  totalSalesOnline: number;
  totalSalesCard: number;
  totalAdvancesPaid: number;
  expectedBalance: number;
}

// Auto-approval threshold in currency units
const AUTO_APPROVE_THRESHOLD = 20;

export const StoreClosingConfirmation: React.FC<StoreClosingConfirmationProps> = ({
  storeName,
  storeId,
  businessId,
  currentUser,
  onClose,
  onConfirmClose
}) => {
  const { t } = useTranslation(['cash', 'common']);
  const [step, setStep] = useState<'entry' | 'review' | 'submitting' | 'success'>('entry');
  const [physicalCashCount, setPhysicalCashCount] = useState('');
  const [varianceNotes, setVarianceNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<DailySummary | null>(null);

  // Fetch today's cash summary
  useEffect(() => {
    const fetchSummary = async () => {
      setLoading(true);
      setError(null);
      try {
        // Get today's date in local timezone
        const today = new Date().toISOString().split('T')[0];

        // Fetch galla daily records
        const gallaResponse = await fetch(`/api/galla/daily?storeId=${storeId}&date=${today}&businessId=${businessId}`);

        // Fetch today's service sales
        const salesResponse = await fetch(`/api/service-history?storeId=${storeId}&businessId=${businessId}`);

        let openingBalance = 0;
        let totalCashIn = 0;
        let totalCashOut = 0;

        if (gallaResponse.ok) {
          const gallaData = await gallaResponse.json();
          if (gallaData.length > 0) {
            const todayRecord = gallaData[0];
            openingBalance = todayRecord.openingBalance || 0;
            totalCashIn = todayRecord.totalCashIn || 0;
            totalCashOut = todayRecord.totalCashOut || 0;
          }
        }

        // Calculate sales from service history
        let totalSalesCash = 0;
        let totalSalesUpi = 0;
        let totalSalesOnline = 0;
        let totalSalesCard = 0;
        // CREDIT intentionally excluded from closing totals — no money was actually received

        if (salesResponse.ok) {
          const salesData = await salesResponse.json();
          const sessions = Array.isArray(salesData) ? salesData : (salesData.data || []);

          // Filter today's sessions for this store
          sessions.forEach((session: any) => {
            const sessionDate = new Date(session.endTime).toISOString().split('T')[0];
            if (sessionDate === today && session.storeId === storeId) {
              if (session.splitPayments) {
                totalSalesCash += session.splitPayments.CASH || 0;
                totalSalesUpi += session.splitPayments.UPI || 0;
                totalSalesOnline += session.splitPayments.ONLINE || 0;
                totalSalesCard += session.splitPayments.CARD || 0;
              } else if (session.paymentMethod === 'CASH') {
                totalSalesCash += (session.totalAmount || 0) + (session.tipAmount || 0);
              } else if (session.paymentMethod === 'UPI') {
                totalSalesUpi += (session.totalAmount || 0) + (session.tipAmount || 0);
              } else if (session.paymentMethod === 'ONLINE') {
                totalSalesOnline += (session.totalAmount || 0) + (session.tipAmount || 0);
              } else if (session.paymentMethod === 'CARD') {
                totalSalesCard += (session.totalAmount || 0) + (session.tipAmount || 0);
              }
            }
          });
        }

        // Calculate expected balance
        // Expected = Opening + Cash Sales + Cash In - Cash Out - Advances Paid
        const expectedBalance = openingBalance + totalSalesCash + totalCashIn - totalCashOut;

        setSummary({
          openingBalance,
          totalCashIn,
          totalCashOut,
          totalSalesCash,
          totalSalesUpi,
          totalSalesOnline,
          totalSalesCard,
          totalAdvancesPaid: 0, // Would need separate API call
          expectedBalance
        });
      } catch (err) {
        console.error('Error fetching closing summary:', err);
        setError('Failed to load today\'s cash summary');
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [storeId, businessId]);

  // Calculate variance
  const variance = useMemo(() => {
    if (!summary || !physicalCashCount) return 0;
    return parseFloat(physicalCashCount) - summary.expectedBalance;
  }, [physicalCashCount, summary]);

  const isAutoApproved = Math.abs(variance) <= AUTO_APPROVE_THRESHOLD;

  const handleContinueToReview = () => {
    if (!physicalCashCount) return;
    setStep('review');
  };

  const handleConfirm = async () => {
    if (!summary) return;

    setStep('submitting');

    try {
      const success = await onConfirmClose({
        physicalCashCount: parseFloat(physicalCashCount),
        expectedBalance: summary.expectedBalance,
        variance,
        varianceNotes: varianceNotes || undefined,
        confirmedBy: currentUser.staffId || currentUser.id
      });

      if (success) {
        setStep('success');
        // Auto close after 2 seconds
        setTimeout(() => {
          onClose();
        }, 2000);
      } else {
        setError('Failed to confirm store closing');
        setStep('review');
      }
    } catch (err) {
      console.error('Error confirming close:', err);
      setError('An error occurred while closing the store');
      setStep('review');
    }
  };

  // Check if user can confirm closing
  const canConfirm = currentUser.canConfirmClosing ||
    currentUser.role === 'Owner' ||
    currentUser.role === 'Manager' ||
    currentUser.role === 'ShopIncharge' ||
    currentUser.role === 'Accountant';

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-3xl p-8 w-full max-w-md border border-slate-700 text-center">
          <Loader2 className="w-12 h-12 text-indigo-400 animate-spin mx-auto mb-4" />
          <p className="text-slate-300">Loading today's cash summary...</p>
        </div>
      </div>
    );
  }

  // Success state
  if (step === 'success') {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 rounded-3xl p-8 w-full max-w-md border border-green-500/30 text-center animate-in zoom-in-95 duration-300">
          <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-10 h-10 text-green-400" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Store Closed Successfully</h3>
          <p className="text-slate-400">
            {storeName} has been closed for the day.
          </p>
          {isAutoApproved && variance !== 0 && (
            <p className="text-green-400 text-sm mt-2">
              {formatCurrency(Math.abs(variance))} variance auto-approved
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-slate-800 rounded-3xl w-full max-w-lg border border-slate-700 my-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center">
              <DoorClosed className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Close Store</h3>
              <p className="text-slate-400 text-sm">{storeName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          {/* Step 1: Cash Entry */}
          {step === 'entry' && summary && (
            <div className="space-y-6">
              {/* Today's Summary */}
              <div className="bg-slate-900/50 rounded-xl p-4 space-y-3">
                <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">
                  Today's Summary
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Opening Cash</span>
                    <span className="text-white font-mono">{formatCurrency(summary.openingBalance)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cash Sales</span>
                    <span className="text-green-400 font-mono">+{formatCurrency(summary.totalSalesCash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cash In</span>
                    <span className="text-green-400 font-mono">+{formatCurrency(summary.totalCashIn)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cash Out</span>
                    <span className="text-red-400 font-mono">-{formatCurrency(summary.totalCashOut)}</span>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-700">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-300 font-bold">Expected Cash</span>
                    <span className="text-xl text-indigo-400 font-black font-mono">
                      {formatCurrency(summary.expectedBalance)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cash Count Entry */}
              <div>
                <label className="block text-sm font-bold text-slate-300 mb-2">
                  <Calculator className="w-4 h-4 inline mr-2" />
                  Enter Physical Cash Count
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                    <IndianRupee className="w-5 h-5" />
                  </span>
                  <input
                    type="number"
                    value={physicalCashCount}
                    onChange={(e) => setPhysicalCashCount(e.target.value)}
                    placeholder="0"
                    className="w-full pl-12 pr-4 py-4 bg-slate-900 border border-slate-700 rounded-xl text-white text-2xl font-bold placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    autoFocus
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Count all cash in the drawer including coins
                </p>
              </div>

              {/* Live Variance Preview */}
              {physicalCashCount && (
                <div className={`p-4 rounded-xl border ${
                  variance === 0
                    ? 'bg-green-500/10 border-green-500/30'
                    : Math.abs(variance) <= AUTO_APPROVE_THRESHOLD
                    ? 'bg-amber-500/10 border-amber-500/30'
                    : 'bg-red-500/10 border-red-500/30'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {variance === 0 ? (
                        <Check className="w-5 h-5 text-green-400" />
                      ) : variance > 0 ? (
                        <TrendingUp className="w-5 h-5 text-amber-400" />
                      ) : (
                        <TrendingDown className="w-5 h-5 text-red-400" />
                      )}
                      <span className={`font-bold ${
                        variance === 0 ? 'text-green-400' :
                        Math.abs(variance) <= AUTO_APPROVE_THRESHOLD ? 'text-amber-400' : 'text-red-400'
                      }`}>
                        {variance === 0 ? 'Exact Match!' :
                         variance > 0 ? 'Over by' : 'Short by'}
                      </span>
                    </div>
                    {variance !== 0 && (
                      <span className={`text-xl font-black font-mono ${
                        Math.abs(variance) <= AUTO_APPROVE_THRESHOLD ? 'text-amber-400' : 'text-red-400'
                      }`}>
                        {formatCurrency(Math.abs(variance))}
                      </span>
                    )}
                  </div>
                  {variance !== 0 && Math.abs(variance) <= AUTO_APPROVE_THRESHOLD && (
                    <p className="text-xs text-amber-300/70 mt-2">
                      This small variance will be auto-approved
                    </p>
                  )}
                  {Math.abs(variance) > AUTO_APPROVE_THRESHOLD && (
                    <p className="text-xs text-red-300/70 mt-2">
                      This variance requires manager approval
                    </p>
                  )}
                </div>
              )}

              {/* Continue Button */}
              <button
                onClick={handleContinueToReview}
                disabled={!physicalCashCount || !canConfirm}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                Continue to Review
              </button>

              {!canConfirm && (
                <p className="text-amber-400 text-sm text-center">
                  <AlertTriangle className="w-4 h-4 inline mr-1" />
                  You don't have permission to confirm store closing
                </p>
              )}
            </div>
          )}

          {/* Step 2: Review & Confirm */}
          {step === 'review' && summary && (
            <div className="space-y-6">
              {/* Final Summary */}
              <div className="bg-slate-900/50 rounded-xl p-4 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Expected Cash</span>
                  <span className="text-white font-mono">{formatCurrency(summary.expectedBalance)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Counted Cash</span>
                  <span className="text-white font-mono">{formatCurrency(parseFloat(physicalCashCount))}</span>
                </div>
                <div className={`flex justify-between items-center pt-3 border-t border-slate-700 ${
                  variance === 0 ? 'text-green-400' :
                  Math.abs(variance) <= AUTO_APPROVE_THRESHOLD ? 'text-amber-400' : 'text-red-400'
                }`}>
                  <span className="font-bold">Variance</span>
                  <span className="text-xl font-black font-mono">
                    {variance > 0 ? '+' : ''}{formatCurrency(variance)}
                  </span>
                </div>
              </div>

              {/* Variance Status */}
              {variance !== 0 && (
                <div className={`p-4 rounded-xl ${
                  isAutoApproved
                    ? 'bg-green-500/10 border border-green-500/30'
                    : 'bg-amber-500/10 border border-amber-500/30'
                }`}>
                  {isAutoApproved ? (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-green-400" />
                      <span className="text-green-300">
                        Small variance - Will be auto-approved
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 mb-3">
                        <AlertTriangle className="w-5 h-5 text-amber-400" />
                        <span className="text-amber-300 font-bold">
                          Variance requires explanation
                        </span>
                      </div>
                      <textarea
                        value={varianceNotes}
                        onChange={(e) => setVarianceNotes(e.target.value)}
                        placeholder="Please explain the variance..."
                        rows={3}
                        className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </>
                  )}
                </div>
              )}

              {/* Confirmation Checkbox */}
              <label className="flex items-start gap-3 cursor-pointer bg-slate-900/50 p-4 rounded-xl border border-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 w-5 h-5 rounded border-slate-600 text-indigo-500 focus:ring-indigo-500"
                  id="confirmClose"
                />
                <span className="text-sm text-slate-300">
                  I confirm that I have counted the cash in the drawer and the amount entered is accurate.
                  I take responsibility for this closing report.
                </span>
              </label>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setStep('entry')}
                  className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={!isAutoApproved && !varianceNotes}
                  className="flex-1 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <DoorClosed className="w-5 h-5" />
                  Confirm & Close
                </button>
              </div>
            </div>
          )}

          {/* Submitting State */}
          {step === 'submitting' && (
            <div className="text-center py-8">
              <Loader2 className="w-12 h-12 text-indigo-400 animate-spin mx-auto mb-4" />
              <p className="text-slate-300">Closing store...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoreClosingConfirmation;
