import React, { useEffect, useState } from 'react';
import { Receipt, CheckCircle2, Printer, Download, Star } from 'lucide-react';
import { Store } from '../types';
import { useTimezone } from '../src/hooks';

interface Appointment {
  appointmentId: string;
  appointmentNumber: string;
  customerName: string;
  customerPhone: string;
  storeId: string;
  appointmentDate: string;
  appointmentStartTime: string;
  estimatedAmount: number;
  assignedStaffId?: string;
}

interface ReceiptModalProps {
  appointment: Appointment | null;
  store: Store | null;
  onClose: () => void;
  staff: { [key: string]: string };
  receipt?: any; // Pre-fetched receipt data from DB
  businessName?: string;
  businessId?: string;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ appointment, store, onClose, staff, receipt, businessName: businessNameProp, businessId }) => {
  const receiptData = receipt || null;
  const [customerCode, setCustomerCode] = useState<string>('');
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(0);
  const [lifetimePoints, setLifetimePoints] = useState<number>(0);
  const [fetchedBusinessName, setFetchedBusinessName] = useState<string>('');
  const [billingSettings, setBillingSettings] = useState<{ gstEnabled: boolean; gstRate: number; gstin: string; taxLabel: string }>({ gstEnabled: false, gstRate: 18, gstin: '', taxLabel: 'GST' });

  if (!appointment || !store) return null;

  const { tz } = useTimezone(appointment.storeId);
  const businessName = businessNameProp || fetchedBusinessName;

  // Fetch customer code, loyalty balance, and business name
  useEffect(() => {
    const phone = appointment?.customerPhone;
    if (!phone) return;
    (async () => {
      try {
        const res = await fetch(`/api/clients/${encodeURIComponent(phone)}`);
        if (res.ok) {
          const data = await res.json();
          const code = data?.data?.customer_code || data?.data?.customerCode || '';
          setCustomerCode(code);
          const profileBusinessId = businessId || data?.data?.business_id || '';
          // Fetch loyalty balance
          if (profileBusinessId) {
            try {
              const loyaltyRes = await fetch(`/api/loyalty/${encodeURIComponent(phone)}/balance?businessId=${profileBusinessId}`);
              if (loyaltyRes.ok) {
                const loyaltyData = await loyaltyRes.json();
                setLoyaltyPoints(loyaltyData.currentPoints || 0);
                setLifetimePoints(loyaltyData.lifetimePoints || 0);
              }
            } catch { /* ignore */ }
            // Fetch business name if not provided as prop
            if (!businessNameProp) {
              try {
                const bizRes = await fetch(`/api/businesses/${profileBusinessId}`);
                if (bizRes.ok) {
                  const bizData = await bizRes.json();
                  setFetchedBusinessName(bizData?.data?.name || '');
                }
              } catch { /* ignore */ }
            }
            // Fetch billing/tax settings
            try {
              const billingRes = await fetch(`/api/settings/system/billing?businessId=${profileBusinessId}`);
              if (billingRes.ok) {
                const billingData = await billingRes.json();
                if (billingData.success && billingData.data) {
                  setBillingSettings({
                    gstEnabled: billingData.data.gstEnabled ?? false,
                    gstRate: Number(billingData.data.gstRate) || 18,
                    gstin: billingData.data.gstin || '',
                    taxLabel: billingData.data.taxLabel || 'GST',
                  });
                }
              }
            } catch { /* ignore */ }
          }
        }
      } catch { /* ignore */ }
    })();
  }, [appointment?.customerPhone, businessId, businessNameProp]);

  // Parse date — prefer receipt_date (actual bill completion time) over appointment fields
  let dateStr: string;
  try {
    let displayDate: Date;
    
    if (receiptData?.receipt_date) {
      // receipt_date from DB — server returns correct IST-aware Date via pg type parser
      displayDate = new Date(receiptData.receipt_date);
    } else if (receiptData?.created_at) {
      displayDate = new Date(receiptData.created_at);
    } else {
      // Fallback to appointment date/time
      const dateOnly = appointment.appointmentDate?.trim() || '';
      const timeOnly = appointment.appointmentStartTime?.trim() || '00:00';
      if (dateOnly && timeOnly) {
        displayDate = new Date(`${dateOnly}T${timeOnly}:00`);
      } else {
        displayDate = new Date();
      }
    }
    
    if (isNaN(displayDate.getTime())) {
      displayDate = new Date();
    }
    
    dateStr = displayDate.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: tz
    });
  } catch {
    dateStr = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: tz
    });
  }
  
  const receiptAmount = receiptData?.amount || appointment.estimatedAmount;
  const paymentMethod = receiptData?.payment_method || 'CASH';
  const isGuestClient = !appointment.customerPhone || appointment.customerName?.toLowerCase() === 'guest' || appointment.customerName?.startsWith('Guest_');

  // Parse services from receipt data
  const services: any[] = (() => {
    if (!receiptData?.services) return [];
    if (Array.isArray(receiptData.services)) return receiptData.services;
    if (typeof receiptData.services === 'string') {
      try { return JSON.parse(receiptData.services); } catch { return []; }
    }
    return [];
  })();

  const handlePrint = () => {
    const printStyle = document.createElement('style');
    printStyle.id = 'receipt-print-style';
    printStyle.textContent = `
      @media print {
        body * { visibility: hidden !important; }
        .receipt-print-container, .receipt-print-container * { visibility: visible !important; }
        .receipt-print-container { position: absolute; left: 0; top: 0; width: 100%; }
        .no-print { display: none !important; }
        @page { size: A4; margin: 10mm; }
      }
    `;
    document.head.appendChild(printStyle);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        const style = document.getElementById('receipt-print-style');
        if (style?.parentNode) style.parentNode.removeChild(style);
      }, 500);
    }, 100);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[90] p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden relative receipt-print-container max-h-[90vh] flex flex-col">
        {/* Receipt Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-center flex-shrink-0">
          <h2 className="text-lg font-black text-white">Payment Receipt</h2>
          {businessName && (
            <p className="text-indigo-100 text-xs font-semibold">{businessName}</p>
          )}
          {store.name && (
            <p className="text-indigo-200 text-[11px]">{store.name}</p>
          )}
          {(store.address || store.city) && (
            <p className="text-indigo-200/70 text-[10px]">{store.address || store.city}</p>
          )}
        </div>

        {/* Receipt Body */}
        <div className="p-4 bg-white overflow-y-auto flex-1">
          <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
            {receiptData?.receipt_number && (
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-500">Receipt #</span>
                <span className="text-slate-800 font-bold">{receiptData.receipt_number}</span>
              </div>
            )}
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-500">Date</span>
              <span className="text-slate-800 font-medium">{dateStr}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Client</span>
              <span className="text-slate-800 font-bold">{appointment.customerName}</span>
            </div>
          </div>

          {/* Services & Products */}
          <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
            {(() => {
              const svcItems = services.filter((s: any) => !s.isProduct);
              const prodItems = services.filter((s: any) => s.isProduct);
              return (<>
                {svcItems.length > 0 && (
                  <>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Services</h4>
                    {svcItems.map((svc: any, idx: number) => (
                      <div key={idx} className="mb-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700">
                            {idx + 1}. {svc.name}
                            {(svc.quantity || 1) > 1 && <span className="text-slate-500"> × {svc.quantity}</span>}
                          </span>
                          <span className="text-slate-800 font-medium">₹{(Number(svc.price || 0) * (svc.quantity || 1)).toFixed(0)}</span>
                        </div>
                        {(svc.startedAt || svc.completedAt) && (
                          <p className="text-[10px] text-slate-400 pl-4">
                            {svc.startedAt && new Date(svc.startedAt).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}
                            {svc.startedAt && svc.completedAt && ' — '}
                            {svc.completedAt && new Date(svc.completedAt).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                      </div>
                    ))}
                  </>
                )}
                {prodItems.length > 0 && (
                  <>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2 mt-2">Products</h4>
                    {prodItems.map((p: any, idx: number) => (
                      <div key={`prod-${idx}`} className="mb-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700">
                            {idx + 1}. {p.name}
                            {(p.quantity || 1) > 1 && <span className="text-slate-500"> × {p.quantity}</span>}
                          </span>
                          <span className="text-slate-800 font-medium">₹{Number(p.price || 0).toFixed(0)}</span>
                        </div>
                      </div>
                    ))}
                  </>
                )}
                {svcItems.length === 0 && prodItems.length === 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">1. Salon Service</span>
                    <span className="text-slate-800 font-medium">₹{receiptAmount}</span>
                  </div>
                )}
              </>);
            })()}
          </div>

          {/* Discount */}
          {receiptData?.discount_percentage > 0 && (
            <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
              <div className="flex justify-between text-xs text-emerald-600 font-medium">
                <span>Discount ({Number(receiptData.discount_percentage)}%)</span>
                <span>-₹{Number(receiptData.discount_amount || 0).toFixed(0)}</span>
              </div>
              {receiptData.discount_reason && (
                <p className="text-[10px] text-slate-400 mt-0.5">Reason: {receiptData.discount_reason}</p>
              )}
            </div>
          )}

          {/* Tax Breakdown (GST) — hidden if GST was skipped for this receipt */}
          {billingSettings.gstEnabled && !receiptData?.gst_skipped && (() => {
            const subtotal = services.length > 0
              ? services.reduce((sum: number, s: any) => sum + Number(s.price || 0), 0)
              : Number(receiptAmount);
            const discountAmt = Number(receiptData?.discount_amount || 0);
            const taxableSubtotal = subtotal - discountAmt;
            const taxAmount = Math.round(taxableSubtotal * billingSettings.gstRate / 100);
            if (taxAmount <= 0) return null;
            const halfRate = (billingSettings.gstRate / 2).toFixed(1);
            const halfTax = Math.round(taxAmount / 2);
            return (
              <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                  <span>{discountAmt > 0 ? 'Taxable Subtotal' : 'Services Subtotal'}</span>
                  <span>₹{discountAmt > 0 ? taxableSubtotal : subtotal}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                  <span>CGST @ {halfRate}%</span>
                  <span>₹{halfTax}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>SGST @ {halfRate}%</span>
                  <span>₹{halfTax}</span>
                </div>
                {billingSettings.gstin && (
                  <div className="text-[10px] text-slate-400 mt-1">GSTIN: {billingSettings.gstin}</div>
                )}
              </div>
            );
          })()}

          {/* Total */}
          <div className="bg-slate-100 rounded-lg p-3 mb-3">
            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-bold text-sm">TOTAL PAID</span>
              <span className="text-xl font-black text-indigo-600">₹{Number(receiptAmount).toFixed(0)}</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Payment: {paymentMethod}: ₹{Number(receiptAmount).toFixed(0)}
            </div>
          </div>

          {/* Points Earned / Loyalty Balance */}
          {loyaltyPoints > 0 && !isGuestClient && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 mb-3">
              <div className="flex items-center justify-center gap-1.5 mb-0.5">
                <Star className="w-4 h-4 text-amber-500" />
                <span className="text-amber-700 font-bold text-xs">Rewards Balance</span>
              </div>
              <div className="text-center">
                <span className="text-lg font-black text-amber-600">{loyaltyPoints}</span>
                <span className="text-amber-600 text-[11px] ml-1">points</span>
              </div>
              {lifetimePoints > loyaltyPoints && (
                <p className="text-center text-[10px] text-amber-500">
                  Lifetime: <span className="font-bold">{lifetimePoints} pts</span>
                </p>
              )}
            </div>
          )}

          {/* Customer Code */}
          {customerCode && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 mb-2 text-center">
              <p className="text-indigo-400 text-[10px] font-medium uppercase tracking-wide">Your Customer Code</p>
              <p className="text-2xl font-black text-indigo-600 tracking-[0.2em] font-mono">{customerCode}</p>
            </div>
          )}
        </div>

        {/* Footer with actions */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 no-print flex-shrink-0">
          <div className="flex gap-2">
            <button
              onClick={handlePrint}
              className="flex-1 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
