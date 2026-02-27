
import React, { useState, useEffect } from 'react';
import { Store, Client, SessionType, ActiveSession, SessionService, ServiceStatus, ClientCategory, ClientGender, Employee } from '../types';
import { AVAILABLE_SERVICES } from '../constants';
import { MapPin, Phone, Clock, Navigation, CheckCircle, Search, Calendar, ChevronRight, User, Scissors, ArrowLeft, Star, Users, UserCheck, Loader2, AlertCircle } from 'lucide-react';
import { useToast } from '../src/contexts/ToastContext';

interface ClientPortalProps {
  stores: Store[];
  allStaff: Employee[];
  onCheckIn: (session: ActiveSession) => void;
  onExit: () => void;
  currentUser?: Employee;
}

interface StaffAvailability {
  staffId: string;
  name: string;
  avatar?: string;
  isBusy: boolean;
  appointmentCount: number;
}

interface DisplayStore extends Store {
    _dist?: number;
}

export const ClientPortal: React.FC<ClientPortalProps> = ({ stores, allStaff, onCheckIn, onExit, currentUser }) => {
  const toast = useToast();
  const [step, setStep] = useState<'stores' | 'details' | 'success'>('stores');
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null);
  const [sortedStores, setSortedStores] = useState<DisplayStore[]>(stores);

  // Auto-select if only one store (coming from landing page with pre-selected store)
  useEffect(() => {
    if (stores.length === 1 && !selectedStore) {
      setSelectedStore(stores[0]);
      setStep('details');
      // Fetch staff availability and services for the store
      const storeId = stores[0].storeId || stores[0].id;
      fetchStaffAvailability(storeId);
      fetchStoreServices(storeId);
    }
  }, [stores]);

  // Booking Form State
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedBarberId, setSelectedBarberId] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>('');
  
  // Generate available time slots for today (only future times)
  const generateTimeSlots = () => {
    const slots: string[] = [];
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Store hours: 8 AM to 10 PM (extended hours)
    for (let hour = 8; hour <= 22; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        // Skip past times
        if (hour < currentHour || (hour === currentHour && minute <= currentMinute)) {
          continue;
        }
        const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
        slots.push(timeStr);
      }
    }
    
    // If no slots available (after closing), show next day starting slots for demo
    if (slots.length === 0) {
      for (let hour = 8; hour <= 12; hour++) {
        for (let minute = 0; minute < 60; minute += 30) {
          const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
          slots.push(timeStr);
        }
      }
    }
    
    return slots;
  };
  
  const availableTimeSlots = generateTimeSlots();
  
  // Customer lookup state
  const [isReturningCustomer, setIsReturningCustomer] = useState(false);
  const [customerLookupLoading, setCustomerLookupLoading] = useState(false);
  const [preferredProId, setPreferredProId] = useState<string | null>(null);
  
  // Staff availability state
  const [staffAvailability, setStaffAvailability] = useState<StaffAvailability[]>([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  // Services state
  const [storeServices, setStoreServices] = useState<any[]>([]);
  const [serviceSearchQuery, setServiceSearchQuery] = useState('');
  const [loadingServices, setLoadingServices] = useState(false);

  // Check if manager is logged in
  const isManager = currentUser?.role === 'Manager' || currentUser?.roles?.includes('Manager');

  // Filter staff for the selected store (fallback to allStaff if no availability data)
  const availableStaff = staffAvailability.length > 0 
    ? staffAvailability 
    : (selectedStore 
        ? allStaff.filter(s => s.storeId === selectedStore.id && (s.role === 'Barber' || s.roles?.includes('Barber')))
        : []);

  // Geolocation & Sorting
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userLoc = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setUserLocation(userLoc);
          
          // Simple mock distance calc (randomized for demo as we don't have real store coords)
          // In a real app, this would use Haversine formula with store.lat/lng
          const withDist: DisplayStore[] = stores.map((s, index) => ({
             ...s, 
             _dist: Math.random() * 10 + (index * 2) 
          }));
          
          withDist.sort((a, b) => (a._dist || 0) - (b._dist || 0));
          
          setSortedStores(withDist);
        },
        (err) => {
          console.error("Loc error", err);
          setSortedStores(stores);
        }
      );
    }
  }, [stores]);

  // Fetch staff availability when store is selected
  const fetchStaffAvailability = async (storeId: string) => {
    setLoadingAvailability(true);
    try {
      const today = new Date().toISOString().split('T')[0];

      // Try to get staff availability first
      const res = await fetch(`/api/staff/availability?storeId=${storeId}&date=${today}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          setStaffAvailability(data);
          return;
        }
      }

      // Fallback: fetch all staff for this store directly
      const staffRes = await fetch(`/api/stores/${storeId}/staff`);
      if (staffRes.ok) {
        const staffData = await staffRes.json();
        const staffList = staffData.data || staffData || [];
        // Transform to match StaffAvailability interface
        const transformedStaff = staffList.map((s: any) => ({
          staffId: s.staffId || s.id,
          name: s.name || s.displayName || `${s.firstName || ''} ${s.lastName || ''}`.trim(),
          avatar: s.avatar || s.profileImage,
          isBusy: false
        }));
        setStaffAvailability(transformedStaff);
      } else {
        throw new Error('Failed to load staff');
      }
    } catch (error) {
      console.error('Failed to fetch staff availability:', error);
      setStaffAvailability([]);
      toast.error('Unable to load stylists', 'You can still book with any available professional.');
    } finally {
      setLoadingAvailability(false);
    }
  };

  // Fetch services for the selected store
  const fetchStoreServices = async (storeId: string) => {
    setLoadingServices(true);
    try {
      // Try store-specific services first
      const res = await fetch(`/api/stores/${storeId}/services`);
      if (res.ok) {
        const data = await res.json();
        const servicesList = data.data || data || [];
        // Filter to only show services enabled for this store
        const enabledServices = servicesList.filter((s: any) => s.isEnabled === true);
        if (enabledServices.length > 0) {
          setStoreServices(enabledServices.map((s: any) => ({
            id: s.serviceId || s.service_id || s.id,
            name: s.serviceName || s.service_name || s.name,
            price: s.customPrice || s.price || s.base_price || 0,
            estimatedDuration: s.duration || s.duration_minutes || 30
          })));
          return;
        }
      }

      // Fallback to general services API
      const params = new URLSearchParams({ storeId });
      if (currentUser?.businessId) params.append('businessId', currentUser.businessId);
      const fallbackRes = await fetch(`/api/services?${params.toString()}`);
      if (fallbackRes.ok) {
        const data = await fallbackRes.json();
        const servicesList = data.data || data || [];
        setStoreServices(servicesList.map((s: any) => ({
          id: s.serviceId || s.service_id || s.id,
          name: s.serviceName || s.service_name || s.name,
          price: s.price || s.base_price || 0,
          estimatedDuration: s.duration || s.duration_minutes || 30
        })));
        return;
      }

      // Final fallback to AVAILABLE_SERVICES constant
      setStoreServices(AVAILABLE_SERVICES);
      toast.info('Using default services', 'Custom services could not be loaded.');
    } catch (error) {
      console.error('Failed to fetch store services:', error);
      setStoreServices(AVAILABLE_SERVICES);
      toast.warning('Services not loaded', 'Showing default services list.');
    } finally {
      setLoadingServices(false);
    }
  };

  // Filter services based on search query
  const filteredServices = serviceSearchQuery.trim()
    ? storeServices.filter(s =>
        s.name.toLowerCase().includes(serviceSearchQuery.toLowerCase()) ||
        s.price?.toString().includes(serviceSearchQuery.trim())
      )
    : storeServices; // Show all services

  // Customer lookup by phone
  const handlePhoneLookup = async (phone: string) => {
    if (phone.length < 10) return;

    setCustomerLookupLoading(true);
    try {
      const res = await fetch(`/api/customers/lookup?phone=${encodeURIComponent(phone)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.found) {
          setIsReturningCustomer(true);
          setClientName(data.customer.name);
          if (data.customer.preferredStaffId) {
            setPreferredProId(data.customer.preferredStaffId);
            setSelectedBarberId(data.customer.preferredStaffId);
          }
        } else {
          setIsReturningCustomer(false);
          setPreferredProId(null);
        }
      } else {
        // Non-OK response but not a network error - customer not found or API issue
        setIsReturningCustomer(false);
        setPreferredProId(null);
      }
    } catch (error) {
      console.error('Failed to lookup customer:', error);
      // Silent fail for customer lookup - not critical for booking flow
      setIsReturningCustomer(false);
      setPreferredProId(null);
    } finally {
      setCustomerLookupLoading(false);
    }
  };

  const handleStoreSelect = (store: Store) => {
    setSelectedStore(store);
    setSelectedBarberId(null); // Reset barber selection
    setServiceSearchQuery(''); // Reset service search
    setStep('details');
    // Fetch staff availability and services for the store
    const storeId = store.storeId || store.id;
    fetchStaffAvailability(storeId);
    fetchStoreServices(storeId);
  };

  const toggleService = (serviceId: string) => {
    setSelectedServices(prev => 
        prev.includes(serviceId) ? prev.filter(id => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStore || !clientName || !clientPhone || !selectedTime) return;

    // Get selected services details (use storeServices if available, fallback to AVAILABLE_SERVICES)
    const servicesSource = storeServices.length > 0 ? storeServices : AVAILABLE_SERVICES;
    const selectedServiceDetails = servicesSource.filter(s => selectedServices.includes(s.id));
    const totalDuration = selectedServiceDetails.reduce((acc, s) => acc + (s.estimatedDuration || 15), 0);
    const estimatedAmount = selectedServiceDetails.reduce((acc, s) => acc + s.price, 0);
    
    // Use selected time for appointment
    const now = new Date();
    const appointmentDate = now.toISOString().split('T')[0];
    const appointmentStartTime = `${selectedTime}:00`;

    try {
      // Save to database - auto-confirm if manager is creating the appointment
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: clientName,
          customerPhone: clientPhone,
          customerEmail: '',
          customerGender: 'male',
          storeId: selectedStore.storeId || selectedStore.id,
          preferredStaffId: selectedBarberId || null,
          assignedStaffId: selectedBarberId || null,
          bookingSource: isManager ? 'walk_in' : 'online_website',
          appointmentDate,
          appointmentStartTime,
          totalDurationMinutes: totalDuration || 30,
          estimatedAmount,
          services: selectedServiceDetails.map(s => ({ name: s.name, price: s.price, duration: s.estimatedDuration || 15 })),
          staffPreference: selectedBarberId ? 'preferred' : 'any',
          autoConfirm: isManager,
          confirmedBy: isManager ? currentUser?.id : null,
          businessId: currentUser?.businessId || selectedStore.businessId
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create appointment');
      }

      const result = await response.json();
      console.log('Appointment created:', result.appointmentNumber, 'Status:', result.status);
    } catch (error) {
      console.error('Error saving appointment:', error);
      toast.error('Unable to complete booking', 'Please try again or contact the store directly.');
      return; // Don't proceed to success screen if booking failed
    }

    // Create Client for local state
    const newClient: Client = {
        id: `c_online_${Date.now()}`,
        name: clientName,
        phone: clientPhone,
        email: '',
        category: ClientCategory.ADULT,
        gender: ClientGender.MALE
    };

    // Create Services
    const sessionServices: SessionService[] = selectedServiceDetails.map(s => ({
        ...s,
        status: ServiceStatus.PENDING
    }));
    
    // Find preferred employee details
    const preferredEmployee = selectedBarberId ? allStaff.find(s => s.id === selectedBarberId) : undefined;

    // Create Session for local state
    const newSession: ActiveSession = {
        id: `sess_online_${Date.now()}`,
        clientId: newClient.id,
        client: newClient,
        services: sessionServices,
        startTime: Date.now(),
        totalAmount: estimatedAmount,
        type: SessionType.ONLINE_BOOKING,
        storeId: selectedStore.id,
        employeeId: preferredEmployee?.id, 
        employeeName: preferredEmployee?.name
    };

    onCheckIn(newSession);
    setStep('success');
  };

  if (step === 'success') {
      const assignedBarber = selectedBarberId ? allStaff.find(s => s.id === selectedBarberId) : null;

      return (
          <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl max-w-md w-full text-center space-y-6 animate-in zoom-in-95 duration-500">
                  <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto">
                      <CheckCircle className="w-10 h-10 text-green-500" />
                  </div>
                  <div>
                      <h2 className="text-2xl font-black text-white mb-2">Check-in Confirmed!</h2>
                      <p className="text-slate-400">
                          You are in the queue for <span className="text-indigo-400 font-bold">{selectedStore?.name}</span>.
                      </p>
                      {assignedBarber && (
                          <div className="mt-2 inline-flex items-center gap-2 bg-indigo-500/10 px-3 py-1 rounded-full border border-indigo-500/20">
                              <User className="w-3 h-3 text-indigo-400" />
                              <span className="text-xs text-indigo-300">Appointment with <span className="font-bold">{assignedBarber.name}</span></span>
                          </div>
                      )}
                  </div>
                  <div className="bg-slate-800 p-4 rounded-xl">
                      <p className="text-sm text-slate-500 uppercase font-bold tracking-wider mb-1">Estimated Wait</p>
                      <p className="text-xl font-mono font-bold text-white">~15 Mins</p>
                  </div>
                  <button onClick={onExit} className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-xl transition-colors">
                      Return to Home
                  </button>
              </div>
          </div>
      );
  }

  if (step === 'details') {
      return (
          <div className="min-h-screen bg-slate-950 p-4">
              <div className="max-w-md mx-auto space-y-6 animate-in slide-in-from-right-8 duration-300">
                  <button onClick={onExit} className="flex items-center gap-2 text-slate-400 hover:text-white font-bold transition-colors">
                      <ArrowLeft className="w-5 h-5" /> Back to Home
                  </button>

                  <div className="bg-indigo-600 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
                      <div className="relative z-10">
                          <h2 className="text-2xl font-black text-white mb-2">{selectedStore?.name}</h2>
                          <p className="text-indigo-200 flex items-center gap-2"><MapPin className="w-4 h-4" /> {selectedStore?.address}</p>
                          <p className="text-indigo-200 flex items-center gap-2 mt-1"><Phone className="w-4 h-4" /> {selectedStore?.phone}</p>
                      </div>
                      <div className="absolute -right-6 -bottom-6 text-indigo-500/30">
                          <Scissors className="w-32 h-32" />
                      </div>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-6">
                      {/* 1. Client Details - Phone first for returning customer lookup */}
                      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                              <h3 className="font-bold text-white flex items-center gap-2">
                                  <User className="w-5 h-5 text-indigo-500" /> Your Details
                              </h3>
                              {isReturningCustomer && (
                                  <span className="flex items-center gap-1 text-xs font-bold bg-green-500/20 text-green-400 px-2 py-1 rounded-full border border-green-500/30">
                                      <UserCheck className="w-3 h-3" /> Welcome Back!
                                  </span>
                              )}
                          </div>
                          
                          {/* Phone Number First */}
                          <div className="relative">
                              <input
                                  type="tel"
                                  required
                                  placeholder="Phone Number"
                                  value={clientPhone}
                                  maxLength={10}
                                  onChange={e => {
                                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                                      setClientPhone(digitsOnly);
                                      // Reset returning customer state when phone changes
                                      if (isReturningCustomer) {
                                          setIsReturningCustomer(false);
                                          setClientName('');
                                          setPreferredProId(null);
                                      }
                                  }}
                                  onBlur={() => handlePhoneLookup(clientPhone)}
                                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white outline-none focus:border-indigo-500"
                              />
                              {customerLookupLoading && (
                                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                      <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                                  </div>
                              )}
                          </div>
                          
                          {/* Name Second */}
                          <input 
                              type="text" 
                              required 
                              placeholder="Your Name" 
                              value={clientName} 
                              onChange={e => setClientName(e.target.value)} 
                              className={`w-full bg-slate-800 border rounded-xl p-3 text-white outline-none focus:border-indigo-500 ${isReturningCustomer ? 'border-green-500/50' : 'border-slate-700'}`}
                          />
                      </div>
                      
                      {/* 2. Barber Selection with Availability */}
                      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                              <h3 className="font-bold text-white flex items-center gap-2">
                                  <Star className="w-5 h-5 text-indigo-500" /> Select Preferred Pro
                              </h3>
                              {loadingAvailability && (
                                  <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                              )}
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                              <button
                                  type="button"
                                  onClick={() => setSelectedBarberId(null)}
                                  className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${selectedBarberId === null ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                              >
                                  <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center">
                                      <Users className="w-5 h-5" />
                                  </div>
                                  <span className="text-xs font-bold">Any Professional</span>
                              </button>
                              
                              {availableStaff.map((staff: any) => {
                                  const staffId = staff.staffId || staff.id;
                                  const staffName = staff.name;
                                  const staffAvatar = staff.avatar;
                                  const isPreferred = preferredProId === staffId;
                                  const isBusy = staff.isBusy;
                                  const appointmentCount = staff.appointmentCount || 0;
                                  
                                  return (
                                      <button
                                          key={staffId}
                                          type="button"
                                          onClick={() => setSelectedBarberId(staffId)}
                                          disabled={isBusy}
                                          className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all relative ${
                                              isBusy 
                                                  ? 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed opacity-60'
                                                  : selectedBarberId === staffId 
                                                      ? 'bg-indigo-600 border-indigo-500 text-white' 
                                                      : isPreferred
                                                          ? 'bg-green-600/20 border-green-500/50 text-green-300 hover:bg-green-600/30'
                                                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                                          }`}
                                      >
                                          {isPreferred && (
                                              <span className="absolute -top-2 -right-2 bg-green-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                                                  YOUR PRO
                                              </span>
                                          )}
                                          <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center overflow-hidden relative">
                                              {staffAvatar ? <img src={staffAvatar} className="w-full h-full object-cover" /> : <User className="w-5 h-5" />}
                                              {isBusy && (
                                                  <div className="absolute inset-0 bg-red-500/50 flex items-center justify-center">
                                                      <span className="text-[8px] font-bold text-white">BUSY</span>
                                                  </div>
                                              )}
                                          </div>
                                          <span className="text-xs font-bold truncate w-full">{staffName}</span>
                                          {appointmentCount > 0 && !isBusy && (
                                              <span className="text-[10px] text-slate-500">{appointmentCount} booking{appointmentCount > 1 ? 's' : ''}</span>
                                          )}
                                      </button>
                                  );
                              })}
                          </div>
                      </div>

                      {/* 3. Select Time */}
                      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
                          <h3 className="font-bold text-white flex items-center gap-2">
                              <Clock className="w-5 h-5 text-indigo-500" /> Select Time
                          </h3>
                          {availableTimeSlots.length > 0 ? (
                              <div className="grid grid-cols-4 gap-2">
                                  {availableTimeSlots.map(time => {
                                      const [h, m] = time.split(':').map(Number);
                                      const displayTime = `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
                                      return (
                                          <button
                                              key={time}
                                              type="button"
                                              onClick={() => setSelectedTime(time)}
                                              className={`p-2 rounded-xl border text-center transition-all ${
                                                  selectedTime === time 
                                                  ? 'bg-indigo-600 border-indigo-500 text-white' 
                                                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                                              }`}
                                          >
                                              <span className="text-xs font-bold">{displayTime}</span>
                                          </button>
                                      );
                                  })}
                              </div>
                          ) : (
                              <p className="text-slate-500 text-sm text-center py-4">No available slots for today. Please try tomorrow.</p>
                          )}
                      </div>

                      {/* 4. Services Selection */}
                      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                              <h3 className="font-bold text-white flex items-center gap-2">
                                  <Scissors className="w-5 h-5 text-indigo-500" /> Select Services (Optional)
                              </h3>
                              {loadingServices && (
                                  <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                              )}
                          </div>

                          {/* Service Search Input */}
                          <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                              <input
                                  type="text"
                                  placeholder="Search services..."
                                  value={serviceSearchQuery}
                                  onChange={e => setServiceSearchQuery(e.target.value)}
                                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm outline-none focus:border-indigo-500 placeholder-slate-500"
                              />
                              {serviceSearchQuery && (
                                  <button
                                      type="button"
                                      onClick={() => setServiceSearchQuery('')}
                                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                  >
                                      ✕
                                  </button>
                              )}
                          </div>

                          {/* Selected Services Count */}
                          {selectedServices.length > 0 && (
                              <div className="text-xs text-indigo-400">
                                  {selectedServices.length} service{selectedServices.length > 1 ? 's' : ''} selected
                              </div>
                          )}

                          {/* Services List */}
                          <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto">
                              {filteredServices.length > 0 ? (
                                  filteredServices.map(s => (
                                      <button
                                          key={s.id}
                                          type="button"
                                          onClick={() => toggleService(s.id)}
                                          className={`flex justify-between items-center p-3 rounded-xl border transition-all ${
                                              selectedServices.includes(s.id)
                                              ? 'bg-indigo-600/20 border-indigo-500 text-white'
                                              : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                                          }`}
                                      >
                                          <span className="font-bold text-sm">{s.name}</span>
                                          <span className="font-mono text-xs">₹{s.price}</span>
                                      </button>
                                  ))
                              ) : (
                                  <p className="text-slate-500 text-sm text-center py-4">
                                      {serviceSearchQuery ? 'No services found' : 'No services available'}
                                  </p>
                              )}
                          </div>

                          {/* Show total services count */}
                          {storeServices.length > 0 && (
                              <p className="text-xs text-slate-500 text-center">
                                  {storeServices.length} services available
                              </p>
                          )}
                      </div>

                      <button 
                          type="submit" 
                          disabled={!selectedTime || availableTimeSlots.length === 0}
                          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-black py-4 rounded-2xl shadow-lg shadow-indigo-600/20 transition-all active:scale-95"
                      >
                          Book and Confirm
                      </button>
                  </form>
              </div>
          </div>
      );
  }

  // STORE LIST VIEW
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      {/* Map Header Simulation */}
      <div className="h-64 bg-slate-900 relative border-b border-slate-800 overflow-hidden">
         {/* Static Map visual */}
         <div className="absolute inset-0 opacity-30 bg-[url('https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/World_map_blank_without_borders.svg/2000px-World_map_blank_without_borders.svg.png')] bg-cover bg-center"></div>
         <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-950"></div>
         
         <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-20">
             <button onClick={onExit} className="bg-slate-900/80 backdrop-blur text-white px-3 py-2 rounded-xl text-sm font-bold flex items-center gap-2 border border-slate-700">
                 <ArrowLeft className="w-4 h-4" /> Exit
             </button>
             <div className="bg-indigo-600 text-white px-3 py-2 rounded-xl text-sm font-bold shadow-lg flex items-center gap-2">
                <Navigation className="w-4 h-4" /> Near You
             </div>
         </div>

         <div className="absolute bottom-6 left-6 z-20">
             <h1 className="text-3xl font-black text-white mb-1">Find a Salon</h1>
             <p className="text-slate-400 text-sm">Discover the nearest barber shop.</p>
         </div>
      </div>

      <div className="flex-1 p-4 -mt-6 relative z-10 max-w-lg mx-auto w-full">
         <div className="space-y-4">
             {sortedStores.map((store, idx) => (
                 <div key={store.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl hover:border-indigo-500/50 transition-all group">
                     <div className="flex justify-between items-start mb-3">
                         <div>
                            <h3 className="text-lg font-bold text-white group-hover:text-indigo-400 transition-colors">{store.name}</h3>
                            <p className="text-slate-400 text-xs mt-1 flex items-center gap-1.5">
                                <MapPin className="w-3 h-3 text-slate-500" /> {store.address}
                            </p>
                         </div>
                         <div className="bg-slate-800 px-2 py-1 rounded-lg border border-slate-700 text-center min-w-[60px]">
                            <p className="text-[10px] uppercase font-bold text-slate-500">Dist</p>
                            <p className="text-sm font-mono font-bold text-white">{store._dist ? store._dist.toFixed(1) : (Math.random()*5 + 1).toFixed(1)}km</p>
                         </div>
                     </div>
                     
                     <div className="flex gap-3 mt-4">
                         <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`} target="_blank" rel="noreferrer" className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 border border-slate-700 transition-colors">
                             <Navigation className="w-4 h-4" /> Map
                         </a>
                         <button onClick={() => handleStoreSelect(store)} className="flex-[2] bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg transition-colors">
                             Book Now <ChevronRight className="w-4 h-4" />
                         </button>
                     </div>
                 </div>
             ))}
         </div>
         
         <div className="mt-8 text-center text-slate-500 text-xs">
             <p>Use geolocation to find the closest salon.</p>
         </div>
      </div>
    </div>
  );
};
