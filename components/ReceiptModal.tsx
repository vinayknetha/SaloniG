import React, { useEffect, useState } from 'react';
import { Receipt, CheckCircle2, Printer, Download, Star } from 'lucide-react';
import { Store } from '../types';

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

  if (!appointment || !store) return null;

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
      // Use actual receipt timestamp from DB (most accurate)
      // PostgreSQL TIMESTAMP (without timezone) is UTC but may lack Z suffix
      let dateVal = receiptData.receipt_date;
      if (typeof dateVal === 'string' && !dateVal.endsWith('Z') && !dateVal.includes('+')) {
        dateVal = dateVal + 'Z';
      }
      displayDate = new Date(dateVal);
    } else if (receiptData?.created_at) {
      let dateVal = receiptData.created_at;
      if (typeof dateVal === 'string' && !dateVal.endsWith('Z') && !dateVal.includes('+')) {
        dateVal = dateVal + 'Z';
      }
      displayDate = new Date(dateVal);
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
      timeZone: 'Asia/Kolkata'
    });
  } catch {
    dateStr = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata'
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
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden relative receipt-print-container">
        {/* Receipt Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-center">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
            <Receipt className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-black text-white">Payment Receipt</h2>
          {businessName && (
            <p className="text-indigo-100 text-sm mt-1 font-semibold">{businessName}</p>
          )}
          {store.name && (
            <p className="text-indigo-200 text-xs">{store.name}</p>
          )}
          {(store.address || store.city) && (
            <p className="text-indigo-200/70 text-[11px] mt-1">{store.address || store.city}</p>
          )}
        </div>

        {/* Receipt Body */}
        <div className="p-6 bg-white max-h-[60vh] overflow-y-auto">
          <div className="border-b border-dashed border-slate-300 pb-4 mb-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-slate-500">Date</span>
              <span className="text-slate-800 font-medium">{dateStr}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Client</span>
              <span className="text-slate-800 font-bold">{appointment.customerName}</span>
            </div>
          </div>

          {/* Services */}
          <div className="border-b border-dashed border-slate-300 pb-4 mb-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase mb-3">Services</h4>
            {services.length > 0 ? services.map((svc: any, idx: number) => (
              <div key={idx} className="mb-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-700">{idx + 1}. {svc.name}</span>
                  <span className="text-slate-800 font-medium">₹{Number(svc.price || 0).toFixed(0)}</span>
                </div>
                {(svc.startedAt || svc.completedAt) && (
                  <p className="text-[11px] text-slate-400 pl-4 mt-0.5">
                    {svc.startedAt && new Date(svc.startedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                    {svc.startedAt && svc.completedAt && ' — '}
                    {svc.completedAt && new Date(svc.completedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
            )) : (
              <div className="flex justify-between text-sm">
                <span className="text-slate-700">1. Salon Service</span>
                <span className="text-slate-800 font-medium">₹{receiptAmount}</span>
              </div>
            )}
          </div>

          {/* Total */}
          <div className="bg-slate-100 rounded-xl p-4 mb-4">
            <div className="flex justify-between items-center">
              <span className="text-slate-600 font-bold">TOTAL PAID</span>
              <span className="text-2xl font-black text-indigo-600">₹{Number(receiptAmount).toFixed(0)}</span>
            </div>
            <div className="text-xs text-slate-500 mt-2">
              Payment: {paymentMethod}: ₹{Number(receiptAmount).toFixed(0)}
            </div>
          </div>

          {/* Points Earned / Loyalty Balance */}
          {loyaltyPoints > 0 && !isGuestClient && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Star className="w-5 h-5 text-amber-500" />
                <span className="text-amber-700 font-bold">Rewards Balance</span>
              </div>
              <div className="text-center">
                <span className="text-2xl font-black text-amber-600">{loyaltyPoints}</span>
                <span className="text-amber-600 text-sm ml-1">points</span>
              </div>
              {lifetimePoints > loyaltyPoints && (
                <p className="text-center text-xs text-amber-500 mt-1">
                  Lifetime: <span className="font-bold">{lifetimePoints} points</span>
                </p>
              )}
            </div>
          )}

          {/* Thank You Message */}
          <div className="text-center py-3">
            <p className="text-slate-600 font-medium">Thank you for visiting!</p>
            <p className="text-slate-400 text-xs mt-1">We hope to see you again soon</p>
          </div>

          {/* Customer Code */}
          {customerCode && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 mb-2 text-center">
              <p className="text-indigo-400 text-xs font-medium uppercase tracking-wide mb-1">Your Customer Code</p>
              <p className="text-3xl font-black text-indigo-600 tracking-[0.3em] font-mono">{customerCode}</p>
              <p className="text-indigo-400 text-[10px] mt-1">Share this code on your next visit for faster check-in</p>
            </div>
          )}
        </div>

        {/* Footer with actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 no-print">
          <p className="text-center text-indigo-600 text-xs font-semibold mb-3 tracking-widest">Salon Mate</p>
          <div className="flex gap-2">
            <button
              onClick={handlePrint}
              className="flex-1 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <CheckCircle2 className="w-5 h-5" />
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
