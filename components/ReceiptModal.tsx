import React, { useEffect } from 'react';
import { X, Download, Printer } from 'lucide-react';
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
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ appointment, store, onClose, staff }) => {
  const [receiptData, setReceiptData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  if (!appointment || !store) return null;

  // Fetch or create receipt from database when modal opens
  useEffect(() => {
    const fetchOrCreateReceipt = async () => {
      setLoading(true);
      try {
        // First, try to fetch existing receipt
        const fetchResponse = await fetch(`/api/receipts/appointment/${appointment.appointmentId}`);
        if (fetchResponse.ok) {
          const result = await fetchResponse.json();
          const receipts = Array.isArray(result) ? result : (result.data || []);
          
          if (receipts.length > 0) {
            // Use existing receipt from database
            const receipt = receipts[0];
            console.log('[ReceiptModal] Using existing receipt from database:', receipt);
            setReceiptData(receipt);
            setLoading(false);
            return;
          }
        }

        // If no receipt found, create a new one
        const staffName = appointment.assignedStaffId ? staff[appointment.assignedStaffId] || 'Staff' : undefined;

        // Fetch actual loyalty points from DB for non-guest clients
        let rewardsPoints = 0;
        const isGuest = !appointment.customerPhone || appointment.customerName?.toLowerCase() === 'guest' || appointment.customerName?.startsWith('Guest_');
        if (!isGuest && appointment.customerPhone) {
          try {
            const loyaltyRes = await fetch(`/api/loyalty/${encodeURIComponent(appointment.customerPhone)}/balance?businessId=`);
            if (loyaltyRes.ok) {
              const loyaltyData = await loyaltyRes.json();
              rewardsPoints = loyaltyData.currentPoints || 0;
            }
          } catch (e) {
            console.log('[ReceiptModal] Could not fetch loyalty points');
          }
        }

        const payload = {
          appointmentId: appointment.appointmentId,
          storeId: appointment.storeId,
          customerName: appointment.customerName,
          customerPhone: appointment.customerPhone,
          staffId: appointment.assignedStaffId,
          staffName: staffName,
          receiptNumber: appointment.appointmentNumber,
          amount: appointment.estimatedAmount,
          paymentMethod: 'CASH',
          rewardsPoints: rewardsPoints,
        };

        console.log('[ReceiptModal] Creating new receipt:', payload);

        const createResponse = await fetch('/api/receipts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const result = await createResponse.json();
        
        if (!createResponse.ok) {
          console.error('[ReceiptModal] Failed to create receipt:', createResponse.status, result);
        } else {
          console.log('[ReceiptModal] Receipt created successfully:', result);
          setReceiptData(result.data || result);
        }
      } catch (error) {
        console.error('[ReceiptModal] Error handling receipt:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrCreateReceipt();
  }, [appointment?.appointmentId]);

  // Parse date and time with better error handling
  let startTime: Date;
  try {
    // Try parsing as ISO format first: YYYY-MM-DD
    const dateOnly = appointment.appointmentDate?.trim() || '';
    const timeOnly = appointment.appointmentStartTime?.trim() || '00:00';
    
    if (dateOnly && timeOnly) {
      startTime = new Date(`${dateOnly}T${timeOnly}:00`);
      // If still invalid, try parsing manually
      if (isNaN(startTime.getTime())) {
        // Try parsing as DD/MM/YYYY or MM/DD/YYYY
        const parts = dateOnly.split(/[-\/]/);
        if (parts.length === 3) {
          const timeParts = timeOnly.split(':');
          const year = parts[2].length === 4 ? parseInt(parts[2]) : parseInt(parts[0]);
          const month = parts[2].length === 4 ? parseInt(parts[0]) : parseInt(parts[1]);
          const day = parts[2].length === 4 ? parseInt(parts[1]) : parseInt(parts[2]);
          const hour = parseInt(timeParts[0]) || 0;
          const minute = parseInt(timeParts[1]) || 0;
          startTime = new Date(year, month - 1, day, hour, minute);
        } else {
          startTime = new Date();
        }
      }
    } else {
      startTime = new Date();
    }
  } catch (e) {
    startTime = new Date();
  }

  const dateStr = startTime.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = startTime.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  
  // Use data from database receipt if available, otherwise fallback to calculated values
  const staffName = receiptData?.staff_name || 
    (appointment.assignedStaffId ? staff[appointment.assignedStaffId] || 'Staff Member' : 'N/A');
  
  const isGuestClient = !appointment.customerPhone || appointment.customerName?.toLowerCase() === 'guest' || appointment.customerName?.startsWith('Guest_');
  const rewardsPoints = isGuestClient ? 0 : (receiptData?.rewards_points || 0);
  
  const receiptAmount = receiptData?.amount || appointment.estimatedAmount;
  const paymentMethod = receiptData?.payment_method || 'CASH';

  // Show loading state while fetching receipt data
  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="text-slate-600 mt-4">Loading receipt...</p>
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    // Create a temporary print stylesheet
    const printStyle = document.createElement('style');
    printStyle.id = 'receipt-print-style';
    printStyle.textContent = `
      @media print {
        /* Hide everything first */
        * {
          display: none !important;
        }
        
        /* Show receipt container and all its descendants */
        .receipt-print-container,
        .receipt-print-container *,
        .bg-white .receipt-print-container *,
        body .bg-white {
          display: block !important;
          visibility: visible !important;
        }
        
        /* Show parent of receipt */
        .bg-white {
          display: block !important;
          visibility: visible !important;
          background: white !important;
          border: none !important;
          box-shadow: none !important;
          padding: 20px !important;
          margin: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          height: auto !important;
          border-radius: 0 !important;
          page-break-after: avoid !important;
        }
        
        /* Show outer fixed container as static for print */
        .fixed {
          display: block !important;
          position: static !important;
          background: white !important;
          padding: 0 !important;
          margin: 0 !important;
          width: 100% !important;
          height: auto !important;
          inset: auto !important;
        }
        
        /* Receipt styling */
        .receipt-print-container {
          display: block !important;
          visibility: visible !important;
          background: white !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          height: auto !important;
        }
        
        /* Page setup */
        @page {
          size: A4;
          margin: 10mm;
          padding: 0;
        }
        
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: white !important;
          width: 100% !important;
          height: auto !important;
        }
      }
    `;
    
    // Add the stylesheet to head
    document.head.appendChild(printStyle);
    
    // Trigger print after styles are applied
    setTimeout(() => {
      window.print();
      
      // Update receipt as printed in database
      const updatePrintStatus = async () => {
        try {
          // First, get the receipt ID by appointment
          const receiptsResp = await fetch(`/api/receipts/appointment/${appointment.appointmentId}`);
          const receipts = await receiptsResp.json();
          
          if (receipts && Array.isArray(receipts) && receipts.length > 0) {
            const receiptId = receipts[0].receipt_id;
            await fetch(`/api/receipts/${receiptId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ isPrinted: true }),
            });
          }
        } catch (error) {
          console.error('Error updating print status:', error);
        }
      };
      
      // Remove the stylesheet after print dialog closes/completes
      setTimeout(() => {
        const style = document.getElementById('receipt-print-style');
        if (style && style.parentNode) {
          style.parentNode.removeChild(style);
        }
        updatePrintStatus();
      }, 500);
    }, 100);
  };

  const handleDownload = async () => {
    try {
      // First, get the receipt ID by appointment
      const receiptsResp = await fetch(`/api/receipts/appointment/${appointment.appointmentId}`);
      const receipts = await receiptsResp.json();
      
      if (receipts && Array.isArray(receipts) && receipts.length > 0) {
        const receiptId = receipts[0].receipt_id;
        
        // Mark as downloaded
        await fetch(`/api/receipts/${receiptId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isDownloaded: true }),
        });
      }
      
      // TODO: Implement actual PDF download functionality
      alert('PDF download coming soon! Receipt marked as downloaded.');
    } catch (error) {
      console.error('Error marking receipt as downloaded:', error);
      alert('Could not mark receipt as downloaded. PDF feature coming soon!');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Minimal inline print style - main print logic is in handlePrint */}
        <style>{`
          @media print {
            .no-print { display: none !important; }
          }
        `}</style>

        {/* Header with close and action buttons */}
        <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-purple-500 px-4 py-3 flex items-center justify-between no-print">
          <h2 className="text-lg font-bold text-white">Payment Receipt</h2>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrint}
              className="p-2 hover:bg-purple-700 rounded-lg transition-colors text-white"
              title="Print receipt"
            >
              <Printer className="w-5 h-5" />
            </button>
            <button
              onClick={handleDownload}
              className="p-2 hover:bg-purple-700 rounded-lg transition-colors text-white"
              title="Download as PDF"
            >
              <Download className="w-5 h-5" />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-purple-700 rounded-lg transition-colors text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Receipt Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 receipt-container receipt-print-container bg-white print:p-4 print:space-y-3">
          {/* Salon Header */}
          <div className="text-center space-y-0.5 pb-2 border-b-2 border-slate-200 print:pb-2">
            <div className="text-2xl mb-1 print:text-2xl print:mb-1">💰</div>
            <h1 className="text-xl font-bold text-slate-800 print:text-xl print:font-bold">Payment Receipt</h1>
            <h2 className="text-base font-semibold text-slate-700 print:text-sm print:font-semibold">LIKE ME THE BEAUTY SALON</h2>
            <p className="text-sm text-slate-600 font-medium print:text-xs">{store.name}</p>
            <p className="text-xs text-slate-500 print:text-xs">{store.address || store.city}</p>
          </div>

          {/* Date and Client */}
          <div className="grid grid-cols-2 gap-4 py-2 print:gap-3 print:py-2">
            <div>
              <p className="text-slate-500 text-xs font-medium mb-0.5 print:text-xs print:mb-0.5">Date</p>
              <p className="text-slate-800 font-medium text-sm print:text-sm print:font-medium">
                {dateStr}, {timeStr}
              </p>
            </div>
            <div>
              <p className="text-slate-500 text-xs font-medium mb-0.5 print:text-xs print:mb-0.5">Client</p>
              <p className="text-slate-800 font-medium text-sm print:text-sm print:font-medium">{appointment.customerName}</p>
            </div>
          </div>

          {/* Services */}
          <div className="space-y-1 py-2 border-t border-b border-dashed border-slate-300 print:space-y-2 print:py-2">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1 print:text-xs print:mb-1">Services</p>
            <div className="flex items-center justify-between">
              <p className="text-slate-800 font-medium text-sm print:text-sm">1. Salon Service</p>
              <p className="text-slate-800 font-medium text-sm print:text-sm">₹{receiptAmount}</p>
            </div>
            {staffName && staffName !== 'N/A' && (
              <p className="text-xs text-slate-500 pl-3 print:text-xs print:pl-2">Service by: {staffName}</p>
            )}
          </div>

          {/* Total Paid Section */}
          <div className="bg-slate-100 rounded-lg p-3 space-y-1 print:bg-white print:border print:border-slate-300 print:rounded-none print:p-3 print:space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-slate-700 font-semibold text-sm print:text-sm">TOTAL PAID</p>
              <p className="text-2xl font-bold text-purple-600 print:text-2xl print:font-bold">₹{receiptAmount}</p>
            </div>
            <div className="text-xs text-slate-600 print:text-xs">
              <p>Payment: {paymentMethod} • ₹{receiptAmount}</p>
            </div>
          </div>

          {/* Rewards Section - only for registered clients with points */}
          {rewardsPoints > 0 && !isGuestClient && (
            <div className="border-2 border-amber-300 rounded-lg p-3 bg-amber-50 space-y-1 print:border print:border-amber-300 print:rounded-none print:p-3 print:bg-white print:space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xl print:text-lg">⭐</span>
                <p className="text-amber-900 font-semibold text-sm print:text-xs">Rewards Earned!</p>
              </div>
              <p className="text-lg font-bold text-amber-700 print:text-sm print:font-bold">+{rewardsPoints} points earned this visit</p>
              <p className="text-xs text-amber-700 print:text-xs">Total balance: {rewardsPoints} points</p>
            </div>
          )}

          {/* Thank You Message */}
          <div className="text-center space-y-1 py-3 print:py-2 print:space-y-1">
            <p className="text-lg font-bold text-slate-700 print:text-base print:font-bold">Thank you for visiting!</p>
            <p className="text-xs text-slate-500 print:text-xs">We hope to see you again soon</p>
          </div>

          {/* Footer */}
          <div className="text-center pt-2 border-t border-slate-200 print:pt-2 print:border-t print:border-slate-300">
            <p className="text-base font-bold text-purple-600 print:text-sm print:font-bold">Salon Mate</p>
            <p className="text-xs text-slate-500 mt-0.5 print:text-xs print:mt-0.5">Your beauty appointment companion</p>
          </div>

          {/* Reference Number */}
          <div className="text-center text-xs text-slate-400 pt-2 print:pt-2 print:text-xs">
            <p>Receipt #{appointment.appointmentNumber}</p>
            <p>{new Date().toLocaleString()}</p>
          </div>
        </div>

        {/* Action Buttons - Mobile */}
        <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-4 py-3 flex gap-2 no-print">
          <button
            onClick={onClose}
            className="flex-1 px-3 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-300 transition-colors"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 px-3 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>
    </div>
  );
};
