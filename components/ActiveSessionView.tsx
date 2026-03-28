import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActiveSession, Client, ServiceStatus, Service, SessionService, SessionProduct, PaymentMethod, SessionType } from '../types';
import { AVAILABLE_SERVICES, formatCurrency } from '../constants';
import { formatDuration } from '../utils/time';
import { useTimezone } from '../src/hooks';
import { CheckCircle2, Circle, Clock, Plus, Minus, IndianRupee, CreditCard, Banknote, Send, Check, Heart, Coins, AlertCircle, Trash2, UserX, XCircle, StickyNote, FileText, Mail, MessageSquare, Smartphone, X, Save, Receipt, Loader2, User, Phone, Star, Percent, Search, ShoppingBag, Package, PauseCircle } from 'lucide-react';

interface ActiveSessionViewProps {
  session: ActiveSession;
  client: Client;
  onUpdateSession: (session: ActiveSession) => void;
  onCompleteSession: (method: PaymentMethod, sendReview: boolean, updatedClient?: Client, gstSkipped?: boolean, discountData?: { discountPercentage: number; discountAmount: number; discountReason: string }) => void;
  onCancelSession?: () => void; // Optional callback to cancel/abort the session
  onParkSession?: () => void; // Optional callback to park the session
  storeId?: string; // Optional store ID to filter services
  businessId?: string; // Business ID for multi-tenancy
  businessName?: string; // Business display name for receipts
  storeName?: string; // Store display name for receipts
  storeAddress?: string; // Store address for receipts
  staffId?: string; // Staff ID for discount eligibility check
}

export const ActiveSessionView: React.FC<ActiveSessionViewProps> = ({ session, client, onUpdateSession, onCompleteSession, onCancelSession, onParkSession, storeId, businessId, businessName, storeName, storeAddress, staffId }) => {
  const { t } = useTranslation(['session', 'common']);
  const { tz } = useTimezone(storeId);
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [showAddService, setShowAddService] = useState(false);
  const [tipAmount, setTipAmount] = useState<number>(session.tipAmount || 0);
  const [customTip, setCustomTip] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  // Services state - load from API
  const [availableServices, setAvailableServices] = useState<Service[]>(AVAILABLE_SERVICES);
  const [loadingServices, setLoadingServices] = useState(false);
  const [serviceSearch, setServiceSearch] = useState('');

  // Toggles & Completion State
  const [sendReview, setSendReview] = useState(true);
  const [sendReceipt, setSendReceipt] = useState(false); // Default OFF to prevent auto-opening email/sms apps

  // Receipt Modal State
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptData, setReceiptData] = useState<{
    clientName: string;
    services: { name: string; price: number; startedAt?: number; completedAt?: number }[];
    products?: { name: string; sellingPrice: number; quantity: number }[];
    tip: number;
    total: number;
    taxAmount: number;
    gstRate: number;
    gstEnabled: boolean;
    taxLabel: string;
    gstin: string;
    paymentMethod: string;
    date: string;
    pointsEarned?: number;
    previousPoints?: number;
    totalPointsBalance?: number;
    customerCode?: string;
    discountPercentage?: number;
    discountAmount?: number;
    discountReason?: string;
  } | null>(null);
  const [pendingFinalClient, setPendingFinalClient] = useState<typeof client | null>(null);

  // Contact Prompt Modal State
  const [missingContactType, setMissingContactType] = useState<'email' | 'phone' | null>(null);
  const [contactUpdateValue, setContactUpdateValue] = useState('');
  const [pendingCompletion, setPendingCompletion] = useState(false);

  // Guest Info State (inline fields) - initialize from client data if available
  const [guestName, setGuestName] = useState(client.isGuest && client.name && !client.name.startsWith('Guest_') && !client.name.startsWith('Walk-in') ? client.name : '');
  const [guestPhone, setGuestPhone] = useState(client.isGuest && client.phone ? client.phone : '');
  const [guestEmail, setGuestEmail] = useState(client.isGuest && client.email ? client.email : '');
  const [guestGender, setGuestGender] = useState<string>(client.isGuest && client.gender ? client.gender : '');

  // Cancel Session State
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Rewards State (display only - no redemption)
  const [rewardsCustomer, setRewardsCustomer] = useState<{
    name: string;
    phone: string;
    points: number;
    pointValue: number;
    customerCode?: string;
  } | null>(null);
  const [rewardsLoading, setRewardsLoading] = useState(false);
  const [pointsPerVisit, setPointsPerVisit] = useState(10);

  // Bill Posting Confirmation State
  const [showBillPostConfirm, setShowBillPostConfirm] = useState(false);

  // Credit validation state
  const [showCreditPrompt, setShowCreditPrompt] = useState(false);
  const [creditClientName, setCreditClientName] = useState('');
  const [creditClientPhone, setCreditClientPhone] = useState('');
  const [creditLimitExceeded, setCreditLimitExceeded] = useState(false);
  const [creditOutstanding, setCreditOutstanding] = useState(0);

  // Billing / Tax settings
  const [billingSettings, setBillingSettings] = useState<{ gstEnabled: boolean; gstRate: number; gstin: string; taxLabel: string }>({ gstEnabled: false, gstRate: 18, gstin: '', taxLabel: 'GST' });
  const [gstSkipped, setGstSkipped] = useState(false);

  // Discount state
  const [discountEligible, setDiscountEligible] = useState(false);
  const [allowedPercentages, setAllowedPercentages] = useState<number[]>([]);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountReason, setDiscountReason] = useState('');
  const [allowCustomAmount, setAllowCustomAmount] = useState(false);
  const [maxDiscountPercentage, setMaxDiscountPercentage] = useState(30);
  const [useCustomAmount, setUseCustomAmount] = useState(false);
  const [customDiscountAmount, setCustomDiscountAmount] = useState('');
  const [customDiscountError, setCustomDiscountError] = useState('');

  // Product state
  const [sessionProducts, setSessionProducts] = useState<SessionProduct[]>(session.products || []);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(false);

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
    [PaymentMethod.CARD]: session.splitPayments?.[PaymentMethod.CARD] || 0,
    [PaymentMethod.CREDIT]: session.splitPayments?.[PaymentMethod.CREDIT] || 0,
    [PaymentMethod.NO_SHOW]: 0,
  });

  // Save guest info to session when fields change (debounced)
  useEffect(() => {
    if (!client.isGuest) return;
    const timer = setTimeout(() => {
      const hasChanges = guestName.trim() || guestPhone.trim() || guestEmail.trim() || guestGender;
      if (hasChanges) {
        const cleanPhone = guestPhone.replace(/\D/g, '');
        const updatedClient: Client = {
          ...client,
          name: guestName.trim() || client.name,
          phone: cleanPhone || client.phone || '',
          email: guestEmail.trim() || client.email || '',
          gender: (guestGender as Client['gender']) || client.gender,
        };
        onUpdateSession({ ...session, client: updatedClient });
      }
    }, 1500); // 1.5s debounce to avoid excessive saves
    return () => clearTimeout(timer);
  }, [guestName, guestPhone, guestEmail, guestGender]);

  // Auto-lookup existing client when guest phone reaches 10 digits
  useEffect(() => {
    if (!client.isGuest) return;
    const cleanPhone = guestPhone.replace(/\D/g, '');
    if (cleanPhone.length !== 10 || !businessId) return;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/customers/lookup?phone=${encodeURIComponent(cleanPhone)}&businessId=${businessId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.found && data.customer?.name) {
          // Auto-fill name, email, gender from existing client record
          setGuestName(data.customer.name);
          if (data.customer.email && !guestEmail) {
            setGuestEmail(data.customer.email);
          }
          if (data.customer.gender && !guestGender) {
            setGuestGender(data.customer.gender);
          }
          // Immediately update session so header reflects matched client name
          const updatedClient: Client = {
            ...client,
            name: data.customer.name,
            phone: cleanPhone,
            email: data.customer.email || guestEmail || client.email || '',
            isGuest: true, // Keep true so customer info fields stay visible
          };
          onUpdateSession({ ...session, client: updatedClient });
          // Trigger rewards lookup for this known customer
          lookupRewardsByPhone(cleanPhone);
        }
      } catch {
        // Silently fail — phone lookup is best-effort
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [guestPhone, client.isGuest, businessId]);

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
              category: s.category,
              code: s.code,
              description: s.description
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

  // Fetch billing/tax settings
  useEffect(() => {
    if (!businessId) return;
    (async () => {
      try {
        const res = await fetch(`/api/settings/system/billing?businessId=${businessId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data) {
            setBillingSettings({
              gstEnabled: data.data.gstEnabled ?? false,
              gstRate: Number(data.data.gstRate) || 18,
              gstin: data.data.gstin || '',
              taxLabel: data.data.taxLabel || 'GST',
            });
          }
        }
      } catch { /* ignore */ }
    })();
  }, [businessId]);

  // Fetch discount eligibility on mount
  useEffect(() => {
    if (!businessId) return;
    (async () => {
      try {
        const params = new URLSearchParams({ businessId });
        if (storeId) params.set('storeId', storeId);
        if (staffId) params.set('staffId', staffId);
        const res = await fetch(`/api/discount-eligibility?${params}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data) {
            setDiscountEligible(data.data.eligible || false);
            setAllowedPercentages(data.data.allowedPercentages || []);
            setAllowCustomAmount(data.data.allowCustomAmount || false);
            setMaxDiscountPercentage(data.data.maxDiscountPercentage || 30);
          }
        }
      } catch { /* ignore */ }
    })();
  }, [businessId, storeId, staffId]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTotalElapsed(Date.now() - session.startTime);
    }, 1000);

    return () => clearInterval(interval);
  }, [session.startTime]);

  // Fix: Explicitly type reduce callback parameters and cast Object.values to number array to resolve unknown type errors
  const serviceTotal: number = session.services.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price * (s.quantity || 1)), 0);
  // Discount applied before GST
  const discountAmount: number = useCustomAmount && customDiscountAmount && !customDiscountError
    ? Math.round(Number(customDiscountAmount))
    : discountPercent > 0 ? Math.round(serviceTotal * discountPercent / 100) : 0;
  const discountedServiceTotal: number = serviceTotal - discountAmount;
  // Tax calculation (additive) — skip if GST toggle is off for this session; applied on discounted total
  const taxAmount: number = (billingSettings.gstEnabled && !gstSkipped) ? Math.round(discountedServiceTotal * billingSettings.gstRate / 100) : 0;
  // Product total
  const productTotal: number = sessionProducts.reduce((acc: number, p: SessionProduct) => acc + p.sellingPrice * p.quantity, 0);
  // Fix: Ensure serviceTotal and tipAmount are explicitly treated as numbers for the addition operation
  const finalTotal: number = (discountedServiceTotal as number) + (tipAmount as number) + taxAmount + productTotal;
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
      totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price * (s.quantity || 1)), 0)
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
      totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price * (s.quantity || 1)), 0)
    });
  };

  const calcTotal = (services: SessionService[]) =>
    services.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price * (s.quantity || 1)), 0);

  const addService = (service: Service) => {
    const existing = session.services.find(s => s.id === service.id);
    let updatedServices: SessionService[];
    if (existing) {
      // Increment quantity
      updatedServices = session.services.map(s =>
        s.id === service.id ? { ...s, quantity: (s.quantity || 1) + 1 } : s
      );
    } else {
      const newSessionService: SessionService = { ...service, status: ServiceStatus.PENDING, quantity: 1 };
      updatedServices = [...session.services, newSessionService];
    }
    onUpdateSession({
      ...session,
      services: updatedServices,
      totalAmount: calcTotal(updatedServices)
    });
    if (!existing) setShowAddService(false);
  };

  const decrementService = (serviceId: string) => {
    const service = session.services.find(s => s.id === serviceId);
    if (!service) return;
    let updatedServices: SessionService[];
    if ((service.quantity || 1) > 1) {
      updatedServices = session.services.map(s =>
        s.id === serviceId ? { ...s, quantity: (s.quantity || 1) - 1 } : s
      );
    } else {
      updatedServices = session.services.filter(s => s.id !== serviceId);
    }
    onUpdateSession({
      ...session,
      services: updatedServices,
      totalAmount: calcTotal(updatedServices)
    });
  };

  const removeService = (serviceId: string) => {
    setConfirmModal({
      open: true,
      title: t('removeServiceModal.title'),
      message: t('removeServiceModal.message'),
      onConfirm: () => {
        const updatedServices = session.services.filter(s => s.id !== serviceId);
        onUpdateSession({
          ...session,
          services: updatedServices,
          totalAmount: calcTotal(updatedServices)
        });
        setConfirmModal({ open: false, title: '', message: '', onConfirm: () => {} });
      }
    });
  };

  const markServiceNoShow = (serviceId: string) => {
    setConfirmModal({
      open: true,
      title: t('noShowServiceModal.title'),
      message: t('noShowServiceModal.message'),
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
          totalAmount: updatedServices.reduce((acc: number, s: SessionService) => acc + (s.status === ServiceStatus.NO_SHOW ? 0 : s.price * (s.quantity || 1)), 0)
        });
        setConfirmModal({ open: false, title: '', message: '', onConfirm: () => {} });
      }
    });
  };

  // --- Product functions ---
  const fetchProducts = async () => {
    if (!businessId) return;
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams({ businessId });
      if (storeId) params.append('storeId', storeId);
      params.append('active', 'true');
      const response = await fetch(`/api/products?${params}`);
      if (response.ok) {
        const data = await response.json();
        setAvailableProducts(data.products || data || []);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoadingProducts(false);
    }
  };

  const addProduct = (product: any) => {
    setSessionProducts(prev => {
      const existing = prev.find(p => p.productId === product.productId);
      let updated: SessionProduct[];
      if (existing) {
        updated = prev.map(p => p.productId === product.productId ? { ...p, quantity: p.quantity + 1 } : p);
      } else {
        updated = [...prev, {
          productId: product.productId,
          name: product.name,
          sellingPrice: Number(product.sellingPrice),
          quantity: 1,
          unit: product.unit,
          category: product.category,
          gstRate: product.gstRate ? Number(product.gstRate) : undefined,
        }];
      }
      onUpdateSession({ ...session, products: updated });
      return updated;
    });
  };

  const updateProductQuantity = (productId: string, qty: number) => {
    if (qty < 1) {
      removeProduct(productId);
      return;
    }
    setSessionProducts(prev => {
      const updated = prev.map(p => p.productId === productId ? { ...p, quantity: qty } : p);
      onUpdateSession({ ...session, products: updated });
      return updated;
    });
  };

  const removeProduct = (productId: string) => {
    setSessionProducts(prev => {
      const updated = prev.filter(p => p.productId !== productId);
      onUpdateSession({ ...session, products: updated });
      return updated;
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

  // --- Rewards Auto-Lookup (display only) ---

  const lookupRewardsByPhone = async (phone: string) => {
    if (!phone || !businessId) return;
    setRewardsLoading(true);
    try {
      const [balRes, profileRes, settingsRes] = await Promise.all([
        fetch(`/api/loyalty/${encodeURIComponent(phone)}/balance?businessId=${businessId}`),
        fetch(`/api/clients/${encodeURIComponent(phone)}?businessId=${businessId}`),
        fetch(`/api/settings/loyalty?businessId=${businessId}`)
      ]);
      const balData = await balRes.json();
      const profileData = profileRes.ok ? await profileRes.json() : null;
      const settingsData = settingsRes.ok ? await settingsRes.json() : null;
      const raw = profileData?.data || profileData;
      const customerCode = raw?.customerCode || raw?.customer_code || client.customerCode || '';

      const settings = settingsData?.data || settingsData;
      if (settings?.pointsPerVisit) {
        setPointsPerVisit(settings.pointsPerVisit);
      }

      setRewardsCustomer({
        name: client.name || 'Customer',
        phone,
        points: balData.currentPoints || 0,
        pointValue: balData.pointValue || 1,
        customerCode
      });
    } catch (err) {
      // Silently fail for auto-lookup
    } finally {
      setRewardsLoading(false);
    }
  };

  // Auto-lookup rewards for non-guest clients
  useEffect(() => {
    if (client.phone && !client.isGuest && businessId) {
      lookupRewardsByPhone(client.phone);
    }
  }, [client.phone, client.isGuest, businessId]);

  // --- Invoice/Receipt Logic ---

  const receiptBusinessName = businessName || '';
  const receiptStoreName = storeName || session.storeName || '';

  const generateInvoiceText = () => {
    const date = new Date().toLocaleDateString();
    let text = 'PAYMENT RECEIPT\n';
    if (receiptBusinessName) {
      text += `Business: ${receiptBusinessName}\n`;
    }
    if (receiptStoreName) {
      text += `Store: ${receiptStoreName}\n`;
    }
    text += `Date: ${date}\nClient: ${client.name}\n\nServices:\n`;

    session.services.forEach(s => {
      if (s.status !== ServiceStatus.NO_SHOW) {
        text += `- ${s.name}: ₹${s.price}\n`;
      }
    });

    if (sessionProducts.length > 0) {
      text += `\nProducts:\n`;
      sessionProducts.forEach(p => {
        text += `- ${p.name} × ${p.quantity}: ₹${p.sellingPrice * p.quantity}\n`;
      });
    }

    if (tipAmount > 0) {
      text += `\nTip: ₹${tipAmount}`;
    }

    text += `\n\nTOTAL PAID: ₹${finalTotal.toFixed(0)}`;

    // Add rewards info for non-guest clients
    if (client.phone && !client.isGuest && pointsPerVisit > 0) {
      text += `\n\nRewards: You earned ${pointsPerVisit} points!`;
      const totalBal = (rewardsCustomer?.points || 0) + pointsPerVisit;
      text += `\nTotal Balance: ${totalBal} points`;
    }

    text += `\n\nThank you for visiting!`;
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
        onCompleteSession(PaymentMethod.CASH, sendReview, undefined, gstSkipped, hasActiveDiscount ? { discountPercentage: discountPercent, discountAmount, discountReason } : undefined);
    }
  };

  // Show confirmation dialog before posting bill
  const handleCompleteClick = async () => {
    const creditAmt = payments[PaymentMethod.CREDIT] || 0;
    if (creditAmt > 0) {
      // Check if client has name + valid 10-digit phone
      const existingName = client.name && !client.name.startsWith('Guest_') && !client.name.startsWith('Walk-in') ? client.name : '';
      const existingPhone = client.phone?.replace(/\D/g, '') || '';
      const hasValidPhone = /^\d{10}$/.test(existingPhone);
      const hasName = !!existingName;

      if (hasName && hasValidPhone) {
        // Auto-pass: existing client with valid info — check credit limit
        try {
          const limitRes = await fetch(`/api/credit-report/limit?businessId=${businessId}`);
          const limitData = await limitRes.json();
          const limit = limitData.creditLimit || 1000;
          const outRes = await fetch(`/api/credit-report/customer-outstanding?businessId=${businessId}&phone=${existingPhone}`);
          const outData = await outRes.json();
          const outstanding = outData.outstanding || 0;
          if (outstanding + creditAmt > limit) {
            setCreditOutstanding(outstanding);
            setCreditLimitExceeded(true);
            setCreditClientName(existingName);
            setCreditClientPhone(existingPhone);
            setShowCreditPrompt(true);
            return;
          }
        } catch {}
        setShowBillPostConfirm(true);
      } else {
        // Need name + phone
        setCreditClientName(existingName || guestName || '');
        setCreditClientPhone(existingPhone || guestPhone?.replace(/\D/g, '') || '');
        setCreditLimitExceeded(false);
        setShowCreditPrompt(true);
      }
    } else {
      setShowBillPostConfirm(true);
    }
  };

  const handleCreditPromptConfirm = async () => {
    const cleanPhone = creditClientPhone.replace(/\D/g, '');
    if (!creditClientName.trim()) { return; }
    if (!/^\d{10}$/.test(cleanPhone)) { return; }

    // Check credit limit
    try {
      const limitRes = await fetch(`/api/credit-report/limit?businessId=${businessId}`);
      const limitData = await limitRes.json();
      const limit = limitData.creditLimit || 1000;
      const outRes = await fetch(`/api/credit-report/customer-outstanding?businessId=${businessId}&phone=${cleanPhone}`);
      const outData = await outRes.json();
      const outstanding = outData.outstanding || 0;
      const creditAmt = payments[PaymentMethod.CREDIT] || 0;
      if (outstanding + creditAmt > limit) {
        setCreditOutstanding(outstanding);
        setCreditLimitExceeded(true);
        return;
      }
    } catch {}

    // Update guest info so it's saved with the session
    setGuestName(creditClientName.trim());
    setGuestPhone(cleanPhone);
    setShowCreditPrompt(false);
    setCreditLimitExceeded(false);
    setShowBillPostConfirm(true);
  };

  // Actually complete the session after confirmation
  const handleConfirmBillPost = async () => {
    setShowBillPostConfirm(false);

    // For guest clients, build updated client from inline fields
    let finalClient = client;
    if (client.isGuest) {
      const cleanPhone = guestPhone.replace(/\D/g, '');
      // Generate unique guest name if not provided (e.g., "Guest_12345")
      const uniqueGuestName = guestName.trim() || `Guest_${Date.now().toString().slice(-5)}`;
      finalClient = {
        ...client,
        name: uniqueGuestName,
        phone: cleanPhone || '',
        email: guestEmail.trim() || '',
        gender: (guestGender as Client['gender']) || client.gender,
        isGuest: !guestName.trim() && !cleanPhone  // Still guest if no info provided
      };
    }

    // Auto-create client profile and get customerCode if phone is provided
    let customerCode: string | undefined;
    if (finalClient.phone && businessId) {
      try {
        const profileRes = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientPhone: finalClient.phone,
            clientName: finalClient.name,
            clientEmail: finalClient.email || '',
            gender: finalClient.gender || '',
            businessId,
            primaryStoreId: storeId,
          }),
        });
        if (profileRes.ok) {
          const profileData = await profileRes.json();
          customerCode = profileData.data?.customer_code || profileData.data?.customerCode;
        }
      } catch (e) {
        console.error('Auto-create client profile failed:', e);
      }
    }
    // Fallback: use code from rewards lookup or client object
    if (!customerCode) {
      customerCode = rewardsCustomer?.customerCode || client.customerCode;
    }

    // Generate receipt data for display
    const completedServices = session.services
      .filter(s => s.status !== ServiceStatus.NO_SHOW)
      .map(s => ({ name: s.name, price: s.price, startedAt: s.startedAt, completedAt: s.completedAt }));

    const paymentMethodDisplay = Object.entries(payments)
      .filter(([_, amount]) => (amount as number) > 0)
      .map(([method, amount]) => `${method}: ₹${(amount as number).toFixed(0)}`)
      .join(', ') || 'Cash';

    const isRewardsEligible = !!(finalClient.phone && !finalClient.isGuest && pointsPerVisit > 0);
    setReceiptData({
      clientName: finalClient.name,
      services: completedServices,
      products: sessionProducts.length > 0 ? sessionProducts.map(p => ({ name: p.name, sellingPrice: p.sellingPrice, quantity: p.quantity })) : undefined,
      tip: tipAmount,
      total: finalTotal,
      taxAmount: taxAmount,
      gstRate: billingSettings.gstRate,
      gstEnabled: billingSettings.gstEnabled && !gstSkipped,
      taxLabel: billingSettings.taxLabel,
      gstin: billingSettings.gstin,
      paymentMethod: paymentMethodDisplay,
      date: new Date().toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: tz
      }),
      pointsEarned: isRewardsEligible ? pointsPerVisit : undefined,
      previousPoints: isRewardsEligible ? (rewardsCustomer?.points || 0) : undefined,
      totalPointsBalance: isRewardsEligible ? (rewardsCustomer?.points || 0) + pointsPerVisit : undefined,
      customerCode,
      discountPercentage: hasActiveDiscount ? discountPercent : undefined,
      discountAmount: hasActiveDiscount && discountAmount > 0 ? discountAmount : undefined,
      discountReason: hasActiveDiscount ? discountReason : undefined,
    });
    
    // Store client for when receipt is closed, then show receipt
    setPendingFinalClient(finalClient);
    setShowReceiptModal(true);
  };

  // Called when user closes the receipt modal
  const handleCloseReceipt = () => {
    setShowReceiptModal(false);
    setReceiptData(null);
    
    // Now complete the session
    if (pendingFinalClient) {
      // Determine actual payment method from split payments
      const paidMethods = Object.entries(payments).filter(([_, amt]) => (amt as number) > 0);
      let resolvedMethod: PaymentMethod;
      if (paidMethods.length === 1) {
        resolvedMethod = paidMethods[0][0] as PaymentMethod;
      } else if (paidMethods.length > 1) {
        // Multiple methods — pick the one with highest amount as primary; splitPayments carries the breakdown
        resolvedMethod = paidMethods.sort((a, b) => (b[1] as number) - (a[1] as number))[0][0] as PaymentMethod;
      } else {
        resolvedMethod = PaymentMethod.CASH;
      }
      onCompleteSession(resolvedMethod, sendReview, pendingFinalClient, gstSkipped, hasActiveDiscount ? { discountPercentage: discountPercent, discountAmount, discountReason } : undefined);
      setPendingFinalClient(null);
    }
  };

  // ---------------------

  const allServicesCompleted = session.services.length === 0 || session.services.every(s => s.status === ServiceStatus.COMPLETED);
  const allCompleted = (session.services.length > 0 || sessionProducts.length > 0) && allServicesCompleted;
  const hasPendingServices = session.services.some(s => s.status === ServiceStatus.PENDING);
  const hasInProgressServices = session.services.some(s => s.status === ServiceStatus.IN_PROGRESS);
  const isFullyPaid = Math.abs(balanceRemaining) < 0.01;
  const hasActiveDiscount = useCustomAmount ? (Number(customDiscountAmount) > 0 && !customDiscountError) : discountPercent > 0;
  const discountReasonMissing = hasActiveDiscount && !discountReason.trim();

  const hasServices = session.services.length > 0;
  const hasProducts = sessionProducts.length > 0;
  const hasItems = hasServices || hasProducts;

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
                <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest">{t('activeSession.title')}</p>
                <span className="bg-indigo-500/50 text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border border-indigo-400/30">
                  {session.type ? (session.type === SessionType.WALK_IN ? t('activeSession.walkIn') : session.type === SessionType.ONLINE_BOOKING ? t('activeSession.onlineBooking') : t('activeSession.phoneBooking')) : t('activeSession.walkIn')}
                </span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{client.name}</h2>
              {client.isGuest && (
                client.name && client.name !== 'Guest' && !client.name.startsWith('Guest_') && !client.name.startsWith('Walk-in') ? (
                  <span className="px-2 py-1 bg-green-500/20 text-green-300 text-[10px] rounded-full font-bold uppercase tracking-wider border border-green-500/30">
                    Returning Customer
                  </span>
                ) : (
                  <span className="px-2 py-1 bg-orange-500/20 text-orange-300 text-[10px] rounded-full font-bold uppercase tracking-wider border border-orange-500/30">
                    {t('activeSession.guestInfoAtCheckout')}
                  </span>
                )
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-indigo-200 text-xs sm:text-sm">
              {client.phone ? <span>{client.phone}</span> : <span className="italic opacity-60">{t('activeSession.noPhone')}</span>}
              {rewardsCustomer?.customerCode && (
                <>
                  <span className="hidden sm:inline">•</span>
                  <span className="bg-amber-500/20 text-amber-300 text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider border border-amber-400/30">
                    #{rewardsCustomer.customerCode}
                  </span>
                </>
              )}
              {rewardsCustomer && rewardsCustomer.points > 0 && (
                <>
                  <span className="hidden sm:inline">•</span>
                  <span className="bg-amber-500/20 text-amber-300 text-[10px] px-2 py-0.5 rounded-full font-bold border border-amber-400/30 flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    {rewardsCustomer.points} pts
                  </span>
                </>
              )}
              <span className="hidden sm:inline">•</span>
              {client.email ? <span className="break-all">{client.email}</span> : <span className="italic opacity-60">{t('activeSession.noEmail')}</span>}
            </div>
          </div>
          <div className="w-full sm:w-auto flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-3 mt-2 sm:mt-0">
             <div className="bg-white/20 backdrop-blur-md rounded-2xl p-3 sm:p-4 text-center min-w-[100px]">
                <p className="text-indigo-100 text-[10px] sm:text-xs font-bold uppercase mb-1">{t('common:labels.duration')}</p>
                <p className="text-xl sm:text-2xl font-mono text-white font-bold">{formatDuration(totalElapsed)}</p>
             </div>
             <div className="flex gap-2">
               {isBooking && (
                   <button
                      onClick={handleMarkNoShow}
                      className="flex items-center gap-2 px-3 py-2 bg-red-500/20 hover:bg-red-500 text-red-100 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-red-500/20 whitespace-nowrap"
                   >
                      <UserX className="w-3 h-3 sm:w-4 sm:h-4" /> {t('services.noShow')}
                   </button>
               )}
               {onParkSession && (
                   <button
                      onClick={onParkSession}
                      className="flex items-center gap-2 px-3 py-2 bg-amber-500/20 hover:bg-amber-500 text-amber-100 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-amber-500/20 whitespace-nowrap"
                   >
                      <PauseCircle className="w-3 h-3 sm:w-4 sm:h-4" /> Park
                   </button>
               )}
               {onCancelSession && (
                   <button
                      onClick={() => setShowCancelConfirm(true)}
                      className="flex items-center gap-2 px-3 py-2 bg-slate-500/20 hover:bg-slate-500 text-slate-100 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-slate-500/20 whitespace-nowrap"
                   >
                      <X className="w-3 h-3 sm:w-4 sm:h-4" /> {t('common:buttons.cancel')}
                   </button>
               )}
             </div>
          </div>
        </div>
      </div>

      {/* Guest Info Section - Inline fields for guest clients */}
      {client.isGuest && (
        <div className="bg-orange-500/10 border border-orange-500/30 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-5 h-5 text-orange-400" />
            <h3 className="font-bold text-orange-300">{t('customerInfo.title')}</h3>
            <span className="text-xs text-orange-400/70">{t('customerInfo.optional')}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">{t('common:labels.name')}</label>
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder={t('customerInfo.customerName')}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white placeholder-slate-500 focus:border-orange-500 outline-none text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">{t('common:labels.phone')}</label>
              <input
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder={t('newClient.phonePlaceholder')}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white placeholder-slate-500 focus:border-orange-500 outline-none text-sm"
                maxLength={10}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Gender</label>
              <div className="flex gap-1.5">
                {[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGuestGender(guestGender === opt.value ? '' : opt.value)}
                    className={`flex-1 py-2.5 px-2 rounded-xl text-sm font-medium transition-all ${
                      guestGender === opt.value
                        ? 'bg-orange-500 text-white border border-orange-500'
                        : 'bg-slate-800 border border-slate-700 text-slate-400 hover:border-orange-500/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">{t('common:labels.email')} <span className="text-slate-600 font-normal">({t('common:labels.optional')})</span></label>
              <input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white placeholder-slate-500 focus:border-orange-500 outline-none text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* Services List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center mb-2 sm:mb-4 px-1">
          <h3 className="text-lg sm:text-xl font-bold">{t('services.title')}</h3>
          <div className="flex items-center gap-3">
            <button onClick={() => { setShowAddProduct(true); fetchProducts(); }} className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-bold transition-colors text-sm sm:text-base">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" /> Add Product
            </button>
            <button onClick={() => setShowAddService(true)} className="flex items-center gap-2 text-indigo-400 hover:text-indigo-300 font-bold transition-colors text-sm sm:text-base">
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" /> {t('services.addService')}
            </button>
          </div>
        </div>

        {hasServices && !allCompleted && (
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm ${
            hasPendingServices && !hasInProgressServices
              ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
              : hasInProgressServices
              ? 'bg-orange-500/10 border-orange-500/30 text-orange-300'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {hasPendingServices && !hasInProgressServices
                ? t('services.hintStart', 'Tap "Start Service" on each service to begin, then "End Service" when done.')
                : hasInProgressServices
                ? t('services.hintEnd', 'Tap "End Service" when finished to complete the session.')
                : ''}
            </span>
          </div>
        )}

        {session.services.map((service, idx) => (
          <div key={`${service.id}-${idx}`} className={`p-3 sm:p-4 rounded-2xl border transition-all flex flex-col gap-3 ${getServiceStatusStyles(service.status)}`}>
            {/* Top Row: Service details */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
              {/* Left side: Status + Info */}
              <div className="flex items-center gap-3 sm:gap-4">
                {service.status === ServiceStatus.COMPLETED ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-green-500/20 rounded-xl border border-green-500/30">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    <span className="text-xs font-bold text-green-500">{t('services.completed')}</span>
                  </div>
                ) : service.status === ServiceStatus.NO_SHOW ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 rounded-xl border border-red-500/30">
                    <XCircle className="w-5 h-5 text-red-500" />
                    <span className="text-xs font-bold text-red-500">{t('services.noShow')}</span>
                  </div>
                ) : service.status === ServiceStatus.IN_PROGRESS ? (
                  <button
                    className="flex items-center gap-2.5 px-5 py-3 bg-orange-500 hover:bg-orange-400 rounded-xl transition-all active:scale-95 shadow-lg shadow-orange-500/25"
                    onClick={() => toggleServiceStatus(service.id)}
                  >
                    <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span className="text-sm font-bold text-white">{t('services.endService')}</span>
                  </button>
                ) : (
                  <button
                    className="flex items-center gap-2.5 px-5 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all active:scale-95 shadow-lg shadow-indigo-500/25"
                    onClick={() => toggleServiceStatus(service.id)}
                  >
                    <Circle className="w-5 h-5 text-white" />
                    <span className="text-sm font-bold text-white">{t('services.startService')}</span>
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p className={`font-bold text-base sm:text-lg truncate ${service.status === ServiceStatus.COMPLETED || service.status === ServiceStatus.NO_SHOW ? 'text-slate-400' : ''}`}>
                      {(service.quantity || 1) > 1 && <span className="text-indigo-400 mr-1">{service.quantity}x</span>}
                      {service.name}
                  </p>
                  {service.status === ServiceStatus.NO_SHOW && <span className="text-[10px] text-red-400 uppercase font-black tracking-wider block leading-tight">{t('services.noShow')}</span>}
                  <div className="flex items-center gap-2">
                    <p className="text-slate-400 text-xs sm:text-sm font-medium">
                      {(service.quantity || 1) > 1
                        ? `${formatCurrency(service.price)} × ${service.quantity} = ${formatCurrency(service.price * (service.quantity || 1))}`
                        : `${formatCurrency(service.price)}`} • {service.estimatedDuration} {t('common:time.min')} {t('common:time.est')}
                    </p>
                  </div>
                </div>
              </div>
              
              {/* Right side: Timer + Actions */}
              <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 pl-11 sm:pl-0">
                <div className="text-left sm:text-right">
                  {service.status === ServiceStatus.IN_PROGRESS && service.startedAt && <p className="font-mono text-indigo-400 font-bold text-sm sm:text-base">{formatDuration(Date.now() - service.startedAt)}</p>}
                  {service.status === ServiceStatus.COMPLETED && service.startedAt && service.completedAt && <p className="font-mono text-green-500 font-bold text-sm sm:text-base">{formatDuration(service.completedAt - service.startedAt)}</p>}
                </div>
                <div className="flex gap-1.5 sm:gap-2">
                  {/* Quantity +/- controls */}
                  {service.status === ServiceStatus.PENDING && (
                    <div className="flex items-center gap-0.5 bg-slate-800/60 rounded-full border border-slate-700/50">
                      <button
                        onClick={() => decrementService(service.id)}
                        className="p-1.5 sm:p-2 rounded-full hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"
                        title="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                      <span className="text-xs font-bold text-white min-w-[20px] text-center">{service.quantity || 1}</span>
                      <button
                        onClick={() => addService(service)}
                        className="p-1.5 sm:p-2 rounded-full hover:bg-indigo-500/10 text-slate-400 hover:text-indigo-400 transition-colors"
                        title="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  )}
                  <button
                      onClick={() => setActiveNoteId(activeNoteId === service.id ? null : service.id)}
                      className={`p-2 rounded-full transition-colors shrink-0 ${activeNoteId === service.id || service.notes ? 'bg-indigo-500/20 text-indigo-400' : 'hover:bg-indigo-500/10 text-slate-500 hover:text-indigo-400'}`}
                      title="Add Note"
                  >
                      <StickyNote className="w-4 h-4 sm:w-5 sm:h-5" />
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
                      placeholder={t('services.notePlaceholder')}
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
                      <span className="text-indigo-400 font-bold text-xs uppercase tracking-wider block mb-1">{t('common:labels.notes')}</span>
                      {service.notes}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        ))}
        {!hasServices && !hasProducts && (
          <div className="bg-slate-800/30 border-2 border-dashed border-slate-800 rounded-3xl p-8 sm:p-12 text-center text-slate-500">
            <p className="text-sm sm:text-base">{t('services.noServicesSelected')}</p>
          </div>
        )}

        {/* Products List */}
        {hasProducts && (
          <div className="mt-4">
            <div className="flex items-center gap-2 mb-3 px-1">
              <Package className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">Products</h4>
            </div>
            {sessionProducts.map(product => (
              <div key={product.productId} className="p-3 sm:p-4 rounded-2xl border bg-emerald-900/10 border-emerald-500/30 mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-base truncate">{product.name}</p>
                  <p className="text-slate-400 text-xs">{formatCurrency(product.sellingPrice)} each{product.category ? ` • ${product.category}` : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateProductQuantity(product.productId, product.quantity - 1)}
                    className="w-8 h-8 rounded-lg bg-slate-700 hover:bg-slate-600 text-white flex items-center justify-center transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-mono font-bold text-lg">{product.quantity}</span>
                  <button
                    onClick={() => updateProductQuantity(product.productId, product.quantity + 1)}
                    className="w-8 h-8 rounded-lg bg-slate-700 hover:bg-slate-600 text-white flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="font-mono font-bold text-emerald-400 ml-2 min-w-[60px] text-right">
                    {formatCurrency(product.sellingPrice * product.quantity)}
                  </span>
                  <button
                    onClick={() => removeProduct(product.productId)}
                    className="p-2 rounded-full hover:bg-red-500/10 text-slate-500 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tip Section */}
      {hasItems && (
        <div className="bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-700">
          <div className="flex items-center gap-2 mb-4 sm:mb-6"><Heart className="w-4 h-4 sm:w-5 sm:h-5 text-pink-500" /><h3 className="text-lg sm:text-xl font-bold">{t('tip.title')}</h3></div>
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
            <button onClick={() => { setTipAmount(0); setCustomTip(''); onUpdateSession({ ...session, tipAmount: 0 }); }} className={`py-2 sm:py-3 px-1 rounded-xl border-2 transition-all flex items-center justify-center font-bold text-xs sm:text-sm ${tipAmount === 0 && customTip === '' ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-700/50 border-slate-700 text-slate-400'}`}>{t('tip.noTip')}</button>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"><Coins className="h-4 w-4 text-slate-500" /></div>
            <input type="number" min="0" placeholder={t('tip.customTip')} value={customTip} onChange={(e) => handleCustomTipChange(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-11 pr-4 focus:border-indigo-500 outline-none text-white placeholder-slate-600 text-sm sm:text-base" />
          </div>
        </div>
      )}

      {/* Discount Section */}
      {hasItems && discountEligible && (allowedPercentages.length > 0 || allowCustomAmount) && (
        <div className="bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-700">
          <div className="flex items-center gap-2 mb-4 sm:mb-6">
            <Percent className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
            <h3 className="text-lg sm:text-xl font-bold">Discount</h3>
          </div>

          {/* Mode toggle when custom amount is allowed */}
          {allowCustomAmount && (
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => {
                  setUseCustomAmount(false);
                  setCustomDiscountAmount('');
                  setCustomDiscountError('');
                }}
                className={`flex-1 py-2 rounded-xl border-2 text-sm font-bold transition-all ${
                  !useCustomAmount
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-700/50 border-slate-700 text-slate-400'
                }`}
              >
                % Percentage
              </button>
              <button
                onClick={() => {
                  setUseCustomAmount(true);
                  setDiscountPercent(0);
                  setDiscountReason('');
                }}
                className={`flex-1 py-2 rounded-xl border-2 text-sm font-bold transition-all ${
                  useCustomAmount
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-700/50 border-slate-700 text-slate-400'
                }`}
              >
                ₹ Custom
              </button>
            </div>
          )}

          {/* Percentage buttons */}
          {!useCustomAmount && (
            <div className="grid grid-cols-4 gap-2 mb-4">
              {allowedPercentages
                .filter((pct: number) => !allowCustomAmount || pct <= maxDiscountPercentage)
                .map((pct: number) => {
                const calculated = Math.round(serviceTotal * pct / 100);
                const isActive = discountPercent === pct;
                return (
                  <button
                    key={pct}
                    onClick={() => {
                      if (discountPercent === pct) {
                        setDiscountPercent(0);
                        setDiscountReason('');
                      } else {
                        setDiscountPercent(pct);
                      }
                    }}
                    className={`py-2 sm:py-3 px-1 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-0.5 sm:gap-1 ${
                      isActive
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-700/50 border-slate-700 text-slate-400'
                    }`}
                  >
                    <span className="font-black text-sm sm:text-lg">{pct}%</span>
                    <span className="text-[9px] sm:text-[10px] uppercase font-bold opacity-80">-{formatCurrency(calculated)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Custom rupee amount input */}
          {useCustomAmount && (
            <div className="mb-4">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="text-slate-500 font-bold">₹</span>
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder="Enter discount amount"
                  value={customDiscountAmount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomDiscountAmount(val);
                    const amt = Number(val);
                    if (!val || amt <= 0) {
                      setCustomDiscountError('');
                      setDiscountPercent(0);
                      return;
                    }
                    const maxAmount = Math.round(serviceTotal * maxDiscountPercentage / 100);
                    if (amt > maxAmount) {
                      setCustomDiscountError(`Discount cannot exceed ${maxDiscountPercentage}% (₹${maxAmount})`);
                      setDiscountPercent(0);
                    } else {
                      setCustomDiscountError('');
                      setDiscountPercent(Math.round(amt / serviceTotal * 10000) / 100);
                    }
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-10 pr-4 focus:border-emerald-500 outline-none text-white placeholder-slate-600 text-sm sm:text-base"
                />
              </div>
              {customDiscountError && (
                <p className="text-red-400 text-xs mt-2">{customDiscountError}</p>
              )}
            </div>
          )}

          {/* Reason + summary for percentage mode */}
          {!useCustomAmount && discountPercent > 0 && (
            <>
              <div className="relative mb-3">
                <input
                  type="text"
                  placeholder="Reason for discount (optional)"
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-4 pr-4 focus:border-emerald-500 outline-none text-white placeholder-slate-600 text-sm sm:text-base"
                />
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between">
                <span className="text-emerald-400 text-sm font-bold">Discount {discountPercent}%</span>
                <span className="text-emerald-300 font-black text-lg">-{formatCurrency(discountAmount)}</span>
              </div>
            </>
          )}

          {/* Reason + summary for custom amount mode */}
          {useCustomAmount && Number(customDiscountAmount) > 0 && !customDiscountError && (
            <>
              <div className="relative mb-3">
                <input
                  type="text"
                  placeholder="Reason for discount (optional)"
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-4 pr-4 focus:border-emerald-500 outline-none text-white placeholder-slate-600 text-sm sm:text-base"
                />
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between">
                <span className="text-emerald-400 text-sm font-bold">Discount ₹{customDiscountAmount} ({Math.round(Number(customDiscountAmount) / serviceTotal * 100)}%)</span>
                <span className="text-emerald-300 font-black text-lg">-{formatCurrency(Number(customDiscountAmount))}</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Payment Section */}
      {hasItems && (
        <div className="bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-700">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h3 className="text-lg sm:text-xl font-bold">{t('common:payment.paymentBreakdown')}</h3>
          </div>

          <div className="space-y-3 sm:space-y-4 mb-6 sm:mb-8">
            {[
              { id: PaymentMethod.CASH, icon: Banknote, label: t('common:payment.cash'), color: 'indigo' },
              { id: PaymentMethod.UPI, icon: IndianRupee, label: t('common:payment.upi'), color: 'orange' },
              { id: PaymentMethod.ONLINE, icon: Smartphone, label: t('common:payment.online'), color: 'green' },
              { id: PaymentMethod.CARD, icon: CreditCard, label: t('common:payment.card'), color: 'purple' },
              { id: PaymentMethod.CREDIT, icon: Coins, label: t('common:payment.credit'), color: 'amber' },
            ].map(method => {
              const currentValue = payments[method.id] || 0;
              const showError = isOverpaid && currentValue > 0;
              const showUnderpaid = allCompleted && !isFullyPaid && !isOverpaid;

              return (
              <div key={method.id} className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 bg-slate-900/50 p-3 sm:p-4 rounded-2xl border ${showError ? 'border-red-500/50 bg-red-500/5' : showUnderpaid ? 'border-orange-500/50 bg-orange-500/5' : 'border-slate-700/50'}`}>
                <div className="flex items-center gap-3 w-full sm:w-32">
                  <div className={`p-2 rounded-lg bg-${method.color}-500/10 text-${method.color}-400 shrink-0`}><method.icon className="w-5 h-5" /></div>
                  <span className="font-bold text-slate-300">{method.label}</span>
                </div>
                <div className="flex-1 w-full flex flex-col gap-1">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <div className={`absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none font-bold ${showError ? 'text-red-500' : showUnderpaid ? 'text-orange-500' : 'text-slate-500'}`}>₹</div>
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
                        className={`w-full bg-slate-800 border rounded-xl py-2 pl-7 pr-3 outline-none font-mono text-sm sm:text-base transition-colors ${showError ? 'border-red-500 focus:border-red-500 text-red-500' : showUnderpaid ? 'border-orange-500 focus:border-orange-500 text-orange-400' : 'border-slate-700 focus:border-indigo-500 text-white'}`}
                        placeholder="0.00"
                      />
                    </div>
                    <button
                      onClick={() => autoFillPayment(method.id)}
                      className="px-3 sm:px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-[10px] sm:text-xs font-bold transition-colors border border-slate-600 whitespace-nowrap"
                    >
                      {t('common:buttons.fill')}
                    </button>
                  </div>
                  {showError && (
                     <p className="text-[10px] text-red-400 font-bold animate-in slide-in-from-top-1 ml-1">
                        {t('common:payment.amountExceedsTotal')}
                     </p>
                  )}
                </div>
              </div>
            );
            })}
          </div>

          {/* Skip GST Toggle — only visible when GST is enabled globally */}
          {billingSettings.gstEnabled && (
            <div
              className="flex items-center justify-between p-3 bg-slate-900/50 rounded-xl cursor-pointer hover:bg-slate-900 transition-colors border border-slate-800 mb-2"
              onClick={() => setGstSkipped(!gstSkipped)}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-5 rounded-full p-0.5 transition-colors relative ${gstSkipped ? 'bg-orange-500' : 'bg-slate-600'}`}>
                  <div className={`bg-white w-4 h-4 rounded-full transition-transform absolute top-0.5 left-0.5 ${gstSkipped ? 'translate-x-5' : 'translate-x-0'}`} />
                </div>
                <span className="font-bold text-slate-300 text-xs sm:text-sm">Skip GST for this bill</span>
              </div>
              {gstSkipped && (
                <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">No Tax</span>
              )}
            </div>
          )}

          {/* Totals & Status */}
          <div className="space-y-3 pt-6 border-t border-slate-700">
            {/* Service subtotal (before tax) */}
            {billingSettings.gstEnabled && taxAmount > 0 && (
              <>
                <div className="flex justify-between items-center text-slate-500 text-xs sm:text-sm">
                  <span>Services Total</span>
                  <span className="font-mono">{formatCurrency(serviceTotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between items-center text-emerald-400 text-xs sm:text-sm">
                    <span>Discount {useCustomAmount ? `₹${customDiscountAmount}` : `(${discountPercent}%)`}</span>
                    <span className="font-mono">- {formatCurrency(discountAmount)}</span>
                  </div>
                )}
                {tipAmount > 0 && (
                  <div className="flex justify-between items-center text-slate-500 text-xs sm:text-sm">
                    <span>Tip</span>
                    <span className="font-mono">{formatCurrency(tipAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-teal-400 text-xs sm:text-sm">
                  <span>{billingSettings.taxLabel} @ {billingSettings.gstRate}%</span>
                  <span className="font-mono">+ {formatCurrency(taxAmount)}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-600">
                  <span className="pl-3">CGST @ {(billingSettings.gstRate / 2).toFixed(1)}%: {formatCurrency(Math.round(taxAmount / 2))}</span>
                  <span>SGST @ {(billingSettings.gstRate / 2).toFixed(1)}%: {formatCurrency(Math.round(taxAmount / 2))}</span>
                </div>
              </>
            )}
            {productTotal > 0 && (
              <div className="flex justify-between items-center text-emerald-400 text-xs sm:text-sm">
                <span>Products ({sessionProducts.reduce((a, p) => a + p.quantity, 0)} items)</span>
                <span className="font-mono">{formatCurrency(productTotal)}</span>
              </div>
            )}
            <div className="flex justify-between items-center text-slate-400 text-sm sm:text-base">
              <span>{t('common:payment.billAmount')}</span>
              <span className="font-mono text-lg">{formatCurrency(finalTotal)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-400 text-sm sm:text-base">
              <span>{t('common:payment.totalEntered')}</span>
              <span className={`font-mono text-lg ${isOverpaid ? 'text-red-500' : 'text-indigo-400'}`}>{formatCurrency(totalPaid)}</span>
            </div>

            <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-0 p-4 rounded-2xl border ${isFullyPaid ? 'bg-green-500/10 border-green-500/50' : balanceRemaining > 0 ? 'bg-orange-500/10 border-orange-500/50' : 'bg-red-500/10 border-red-500/50'}`}>
              <div className="flex items-center gap-2">
                {isFullyPaid ? <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" /> : <AlertCircle className={`w-5 h-5 shrink-0 ${balanceRemaining > 0 ? 'text-orange-500' : 'text-red-500'}`} />}
                <span className={`font-bold text-sm sm:text-base ${isFullyPaid ? 'text-green-500' : balanceRemaining > 0 ? 'text-orange-500' : 'text-red-500'}`}>
                  {isFullyPaid ? t('common:payment.fullPaymentCovered') : balanceRemaining > 0 ? t('common:payment.remainingBalance') : t('common:payment.overpaidAmount')}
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
                    <span className="font-bold text-slate-300 text-xs sm:text-sm">{t('complete.requestReview')}</span>
                  </div>
                  <Send className={`w-4 h-4 ${sendReview ? 'text-indigo-400' : 'text-slate-600'}`} />
                </div>

                {/* Send Receipt Toggle */}
                <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl cursor-pointer hover:bg-slate-900 transition-colors border border-slate-800" onClick={() => setSendReceipt(!sendReceipt)}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-5 rounded-full p-0.5 transition-colors relative ${sendReceipt ? 'bg-green-600' : 'bg-slate-600'}`}>
                      <div className={`bg-white w-4 h-4 rounded-full transition-transform absolute top-0.5 left-0.5 ${sendReceipt ? 'translate-x-5' : 'translate-x-0'}`} />
                    </div>
                    <span className="font-bold text-slate-300 text-xs sm:text-sm">{t('complete.sendReceipt')}</span>
                  </div>
                  <Receipt className={`w-4 h-4 ${sendReceipt ? 'text-green-400' : 'text-slate-600'}`} />
                </div>
            </div>

            {(!allCompleted || !isFullyPaid) && (
              <div className={`flex items-center gap-3 p-4 rounded-2xl border ${!allCompleted ? 'bg-red-500/10 border-red-500/40' : 'bg-orange-500/10 border-orange-500/40'}`}>
                <AlertCircle className={`w-5 h-5 shrink-0 ${!allCompleted ? 'text-red-400' : 'text-orange-400'}`} />
                <span className={`font-bold text-sm ${!allCompleted ? 'text-red-400' : 'text-orange-400'}`}>
                  {!allCompleted && !isFullyPaid
                    ? 'Complete all services and enter payment'
                    : !allCompleted
                    ? 'Complete all services before recording'
                    : 'Enter full payment amount to continue'}
                </span>
              </div>
            )}

            <button
              disabled={!allCompleted || !isFullyPaid}
              onClick={handleCompleteClick}
              className={`w-full py-4 sm:py-5 rounded-2xl font-black text-lg sm:text-xl flex items-center justify-center gap-3 shadow-lg transition-all active:scale-95 ${
                allCompleted && isFullyPaid ? 'bg-green-600 hover:bg-green-500 text-white shadow-green-600/20' : 'bg-slate-700 text-slate-500 cursor-not-allowed'
              }`}
            >
              <span className="truncate">{t('complete.completeAndRecord')}</span> <CheckCircle2 className="w-6 h-6 shrink-0" />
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
                 <h3 className="text-xl font-bold text-white">{missingContactType === 'email' ? t('missingContact.emailTitle') : t('missingContact.phoneTitle')}</h3>
                 <p className="text-slate-400 text-sm mt-2">
                    {t('missingContact.description', { type: missingContactType })}
                 </p>
              </div>

              <div className="space-y-4">
                 <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1 mb-1 block">
                      {missingContactType === 'email' ? t('missingContact.emailLabel') : t('missingContact.phoneLabel')}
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
                      {t('common:buttons.skip')}
                    </button>
                    <button
                      onClick={handleSaveContactInfo}
                      disabled={!contactUpdateValue}
                      className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Save className="w-4 h-4" /> {t('missingContact.saveAndSend')}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Add Service Modal */}
      {showAddService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-800 w-full max-w-lg rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-700 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h4 className="text-lg sm:text-xl font-bold">{t('services.availableServices')}</h4>
              <button onClick={() => { setShowAddService(false); setServiceSearch(''); }} className="text-slate-500 hover:text-white text-2xl">&times;</button>
            </div>
            {!loadingServices && availableServices.length > 0 && (
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={serviceSearch}
                  onChange={e => setServiceSearch(e.target.value)}
                  placeholder={t('services.searchPlaceholder', 'Search services...')}
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-900 border border-slate-600 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                {serviceSearch && (
                  <button onClick={() => setServiceSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            <div className="space-y-3">
              {loadingServices ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                  <span className="ml-2 text-slate-400">{t('services.loadingServices')}</span>
                </div>
              ) : availableServices.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <p>{t('services.noServicesAvailable')}</p>
                </div>
              ) : (() => {
                const filtered = availableServices.filter(s => {
                  if (!serviceSearch.trim()) return true;
                  const term = serviceSearch.toLowerCase();
                  const priceStr = s.price != null && !isNaN(s.price) ? Math.round(s.price).toString() : '';
                  return s.name.toLowerCase().includes(term) || (s.category && s.category.toLowerCase().includes(term)) || priceStr.includes(serviceSearch.trim()) || (s.code && s.code.toLowerCase().includes(term)) || (s.description && s.description.toLowerCase().includes(term));
                });
                return filtered.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">
                    <p>{t('services.noSearchResults', 'No services match your search')}</p>
                  </div>
                ) : filtered.map(s => {
                  const existingService = session.services.find(existing => existing.id === s.id);
                  const currentQty = existingService ? (existingService.quantity || 1) : 0;
                  return (
                    <button key={s.id} onClick={() => addService(s)} className={`w-full p-3 sm:p-4 border rounded-xl flex justify-between items-center transition-all group ${currentQty > 0 ? 'bg-indigo-900/20 border-indigo-500/30 hover:bg-indigo-600' : 'bg-slate-700/50 hover:bg-indigo-600 border-slate-600 hover:border-indigo-400'}`}>
                      <div className="flex items-center gap-3 text-left">
                        {currentQty > 0 ? <Check className="w-5 h-5 text-green-500 shrink-0" /> : <div className="w-5 h-5 shrink-0" />}
                        <div>
                          <span className="font-bold block text-sm sm:text-base">{s.name}</span>
                          {s.category && <span className="text-[10px] text-slate-400">{s.category}</span>}
                          {currentQty > 0 && <span className="text-[10px] uppercase tracking-wider text-indigo-400 font-bold ml-2">Added ({currentQty}x) — tap to add more</span>}
                        </div>
                      </div>
                      <span className={`font-mono font-bold text-sm sm:text-base ${currentQty > 0 ? 'text-indigo-400' : 'group-hover:text-white text-indigo-400'}`}>{formatCurrency(s.price)}</span>
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-800 w-full max-w-lg rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-700 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h4 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-emerald-400" /> Add Product
              </h4>
              <button onClick={() => { setShowAddProduct(false); setProductSearch(''); }} className="text-slate-500 hover:text-white text-2xl">&times;</button>
            </div>
            {!loadingProducts && availableProducts.length > 0 && (
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                  placeholder="Search products..."
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-900 border border-slate-600 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
                {productSearch && (
                  <button onClick={() => setProductSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            <div className="space-y-3">
              {loadingProducts ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
                  <span className="ml-2 text-slate-400">Loading products...</span>
                </div>
              ) : availableProducts.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <p>No products available</p>
                </div>
              ) : (() => {
                const filtered = availableProducts.filter((p: any) => {
                  if (!productSearch.trim()) return true;
                  const term = productSearch.toLowerCase();
                  return p.name?.toLowerCase().includes(term) || p.category?.toLowerCase().includes(term) || p.brand?.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term);
                });
                return filtered.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">
                    <p>No products match your search</p>
                  </div>
                ) : filtered.map((p: any) => {
                  // Only treat as tracked inventory if there's an actual inventory record
                  // (COALESCE in the API returns 0 even when no inventory row exists)
                  const hasInventoryRecord = p.lastRestockedAt != null;
                  const stock = hasInventoryRecord ? Number(p.currentStock) : null;
                  const isOutOfStock = stock !== null && stock <= 0;
                  const alreadyInSession = sessionProducts.find(sp => sp.productId === p.productId);
                  return (
                    <button
                      key={p.productId}
                      onClick={() => !isOutOfStock && addProduct(p)}
                      disabled={isOutOfStock}
                      className={`w-full p-3 sm:p-4 border rounded-xl flex justify-between items-center transition-all group ${
                        isOutOfStock
                          ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed opacity-60'
                          : 'bg-slate-700/50 hover:bg-emerald-600 border-slate-600 hover:border-emerald-400'
                      }`}
                    >
                      <div className="flex items-center gap-3 text-left">
                        <Package className="w-5 h-5 shrink-0 text-emerald-400" />
                        <div>
                          <span className="font-bold block text-sm sm:text-base">{p.name}</span>
                          <span className="text-[10px] text-slate-400">
                            {p.category || ''}
                            {stock !== null && (
                              <span className={`ml-2 ${isOutOfStock ? 'text-red-400 font-bold' : stock <= 5 ? 'text-orange-400' : 'text-slate-400'}`}>
                                {isOutOfStock ? 'Out of stock' : `${stock} in stock`}
                              </span>
                            )}
                          </span>
                          {alreadyInSession && (
                            <span className="text-[10px] uppercase tracking-wider text-emerald-500 font-bold ml-2">
                              ×{alreadyInSession.quantity} in cart
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`font-mono font-bold text-sm sm:text-base ${isOutOfStock ? 'text-slate-600' : 'group-hover:text-white text-emerald-400'}`}>
                        {formatCurrency(Number(p.sellingPrice))}
                      </span>
                    </button>
                  );
                });
              })()}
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
                {t('common:buttons.cancel')}
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl hover:bg-red-500 transition-colors font-medium"
              >
                {t('common:buttons.confirm')}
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
                <h3 className="text-lg font-bold text-white">{t('cancelSession.title')}</h3>
                <p className="text-slate-400 text-sm">{t('cancelSession.subtitle')}</p>
              </div>
            </div>
            <p className="text-slate-300 mb-6">
              {t('cancelSession.message')}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-colors font-medium"
              >
                {t('cancelSession.keepSession')}
              </button>
              <button
                onClick={() => {
                  setShowCancelConfirm(false);
                  onCancelSession?.();
                }}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl hover:bg-red-500 transition-colors font-bold flex items-center justify-center gap-2"
              >
                <XCircle className="w-4 h-4" /> {t('cancelSession.cancelButton')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bill Posting Confirmation Modal */}
      {/* Credit Validation Prompt */}
      {showCreditPrompt && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm p-5 space-y-4">
            <h3 className="text-lg font-bold text-white">Credit Payment</h3>
            <p className="text-sm text-slate-400">Customer details are required for credit transactions.</p>

            {creditLimitExceeded && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-400">
                <p className="font-bold">Credit limit exceeded</p>
                <p>Outstanding: {formatCurrency(creditOutstanding)} + This: {formatCurrency(payments[PaymentMethod.CREDIT] || 0)}</p>
                <p className="mt-1 text-xs">Cannot proceed with credit payment.</p>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Customer Name *</label>
              <input type="text" value={creditClientName} onChange={e => setCreditClientName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white text-sm focus:border-indigo-500 outline-none"
                placeholder="Enter customer name" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Phone Number * (10 digits)</label>
              <input type="tel" value={creditClientPhone} onChange={e => setCreditClientPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className={`w-full bg-slate-800 border rounded-xl py-2.5 px-3 text-white text-sm focus:border-indigo-500 outline-none ${creditClientPhone && !/^\d{10}$/.test(creditClientPhone) ? 'border-red-500' : 'border-slate-700'}`}
                placeholder="9876543210" />
              {creditClientPhone && !/^\d{10}$/.test(creditClientPhone) && (
                <p className="text-red-400 text-xs mt-1">Enter a valid 10-digit phone number</p>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={() => { setShowCreditPrompt(false); setCreditLimitExceeded(false); }}
                className="flex-1 py-2.5 bg-slate-800 text-slate-400 rounded-xl text-sm font-bold">Cancel</button>
              {!creditLimitExceeded && (
                <button onClick={handleCreditPromptConfirm}
                  disabled={!creditClientName.trim() || !/^\d{10}$/.test(creditClientPhone)}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl text-sm font-bold">
                  Proceed
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showBillPostConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[80] p-4">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center">
                <Receipt className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{t('billConfirm.title', 'Confirm Bill')}</h3>
                <p className="text-slate-400 text-sm">{t('billConfirm.subtitle', 'Review before posting')}</p>
              </div>
            </div>

            {/* Bill Summary */}
            <div className="bg-slate-800/50 rounded-xl p-4 mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-slate-400 text-sm">{t('common:labels.client', 'Client')}</span>
                <span className="text-white font-bold">{client.name}</span>
              </div>
              {session.services.length > 0 && (
                <div className="flex justify-between items-center mb-2">
                  <span className="text-slate-400 text-sm">{t('common:labels.services', 'Services')}</span>
                  <span className="text-white">{session.services.length}</span>
                </div>
              )}
              {sessionProducts.length > 0 && (
                <div className="flex justify-between items-center mb-2">
                  <span className="text-slate-400 text-sm">Products</span>
                  <span className="text-white">{sessionProducts.reduce((a, p) => a + p.quantity, 0)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-slate-700">
                <span className="text-slate-400 text-sm font-bold">{t('common:labels.total', 'Total')}</span>
                <span className="text-xl text-indigo-400 font-black">{formatCurrency(finalTotal)}</span>
              </div>
            </div>

            {/* Warning Message */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-6">
              <div className="flex gap-2 items-start">
                <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-amber-200 text-sm">
                  {t('billConfirm.lockWarning', 'Once posted, this bill will be locked and cannot be edited. Only discounts can be applied by managers.')}
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowBillPostConfirm(false)}
                className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-colors font-medium"
              >
                {t('common:buttons.cancel', 'Cancel')}
              </button>
              <button
                onClick={handleConfirmBillPost}
                className="flex-1 px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-500 transition-colors font-bold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> {t('billConfirm.postBill', 'Post Bill')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {showReceiptModal && receiptData && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[90] p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden relative max-h-[90vh] flex flex-col">
            {/* Receipt Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-center flex-shrink-0">
              <h2 className="text-lg font-black text-white">Payment Receipt</h2>
              {receiptBusinessName && (
                <p className="text-indigo-100 text-xs font-semibold">{receiptBusinessName}</p>
              )}
              {receiptStoreName && (
                <p className="text-indigo-200 text-[11px]">{receiptStoreName}</p>
              )}
              {storeAddress && (
                <p className="text-indigo-200/70 text-[10px]">{storeAddress}</p>
              )}
            </div>

            {/* Receipt Body */}
            <div className="p-4 bg-white overflow-y-auto flex-1">
              <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-500">Date</span>
                  <span className="text-slate-800 font-medium">{receiptData.date}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Client</span>
                  <span className="text-slate-800 font-bold">{receiptData.clientName}</span>
                </div>
              </div>

              {/* Services */}
              <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Services</h4>
                {receiptData.services.map((service, idx) => (
                  <div key={idx} className="mb-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-700">{idx + 1}. {service.name}</span>
                      <span className="text-slate-800 font-medium">₹{service.price}</span>
                    </div>
                    {(service.startedAt || service.completedAt) && (
                      <p className="text-[10px] text-slate-400 pl-4">
                        {service.startedAt && new Date(service.startedAt).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}
                        {service.startedAt && service.completedAt && ' — '}
                        {service.completedAt && new Date(service.completedAt).toLocaleTimeString('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </div>
                ))}
                {receiptData.tip > 0 && (
                  <div className="flex justify-between text-xs mt-2 pt-1.5 border-t border-slate-200">
                    <span className="text-slate-500">Tip</span>
                    <span className="text-slate-800 font-medium">₹{receiptData.tip}</span>
                  </div>
                )}
              </div>

              {/* Products */}
              {receiptData.products && receiptData.products.length > 0 && (
                <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Products</h4>
                  {receiptData.products.map((product, idx) => (
                    <div key={idx} className="flex justify-between text-xs mb-1">
                      <span className="text-slate-700">{product.name} × {product.quantity}</span>
                      <span className="text-slate-800 font-medium">₹{product.sellingPrice * product.quantity}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Discount */}
              {receiptData.discountPercentage && receiptData.discountPercentage > 0 && (
                <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                  <div className="flex justify-between text-xs text-emerald-600 font-medium">
                    <span>Discount ({receiptData.discountPercentage}%)</span>
                    <span>-₹{receiptData.discountAmount || 0}</span>
                  </div>
                  {receiptData.discountReason && (
                    <p className="text-[10px] text-slate-400 mt-0.5">Reason: {receiptData.discountReason}</p>
                  )}
                </div>
              )}

              {/* Tax Breakdown (GST) */}
              {receiptData.gstEnabled && receiptData.taxAmount > 0 && (
                <div className="border-b border-dashed border-slate-300 pb-2 mb-3">
                  {(() => {
                    const serviceSubtotal = receiptData.services.reduce((sum: number, s: any) => sum + Number(s.price || 0), 0);
                    const discountAmt = receiptData.discountAmount || 0;
                    const taxableSubtotal = serviceSubtotal - discountAmt;
                    const halfRate = (receiptData.gstRate / 2).toFixed(1);
                    const halfTax = Math.round(receiptData.taxAmount / 2);
                    return (
                      <>
                        <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                          <span>{discountAmt > 0 ? 'Taxable Subtotal' : 'Services Subtotal'}</span>
                          <span>₹{discountAmt > 0 ? taxableSubtotal : serviceSubtotal}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                          <span>CGST @ {halfRate}%</span>
                          <span>₹{halfTax}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span>SGST @ {halfRate}%</span>
                          <span>₹{halfTax}</span>
                        </div>
                        {receiptData.gstin && (
                          <div className="text-[10px] text-slate-400 mt-1">GSTIN: {receiptData.gstin}</div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Total */}
              <div className="bg-slate-100 rounded-lg p-3 mb-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-bold text-sm">TOTAL PAID</span>
                  <span className="text-xl font-black text-indigo-600">₹{receiptData.total.toFixed(0)}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Payment: {receiptData.paymentMethod}
                </div>
              </div>

              {/* Points Earned */}
              {receiptData.pointsEarned && receiptData.pointsEarned > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 mb-3">
                  <div className="flex items-center justify-center gap-1.5 mb-0.5">
                    <Star className="w-4 h-4 text-amber-500" />
                    <span className="text-amber-700 font-bold text-xs">Rewards Earned!</span>
                  </div>
                  <div className="text-center">
                    <span className="text-lg font-black text-amber-600">+{receiptData.pointsEarned}</span>
                    <span className="text-amber-600 text-[11px] ml-1">points</span>
                  </div>
                  {receiptData.totalPointsBalance !== undefined && receiptData.previousPoints !== undefined && receiptData.previousPoints > 0 ? (
                    <p className="text-center text-[10px] text-amber-500">
                      Past {receiptData.previousPoints} + {receiptData.pointsEarned} = <span className="font-bold">Total {receiptData.totalPointsBalance} pts</span>
                    </p>
                  ) : receiptData.totalPointsBalance !== undefined ? (
                    <p className="text-center text-[10px] text-amber-500">
                      Balance: <span className="font-bold">{receiptData.totalPointsBalance} pts</span>
                    </p>
                  ) : null}
                </div>
              )}

              {/* Customer Code */}
              {receiptData.customerCode && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 mb-2 text-center">
                  <p className="text-indigo-400 text-[10px] font-medium uppercase tracking-wide">Your Customer Code</p>
                  <p className="text-2xl font-black text-indigo-600 tracking-[0.2em] font-mono">{receiptData.customerCode}</p>
                </div>
              )}
            </div>

            {/* Close Button */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex-shrink-0">
              <button
                onClick={handleCloseReceipt}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
