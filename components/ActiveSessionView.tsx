import React, { useState, useEffect } from 'react';
import { ActiveSession, Client, ServiceStatus, Service, SessionService, PaymentMethod, SessionType } from '../types';
import { AVAILABLE_SERVICES, formatCurrency } from '../constants';
import { formatDuration } from '../utils/time';
import { CheckCircle2, Circle, Clock, Plus, IndianRupee, CreditCard, Banknote, Send, Check, Heart, Coins, AlertCircle, Trash2, UserX, XCircle, StickyNote, FileText, Mail, MessageSquare, Smartphone, X, Save, Receipt, Loader2, User, Phone } from 'lucide-react';

interface ActiveSessionViewProps {
  session: ActiveSession;
  client: Client;
  onUpdateSession: (session: ActiveSession) => void;
  onCompleteSession: (method: PaymentMethod, sendReview: boolean) => void; // Keeps original signature but we pass primary method
  onCancelSession?: () => void; // Optional callback to cancel/abort the session
  storeId?: string; // Optional store ID to filter services
  businessId?: string; // Business ID for multi-tenancy
}

export const ActiveSessionView: React.FC<ActiveSessionViewProps> = ({ session, client, onUpdateSession, onCompleteSession, onCancelSession, storeId, businessId }) => {
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [showAddService, setShowAddService] = useState(false);
  const [tipAmount, setTipAmount] = useState<number>(session.tipAmount || 0);
  const [customTip, setCustomTip] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  // Services state - load from API
  const [availableServices, setAvailableServices] = useState<Service[]>(AVAILABLE_SERVICES);
  const [loadingServices, setLoadingServices] = useState(false);

  // Toggles & Completion State
  const [sendReview, setSendReview] = useState(true);
  const [sendReceipt, setSendReceipt] = useState(true);

  // Contact Prompt Modal State
  const [missingContactType, setMissingContactType] = useState<'email' | 'phone' | null>(null);
  const [contactUpdateValue, setContactUpdateValue] = useState('');
  const [pendingCompletion, setPendingCompletion] = useState(false);

  // Guest Info Modal State
  const [showGuestInfoModal, setShowGuestInfoModal] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestInfoErrors, setGuestInfoErrors] = useState<{name?: string; phone?: string; email?: string}>({});

  // Cancel Session State
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, title: '', message: '', onConfirm: () => {} });

  // Split payment state
  const [payments, setPayments] = useState<Record<PaymentMethod, number>>({
    [PaymentMethod.CASH]: session.splitPayments?.[PaymentMethod.CASH] || 0,
    [PaymentMethod.UPI]: session.splitPayments?.[PaymentMethod.UPI] || 0,
    [PaymentMethod.ONLINE]: session.splitPayments?.[PaymentMethod.ONLINE] || 0,
    [PaymentMethod.NO_SHOW]: 0,
  });

  // Fetch services from API based on store - requires businessId for tenant isolation
  useEffect(() => {
    // Don't fetch until businessId is available to ensure tenant isolation
    if (!businessId) {
      setAvailableServices([]);
      setLoadingServices(false);
      return;
    }

    const fetchServices = async () => {
      setLoadingServices(true);
      try {
        const params = new URLSearchParams();
        if (storeId) params.append('storeId', storeId);
        params.append('businessId', businessId);
        const url = `/api/services?${params.toString()}`;
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          if (data.length > 0) {
            // Map API response to Service format
            setAvailableServices(data.map((s: any) => ({
              id: s.id,
              name: s.name,
              price: s.price,
              estimatedDuration: s.duration || 30,
              category: s.category
            })));
          }
        }
      } catch (error) {
        console.error('Failed to fetch services:', error);
      } finally {
        setLoadingServices(false);
      }
    };
    fetchServices();
  }, [storeId, businessId]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTotalElapsed(Date.now() - session.startTime);
    }, 1000);

    return () => clearInterval(interval);
  }, [session.startTime]);

  // Fix: Explicitly type reduce callback parameters and cast Object.values to number array to resolve unknown type errors
  const serviceTotal: number = session.services.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price), 0);
  // Fix: Ensure serviceTotal and tipAmount are explicitly treated as numbers for the addition operation
  const finalTotal: number = (serviceTotal as number) + (tipAmount as number);
  // Fix: Cast Object.values to number[] to ensure reduce operation is valid on number types
  const totalPaid: number = (Object.values(payments) as number[]).reduce((a: number, b: number) => a + b, 0);
  const balanceRemaining: number = finalTotal - totalPaid;
  const isOverpaid = totalPaid > finalTotal + 0.01;

  const toggleServiceStatus = (serviceId: string) => {
    const updatedServices = session.services.map(s => {
      if (s.id === serviceId) {
        if (s.status === ServiceStatus.PENDING) {
          return { ...s, status: ServiceStatus.IN_PROGRESS, startedAt: Date.now() };
        } else if (s.status === ServiceStatus.IN_PROGRESS) {
          return { ...s, status: ServiceStatus.COMPLETED, completedAt: Date.now() };
        }
      }
      return s;
    });

    onUpdateSession({
      ...session,
      services: updatedServices,
      // Fix: Added explicit types to prevent reduction to unknown
      totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price), 0)
    });
  };

  const updateServiceNote = (serviceId: string, note: string) => {
    const updatedServices = session.services.map(s => {
      if (s.id === serviceId) {
        return { ...s, notes: note };
      }
      return s;
    });
    onUpdateSession({
      ...session,
      services: updatedServices,
      totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price), 0)
    });
  };

  const addService = (service: Service) => {
    if (session.services.some(s => s.id === service.id)) return;
    const newSessionService: SessionService = { ...service, status: ServiceStatus.PENDING };
    const updatedServices = [...session.services, newSessionService];
    onUpdateSession({
      ...session,
      services: updatedServices,
      // Fix: Added explicit types to prevent reduction to unknown
      totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price), 0)
    });
    setShowAddService(false);
  };

  const removeService = (serviceId: string) => {
    setConfirmModal({
      open: true,
      title: 'Remove Service',
      message: 'Are you sure you want to remove this service?',
      onConfirm: () => {
        const updatedServices = session.services.filter(s => s.id !== serviceId);
        onUpdateSession({
          ...session,
          services: updatedServices,
          totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price), 0)
        });
        setConfirmModal({ open: false, title: '', message: '', onConfirm: () => {} });
      }
    });
  };

  const markServiceNoShow = (serviceId: string) => {
    setConfirmModal({
      open: true,
      title: 'Mark as No-Show',
      message: 'Mark this individual service as NO-SHOW? It will be excluded from the total.',
      onConfirm: () => {
        const updatedServices = session.services.map(s => {
          if (s.id === serviceId) {
             return { ...s, status: ServiceStatus.NO_SHOW, completedAt: Date.now() };
          }
          return s;
        });

        onUpdateSession({
          ...session,
          services: updatedServices,
          totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price), 0)
        });
        setConfirmModal({ open: false, title: '', message: '', onConfirm: () => {} });
      }
    });
  };

  const handleMarkNoShow = () => {
    // Custom confirmation logic as requested
    const choice = window.confirm("Client hasn't arrived? \n\nClick OK to mark as No-Show and close immediately.\nClick Cancel to wait 5 more minutes.");
    
    if (choice) {
        // Confirmed as Yes (OK) -> Close Booking
        
        // Update all services to NO_SHOW
        const updatedServices = session.services.map(s => ({
            ...s,
            status: ServiceStatus.NO_SHOW,
            completedAt: Date.now()
        }));

        const finalSession = {
            ...session,
            services: updatedServices,
            totalAmount: 0,
            tipAmount: 0,
            splitPayments: { [PaymentMethod.NO_SHOW]: 0 }
        };

        onUpdateSession(finalSession);
        onCompleteSession(PaymentMethod.NO_SHOW, false);
    }
  };

  const handleTipSelection = (percent: number) => {
    const amount = Math.round(serviceTotal * (percent / 100));
    setTipAmount(amount);
    setCustomTip('');
    onUpdateSession({ ...session, tipAmount: amount });
  };

  const handleCustomTipChange = (val: string) => {
    setCustomTip(val);
    const amount = parseFloat(val) || 0;
    setTipAmount(amount);
    onUpdateSession({ ...session, tipAmount: amount });
  };

  const handlePaymentChange = (method: PaymentMethod, value: string) => {
    // Prevent invalid input: minus sign is invalid for amounts
    if (value.includes('-')) return;

    if (value === '') {
        const newPayments = { ...payments, [method]: 0 };
        setPayments(newPayments);
        onUpdateSession({ ...session, splitPayments: newPayments });
        return;
    }

    const amount = parseFloat(value);
    
    if (!isNaN(amount) && amount >= 0) {
        const newPayments = { ...payments, [method]: amount };
        setPayments(newPayments);
        onUpdateSession({ ...session, splitPayments: newPayments });
    }
  };

  const autoFillPayment = (method: PaymentMethod) => {
    // Fill the remaining balance into this specific method
    const otherPaymentsTotal = Object.entries(payments)
      .filter(([m]) => m !== method)
      .reduce((sum: number, [, val]) => sum + (val as number), 0);
    
    const fillAmount = Math.max(0, finalTotal - otherPaymentsTotal);
    const newPayments = { ...payments, [method]: fillAmount };
    setPayments(newPayments);
    onUpdateSession({ ...session, splitPayments: newPayments });
  };

  // --- Invoice/Receipt Logic ---

  const generateInvoiceText = () => {
    const date = new Date().toLocaleDateString();
    let text = `PAYMENT RECEIPT - SalonMate\nDate: ${date}\nClient: ${client.name}\n\nServices:\n`;
    
    session.services.forEach(s => {
      if (s.status !== ServiceStatus.NO_SHOW) {
        text += `- ${s.name}: ₹${s.price}\n`;
      }
    });

    if (tipAmount > 0) {
      text += `\nTip: ₹${tipAmount}`;
    }

    text += `\n\nTOTAL PAID: ₹${finalTotal.toFixed(0)}\n\nThank you for visiting!`;
    return encodeURIComponent(text);
  };

  const sendReceiptToClient = (method: 'email' | 'sms', contactValue?: string) => {
    const invoiceText = generateInvoiceText();
    const targetEmail = contactValue || client.email;
    const targetPhone = contactValue || client.phone;

    // Use a small timeout to allow UI to update (e.g. modal closing) before window.open
    setTimeout(() => {
        if (method === 'email' && targetEmail) {
          window.open(`mailto:${targetEmail}?subject=Your SalonMate Receipt&body=${invoiceText}`, '_blank');
        } 
        else if (method === 'sms' && targetPhone) {
          window.open(`sms:${targetPhone}?body=${invoiceText}`, '_blank');
        }
    }, 100);
  };

  const handleSaveContactInfo = () => {
    if (!contactUpdateValue.trim()) return;

    // Update the client object locally within the session
    const updatedClient = { ...client };
    if (missingContactType === 'email') {
      updatedClient.email = contactUpdateValue;
    } else if (missingContactType === 'phone') {
      updatedClient.phone = contactUpdateValue;
    }

    // Update the session with the modified client data
    onUpdateSession({
      ...session,
      client: updatedClient,
      clientId: updatedClient.id 
    });

    const typeToUse = missingContactType === 'phone' ? 'sms' : 'email';
    const valueToUse = contactUpdateValue;

    setMissingContactType(null);
    setContactUpdateValue('');

    // If we were waiting to complete the session, resume that flow
    if (pendingCompletion) {
        setPendingCompletion(false);
        sendReceiptToClient(typeToUse, valueToUse);
        onCompleteSession(PaymentMethod.CASH, sendReview);
    }
  };

  const handleCompleteClick = () => {
    // Check if guest needs info collection
    if (client.isGuest && (!client.name || client.name === 'Guest' || !client.phone)) {
      setShowGuestInfoModal(true);
      return;
    }

    // Continue with normal completion flow
    proceedWithCompletion();
  };

  const proceedWithCompletion = () => {
    // If Send Receipt is enabled, we validate contact info first
    if (sendReceipt) {
        const hasEmail = client.email && client.email !== 'None' && client.email.trim() !== '';
        const hasPhone = client.phone && client.phone.trim() !== '';

        // Prioritize Email, then Phone. If neither, skip receipt (no contact info)
        if (hasEmail) {
            sendReceiptToClient('email');
        } else if (hasPhone) {
            sendReceiptToClient('sms');
        }
        // If no contact info available (e.g., guest skipped), just proceed without receipt
    }

    // Proceed with completion
    onCompleteSession(PaymentMethod.CASH, sendReview);
  };

  const handleSaveGuestInfo = () => {
    const newErrors: {name?: string; phone?: string; email?: string} = {};
    let hasErrors = false;

    // Validate name if provided
    if (guestName.trim()) {
      const nameRegex = /^[a-zA-Z\s]+$/;
      if (!nameRegex.test(guestName.trim())) {
        newErrors.name = "Name must contain letters and spaces only.";
        hasErrors = true;
      }
    }

    // Validate phone if provided
    if (guestPhone) {
      const cleanPhone = guestPhone.replace(/\D/g, '');
      if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
        newErrors.phone = "Phone number must be exactly 10 digits.";
        hasErrors = true;
      }
    }

    // Validate email if provided
    if (guestEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(guestEmail.trim())) {
        newErrors.email = "Invalid email format.";
        hasErrors = true;
      }
    }

    setGuestInfoErrors(newErrors);
    if (hasErrors) return;

    // Update client in session with provided info
    const cleanPhone = guestPhone.replace(/\D/g, '');
    const updatedClient: Client = {
      ...client,
      name: guestName.trim() || 'Guest',
      phone: cleanPhone || '',
      email: guestEmail.trim() || '',
      isGuest: !guestName.trim() && !cleanPhone  // Still guest if no info provided
    };

    onUpdateSession({ ...session, client: updatedClient });
    setShowGuestInfoModal(false);

    // Reset form
    setGuestName('');
    setGuestPhone('');
    setGuestEmail('');
    setGuestInfoErrors({});

    // Continue with completion using updated client
    // Give React time to propagate state updates before completing
    setTimeout(() => {
      // If Send Receipt is enabled, send to the updated contact info
      if (sendReceipt) {
        const hasEmail = updatedClient.email && updatedClient.email !== 'None' && updatedClient.email.trim() !== '';
        const hasPhone = updatedClient.phone && updatedClient.phone.trim() !== '';

        if (hasEmail) {
          sendReceiptToClient('email', updatedClient.email);
        } else if (hasPhone) {
          sendReceiptToClient('sms', updatedClient.phone);
        }
      }
      onCompleteSession(PaymentMethod.CASH, sendReview);
    }, 200);
  };

  const handleSkipGuestInfo = () => {
    // Keep as Guest, proceed with completion
    setShowGuestInfoModal(false);
    setGuestName('');
    setGuestPhone('');
    setGuestEmail('');
    setGuestInfoErrors({});
    proceedWithCompletion();
  };

  // ---------------------

  const allCompleted = session.services.length > 0 && session.services.every(s => s.status === ServiceStatus.COMPLETED);
  const isFullyPaid = Math.abs(balanceRemaining) < 0.01;

  const hasServices = session.services.length > 0;

  // Render logic helper
  const getServiceStatusStyles = (status: ServiceStatus) => {
      switch(status) {
          case ServiceStatus.COMPLETED: return 'bg-slate-800/30 border-slate-700 opacity-75';
          case ServiceStatus.IN_PROGRESS: return 'bg-indigo-900/20 border-indigo-500';
          case ServiceStatus.NO_SHOW: return 'bg-red-900/10 border-red-900/30 opacity-60';
          default: return 'bg-slate-800 border-slate-700';
      }
  };
  
  // Show No-Show button only if it's a booking
  const isBooking = session.type === SessionType.ONLINE_BOOKING || session.type === SessionType.PHONE_BOOKING;

  return (
    <div className="max-w-4xl mx-auto p-2 sm:p-4 pb-32 space-y-4 sm:space-y-6">
      {/* Client Header */}
      <div className="bg-indigo-600 rounded-3xl p-4 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start gap-4 sm:gap-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
                <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest">Active Session</p>
                <span className="bg-indigo-500/50 text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border border-indigo-400/30">
                  {session.type ? session.type.replace('_', ' ') : 'WALK IN'}
                </span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{client.name}</h2>
              {client.isGuest && (
                <span className="px-2 py-1 bg-orange-500/20 text-orange-300 text-[10px] rounded-full font-bold uppercase tracking-wider border border-orange-500/30">
                  Guest - Info at checkout
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 text-indigo-200 text-xs sm:text-sm">
              {client.phone ? <span>{client.phone}</span> : <span className="italic opacity-60">No phone</span>}
              <span className="hidden sm:inline">•</span>
              {client.email ? <span className="break-all">{client.email}</span> : <span className="italic opacity-60">No email</span>}
            </div>
          </div>
          <div className="w-full sm:w-auto flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-3 mt-2 sm:mt-0">
             <div className="bg-white/20 backdrop-blur-md rounded-2xl p-3 sm:p-4 text-center min-w-[100px]">
                <p className="text-indigo-100 text-[10px] sm:text-xs font-bold uppercase mb-1">Duration</p>
                <p className="text-xl sm:text-2xl font-mono text-white font-bold">{formatDuration(totalElapsed)}</p>
             </div>
             <div className="flex gap-2">
               {isBooking && (
                   <button
                      onClick={handleMarkNoShow}
                      className="flex items-center gap-2 px-3 py-2 bg-red-500/20 hover:bg-red-500 text-red-100 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-red-500/20 whitespace-nowrap"
                   >
                      <UserX className="w-3 h-3 sm:w-4 sm:h-4" /> No-Show
                   </button>
               )}
               {onCancelSession && (
                   <button
                      onClick={() => setShowCancelConfirm(true)}
                      className="flex items-center gap-2 px-3 py-2 bg-slate-500/20 hover:bg-slate-500 text-slate-100 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-slate-500/20 whitespace-nowrap"
                   >
                      <X className="w-3 h-3 sm:w-4 sm:h-4" /> Cancel
                   </button>
               )}
             </div>
          </div>
        </div>
      </div>


      {/* Services List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center mb-2 sm:mb-4 px-1">
          <h3 className="text-lg sm:text-xl font-bold">Services</h3>
          <button onClick={() => setShowAddService(true)} className="flex items-center gap-2 text-indigo-400 hover:text-indigo-300 font-bold transition-colors text-sm sm:text-base">
            <Plus className="w-4 h-4 sm:w-5 sm:h-5" /> Add Service
          </button>
        </div>

        {session.services.map((service, idx) => (
          <div key={`${service.id}-${idx}`} className={`p-3 sm:p-4 rounded-2xl border transition-all flex flex-col gap-3 ${getServiceStatusStyles(service.status)}`}>
            {/* Top Row: Service details */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
              {/* Left side: Status + Info */}
              <div className="flex items-center gap-3 sm:gap-4">
                {service.status === ServiceStatus.COMPLETED ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-green-500/20 rounded-xl border border-green-500/30">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    <span className="text-xs font-bold text-green-500">Completed</span>
                  </div>
                ) : service.status === ServiceStatus.NO_SHOW ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 rounded-xl border border-red-500/30">
                    <XCircle className="w-5 h-5 text-red-500" />
                    <span className="text-xs font-bold text-red-500">No Show</span>
                  </div>
                ) : service.status === ServiceStatus.IN_PROGRESS ? (
                  <button
                    className="flex items-center gap-2 px-3 py-1.5 bg-orange-500 hover:bg-orange-400 rounded-xl transition-all active:scale-95"
                    onClick={() => toggleServiceStatus(service.id)}
                  >
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span className="text-xs font-bold text-white">End Service</span>
                  </button>
                ) : (
                  <button
                    className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all active:scale-95"
                    onClick={() => toggleServiceStatus(service.id)}
                  >
                    <Circle className="w-4 h-4 text-white" />
                    <span className="text-xs font-bold text-white">Start Service</span>
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p className={`font-bold text-base sm:text-lg truncate ${service.status === ServiceStatus.COMPLETED || service.status === ServiceStatus.NO_SHOW ? 'text-slate-400' : ''}`}>
                      {service.name}
                  </p>
                  {service.status === ServiceStatus.NO_SHOW && <span className="text-[10px] text-red-400 uppercase font-black tracking-wider block leading-tight">No Show</span>}
                  <p className="text-slate-400 text-xs sm:text-sm font-medium">{formatCurrency(service.price)} • {service.estimatedDuration} min est.</p>
                </div>
              </div>
              
              {/* Right side: Timer + Actions */}
              <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 pl-11 sm:pl-0">
                <div className="text-left sm:text-right">
                  {service.status === ServiceStatus.IN_PROGRESS && service.startedAt && <p className="font-mono text-indigo-400 font-bold text-sm sm:text-base">{formatDuration(Date.now() - service.startedAt)}</p>}
                  {service.status === ServiceStatus.COMPLETED && service.startedAt && service.completedAt && <p className="font-mono text-green-500 font-bold text-sm sm:text-base">{formatDuration(service.completedAt - service.startedAt)}</p>}
                </div>
                <div className="flex gap-2">
                  <button 
                      onClick={() => setActiveNoteId(activeNoteId === service.id ? null : service.id)}
                      className={`p-2 rounded-full transition-colors shrink-0 ${activeNoteId === service.id || service.notes ? 'bg-indigo-500/20 text-indigo-400' : 'hover:bg-indigo-500/10 text-slate-500 hover:text-indigo-400'}`}
                      title="Add Note"
                  >
                      <StickyNote className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button 
                      onClick={() => markServiceNoShow(service.id)}
                      disabled={service.status === ServiceStatus.COMPLETED || service.status === ServiceStatus.NO_SHOW}
                      className={`p-2 rounded-full transition-colors shrink-0 ${service.status === ServiceStatus.NO_SHOW ? 'text-red-500 bg-red-500/10' : 'hover:bg-red-500/10 text-slate-500 hover:text-red-500'}`}
                      title="Mark Service No-Show"
                  >
                      <UserX className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button 
                      onClick={() => removeService(service.id)}
                      className="p-2 rounded-full hover:bg-red-500/10 text-slate-500 hover:text-red-500 transition-colors shrink-0"
                      title="Remove Service"
                  >
                      <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Note Input Section - Toggles visibility */}
            {(activeNoteId === service.id || service.notes) && (
              <div className={`mt-1 pt-3 border-t ${service.status === ServiceStatus.COMPLETED ? 'border-slate-700/50' : 'border-indigo-500/20'}`}>
                {activeNoteId === service.id ? (
                  <div className="animate-in slide-in-from-top-2 fade-in duration-300">
                    <textarea 
                      value={service.notes || ''} 
                      onChange={(e) => updateServiceNote(service.id, e.target.value)}
                      placeholder="Add notes (e.g., razor fade, sensitive skin...)"
                      className="w-full bg-slate-900/50 border border-slate-700 rounded-xl p-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none resize-y min-h-[80px]"
                      autoFocus
                    />
                  </div>
                ) : (
                  service.notes && (
                    <div 
                      className="text-sm text-slate-300 bg-slate-900/30 p-3 rounded-xl cursor-pointer hover:bg-slate-900/50 transition-colors"
                      onClick={() => setActiveNoteId(service.id)}
                      title="Click to edit"
                    >
                      <span className="text-indigo-400 font-bold text-xs uppercase tracking-wider block mb-1">Notes</span>
                      {service.notes}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        ))}
        {!hasServices && (
          <div className="bg-slate-800/30 border-2 border-dashed border-slate-800 rounded-3xl p-8 sm:p-12 text-center text-slate-500">
            <p className="text-sm sm:text-base">No services selected. Click "Add Service" to begin.</p>
          </div>
        )}
      </div>

      {/* Tip Section */}
      {hasServices && (
        <div className="bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-700">
          <div className="flex items-center gap-2 mb-4 sm:mb-6"><Heart className="w-4 h-4 sm:w-5 sm:h-5 text-pink-500" /><h3 className="text-lg sm:text-xl font-bold">Add Tip</h3></div>
          <div className="grid grid-cols-4 gap-2 mb-4">
            {[10, 15, 20].map((percent) => {
              const calculated = Math.round(serviceTotal * (percent / 100));
              const isActive = tipAmount === calculated && customTip === '';
              return (
                <button key={percent} onClick={() => handleTipSelection(percent)} className={`py-2 sm:py-3 px-1 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-0.5 sm:gap-1 ${isActive ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-700/50 border-slate-700 text-slate-400'}`}>
                  <span className="font-black text-sm sm:text-lg">{percent}%</span><span className="text-[9px] sm:text-[10px] uppercase font-bold opacity-80">{formatCurrency(calculated)}</span>
                </button>
              );
            })}
            <button onClick={() => { setTipAmount(0); setCustomTip(''); onUpdateSession({ ...session, tipAmount: 0 }); }} className={`py-2 sm:py-3 px-1 rounded-xl border-2 transition-all flex items-center justify-center font-bold text-xs sm:text-sm ${tipAmount === 0 && customTip === '' ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-700/50 border-slate-700 text-slate-400'}`}>No Tip</button>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"><Coins className="h-4 w-4 text-slate-500" /></div>
            <input type="number" min="0" placeholder="Custom Tip" value={customTip} onChange={(e) => handleCustomTipChange(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-11 pr-4 focus:border-indigo-500 outline-none text-white placeholder-slate-600 text-sm sm:text-base" />
          </div>
        </div>
      )}

      {/* Payment Section */}
      {hasServices && (
        <div className="bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-700">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h3 className="text-lg sm:text-xl font-bold">Payment Breakdown</h3>
          </div>

          <div className="space-y-3 sm:space-y-4 mb-6 sm:mb-8">
            {[
              { id: PaymentMethod.CASH, icon: Banknote, label: 'Cash', color: 'indigo' },
              { id: PaymentMethod.UPI, icon: IndianRupee, label: 'UPI', color: 'orange' },
              { id: PaymentMethod.ONLINE, icon: CreditCard, label: 'Online', color: 'green' },
            ].map(method => {
              const currentValue = payments[method.id] || 0;
              const showError = isOverpaid && currentValue > 0;
              
              return (
              <div key={method.id} className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 bg-slate-900/50 p-3 sm:p-4 rounded-2xl border ${showError ? 'border-red-500/50 bg-red-500/5' : 'border-slate-700/50'}`}>
                <div className="flex items-center gap-3 w-full sm:w-32">
                  <div className={`p-2 rounded-lg bg-${method.color}-500/10 text-${method.color}-400 shrink-0`}><method.icon className="w-5 h-5" /></div>
                  <span className="font-bold text-slate-300">{method.label}</span>
                </div>
                <div className="flex-1 w-full flex flex-col gap-1">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <div className={`absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none font-bold ${showError ? 'text-red-500' : 'text-slate-500'}`}>₹</div>
                      <input
                        type="number"
                        min="0"
                        onKeyDown={(e) => {
                          if (['-', '+', 'e', 'E'].includes(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        value={payments[method.id] || ''}
                        onChange={(e) => handlePaymentChange(method.id, e.target.value)}
                        className={`w-full bg-slate-800 border rounded-xl py-2 pl-7 pr-3 outline-none font-mono text-sm sm:text-base transition-colors ${showError ? 'border-red-500 focus:border-red-500 text-red-500' : 'border-slate-700 focus:border-indigo-500 text-white'}`}
                        placeholder="0.00"
                      />
                    </div>
                    <button
                      onClick={() => autoFillPayment(method.id)}
                      className="px-3 sm:px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-slate-600 whitespace-nowrap"
                    >
                      Fill
                    </button>
                  </div>
                  {showError && (
                     <p className="text-[10px] text-red-400 font-bold animate-in slide-in-from-top-1 ml-1">
                        Amount exceeds total bill
                     </p>
                  )}
                </div>
              </div>
            );
            })}
          </div>

          {/* Totals & Status */}
          <div className="space-y-3 pt-6 border-t border-slate-700">
            <div className="flex justify-between items-center text-slate-400 text-sm sm:text-base">
              <span>Bill Amount</span>
              <span className="font-mono text-lg">{formatCurrency(finalTotal)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-400 text-sm sm:text-base">
              <span>Total Entered</span>
              <span className={`font-mono text-lg ${isOverpaid ? 'text-red-500' : 'text-indigo-400'}`}>{formatCurrency(totalPaid)}</span>
            </div>
            
            <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-0 p-4 rounded-2xl border ${isFullyPaid ? 'bg-green-500/10 border-green-500/50' : balanceRemaining > 0 ? 'bg-orange-500/10 border-orange-500/50' : 'bg-red-500/10 border-red-500/50'}`}>
              <div className="flex items-center gap-2">
                {isFullyPaid ? <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" /> : <AlertCircle className={`w-5 h-5 shrink-0 ${balanceRemaining > 0 ? 'text-orange-500' : 'text-red-500'}`} />}
                <span className={`font-bold text-sm sm:text-base ${isFullyPaid ? 'text-green-500' : balanceRemaining > 0 ? 'text-orange-500' : 'text-red-500'}`}>
                  {isFullyPaid ? 'Full Payment Covered' : balanceRemaining > 0 ? 'Remaining Balance' : 'Overpaid Amount'}
                </span>
              </div>
              <span className="text-2xl font-black font-mono self-end sm:self-auto">
                {formatCurrency(Math.abs(balanceRemaining))}
              </span>
            </div>
          </div>

          {/* Actions & Toggles */}
          <div className="mt-8 flex flex-col gap-4">
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Request Review Toggle */}
                <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl cursor-pointer hover:bg-slate-900 transition-colors border border-slate-800" onClick={() => setSendReview(!sendReview)}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-5 rounded-full p-0.5 transition-colors relative ${sendReview ? 'bg-indigo-600' : 'bg-slate-600'}`}>
                      <div className={`bg-white w-4 h-4 rounded-full transition-transform absolute top-0.5 left-0.5 ${sendReview ? 'translate-x-5' : 'translate-x-0'}`} />
                    </div>
                    <span className="font-bold text-slate-300 text-xs sm:text-sm">Request review</span>
                  </div>
                  <Send className={`w-4 h-4 ${sendReview ? 'text-indigo-400' : 'text-slate-600'}`} />
                </div>

                {/* Send Receipt Toggle */}
                <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl cursor-pointer hover:bg-slate-900 transition-colors border border-slate-800" onClick={() => setSendReceipt(!sendReceipt)}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-5 rounded-full p-0.5 transition-colors relative ${sendReceipt ? 'bg-green-600' : 'bg-slate-600'}`}>
                      <div className={`bg-white w-4 h-4 rounded-full transition-transform absolute top-0.5 left-0.5 ${sendReceipt ? 'translate-x-5' : 'translate-x-0'}`} />
                    </div>
                    <span className="font-bold text-slate-300 text-xs sm:text-sm">Send Receipt</span>
                  </div>
                  <Receipt className={`w-4 h-4 ${sendReceipt ? 'text-green-400' : 'text-slate-600'}`} />
                </div>
            </div>

            <button
              disabled={!allCompleted || !isFullyPaid}
              onClick={handleCompleteClick}
              className={`w-full py-4 sm:py-5 rounded-2xl font-black text-lg sm:text-xl flex items-center justify-center gap-3 shadow-lg transition-all active:scale-95 ${
                allCompleted && isFullyPaid ? 'bg-green-600 hover:bg-green-500 text-white shadow-green-600/20' : 'bg-slate-700 text-slate-500 cursor-not-allowed'
              }`}
            >
              <span className="truncate">Complete & Record</span> <CheckCircle2 className="w-6 h-6 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Missing Contact Info Modal */}
      {missingContactType && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in zoom-in-95 duration-200">
           <div className="bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-red-500/30">
              <div className="text-center mb-6">
                 <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-8 h-8 text-red-500" />
                 </div>
                 <h3 className="text-xl font-bold text-white">Missing {missingContactType === 'email' ? 'Email' : 'Phone'}</h3>
                 <p className="text-slate-400 text-sm mt-2">
                    Please enter the client's {missingContactType} to send the receipt. This will be saved to their profile.
                 </p>
              </div>

              <div className="space-y-4">
                 <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1 mb-1 block">
                      {missingContactType === 'email' ? 'Email Address' : 'Phone Number'}
                    </label>
                    <input 
                       type={missingContactType === 'email' ? 'email' : 'tel'} 
                       value={contactUpdateValue}
                       onChange={(e) => setContactUpdateValue(e.target.value)}
                       placeholder={missingContactType === 'email' ? 'client@example.com' : '555-0123'}
                       className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                       autoFocus
                    />
                 </div>
                 
                 <div className="flex gap-3">
                    <button 
                      onClick={() => { setMissingContactType(null); setPendingCompletion(false); }}
                      className="flex-1 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-700 transition-colors"
                    >
                      Skip
                    </button>
                    <button 
                      onClick={handleSaveContactInfo}
                      disabled={!contactUpdateValue}
                      className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Save className="w-4 h-4" /> Save & Send
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Guest Info Modal */}
      {showGuestInfoModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in zoom-in-95 duration-200">
           <div className="bg-slate-800 w-full max-w-md rounded-3xl shadow-2xl border border-orange-500/30 overflow-hidden">
              {/* Header */}
              <div className="p-6 border-b border-slate-700 bg-slate-900/50">
                 <div className="flex items-center gap-3 mb-2">
                    <div className="w-12 h-12 bg-orange-500/20 rounded-full flex items-center justify-center">
                       <User className="w-6 h-6 text-orange-400" />
                    </div>
                    <div>
                       <h3 className="text-xl font-bold text-white">Customer Information</h3>
                       <p className="text-slate-400 text-sm">Enter details for records and receipt</p>
                    </div>
                 </div>
              </div>

              {/* Form */}
              <div className="p-6 space-y-4">
                 {/* Name */}
                 <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1 mb-1 block">
                      Name <span className="text-slate-600 font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                       <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                       <input
                          type="text"
                          value={guestName}
                          onChange={(e) => {
                            setGuestName(e.target.value);
                            if (guestInfoErrors.name) setGuestInfoErrors(prev => ({...prev, name: undefined}));
                          }}
                          placeholder="Customer Name"
                          className={`w-full bg-slate-900 border rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none transition-colors ${guestInfoErrors.name ? 'border-red-500 focus:border-red-500' : 'border-slate-700 focus:border-indigo-500'}`}
                          autoFocus
                       />
                    </div>
                    {guestInfoErrors.name && (
                       <div className="flex items-center gap-1.5 mt-1.5 text-red-400 animate-in slide-in-from-left-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span className="text-xs font-bold">{guestInfoErrors.name}</span>
                       </div>
                    )}
                 </div>

                 {/* Phone */}
                 <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1 mb-1 block">
                      Phone <span className="text-slate-600 font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                       <Phone className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                       <input
                          type="tel"
                          value={guestPhone}
                          onChange={(e) => {
                            setGuestPhone(e.target.value);
                            if (guestInfoErrors.phone) setGuestInfoErrors(prev => ({...prev, phone: undefined}));
                          }}
                          placeholder="10-digit number"
                          className={`w-full bg-slate-900 border rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none transition-colors ${guestInfoErrors.phone ? 'border-red-500 focus:border-red-500' : 'border-slate-700 focus:border-indigo-500'}`}
                          maxLength={10}
                       />
                    </div>
                    {guestInfoErrors.phone && (
                       <div className="flex items-center gap-1.5 mt-1.5 text-red-400 animate-in slide-in-from-left-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span className="text-xs font-bold">{guestInfoErrors.phone}</span>
                       </div>
                    )}
                 </div>

                 {/* Email */}
                 <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1 mb-1 block">
                      Email <span className="text-slate-600 font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                       <Mail className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                       <input
                          type="email"
                          value={guestEmail}
                          onChange={(e) => {
                            setGuestEmail(e.target.value);
                            if (guestInfoErrors.email) setGuestInfoErrors(prev => ({...prev, email: undefined}));
                          }}
                          placeholder="email@example.com"
                          className={`w-full bg-slate-900 border rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none transition-colors ${guestInfoErrors.email ? 'border-red-500 focus:border-red-500' : 'border-slate-700 focus:border-indigo-500'}`}
                       />
                    </div>
                    {guestInfoErrors.email && (
                       <div className="flex items-center gap-1.5 mt-1.5 text-red-400 animate-in slide-in-from-left-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span className="text-xs font-bold">{guestInfoErrors.email}</span>
                       </div>
                    )}
                 </div>

                 <p className="text-xs text-slate-500 text-center pt-2">
                    All fields are optional. Skip to complete as Guest.
                 </p>
              </div>

              {/* Actions */}
              <div className="p-6 pt-0 flex gap-3">
                 <button
                   onClick={handleSkipGuestInfo}
                   className="flex-1 py-3 rounded-xl font-bold text-slate-400 bg-slate-700 hover:bg-slate-600 transition-colors"
                 >
                   Skip & Complete
                 </button>
                 <button
                   onClick={handleSaveGuestInfo}
                   className="flex-1 py-3 bg-orange-500 hover:bg-orange-400 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg transition-colors"
                 >
                   <Save className="w-4 h-4" /> Save & Complete
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Add Service Modal */}
      {showAddService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-800 w-full max-w-lg rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-700 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h4 className="text-lg sm:text-xl font-bold">Available Services</h4>
              <button onClick={() => setShowAddService(false)} className="text-slate-500 hover:text-white text-2xl">&times;</button>
            </div>
            <div className="space-y-3">
              {loadingServices ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                  <span className="ml-2 text-slate-400">Loading services...</span>
                </div>
              ) : availableServices.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <p>No services available for this store</p>
                </div>
              ) : (
                availableServices.map(s => {
                  const isAlreadyAdded = session.services.some(existing => existing.id === s.id);
                  return (
                    <button key={s.id} onClick={() => !isAlreadyAdded && addService(s)} disabled={isAlreadyAdded} className={`w-full p-3 sm:p-4 border rounded-xl flex justify-between items-center transition-all group ${isAlreadyAdded ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed opacity-60' : 'bg-slate-700/50 hover:bg-indigo-600 border-slate-600 hover:border-indigo-400'}`}>
                      <div className="flex items-center gap-3 text-left">
                        {isAlreadyAdded ? <Check className="w-5 h-5 text-green-500 shrink-0" /> : <div className="w-5 h-5 shrink-0" />}
                        <div>
                          <span className="font-bold block text-sm sm:text-base">{s.name}</span>
                          {s.category && <span className="text-[10px] text-slate-400">{s.category}</span>}
                          {isAlreadyAdded && <span className="text-[10px] uppercase tracking-wider text-green-500 font-bold ml-2">Already Added</span>}
                        </div>
                      </div>
                      <span className={`font-mono font-bold text-sm sm:text-base ${isAlreadyAdded ? 'text-slate-600' : 'group-hover:text-white text-indigo-400'}`}>{formatCurrency(s.price)}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal.open && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">{confirmModal.title}</h3>
            <p className="text-slate-400 mb-6">{confirmModal.message}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmModal({ open: false, title: '', message: '', onConfirm: () => {} })}
                className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl hover:bg-red-500 transition-colors font-medium"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Session Confirmation Modal */}
      {showCancelConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[80] p-4">
          <div className="bg-slate-900 border border-red-500/30 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center">
                <XCircle className="w-6 h-6 text-red-500" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Cancel Session?</h3>
                <p className="text-slate-400 text-sm">This action cannot be undone</p>
              </div>
            </div>
            <p className="text-slate-300 mb-6">
              Are you sure you want to cancel this session? All services and progress will be discarded.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-colors font-medium"
              >
                Keep Session
              </button>
              <button
                onClick={() => {
                  setShowCancelConfirm(false);
                  onCancelSession?.();
                }}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl hover:bg-red-500 transition-colors font-bold flex items-center justify-center gap-2"
              >
                <XCircle className="w-4 h-4" /> Cancel Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
