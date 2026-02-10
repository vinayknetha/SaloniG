import React, { useState, useEffect } from 'react';
import { Calendar, Clock, User, Phone, CheckCircle, XCircle, AlertCircle, RefreshCw, Scissors, MapPin, FileText } from 'lucide-react';
import { Store, Employee } from '../types';
import { STATUS_COLORS, STATUS_LABELS, BOOKING_SOURCE_LABELS, getStatusColor } from '../constants/status';
import { useToast } from '../src/contexts/ToastContext';
import { ReceiptModal } from './ReceiptModal';

interface Appointment {
  appointmentId: string;
  appointmentNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  storeId: string;
  preferredStaffId?: string;
  assignedStaffId?: string;
  bookingSource: string;
  appointmentDate: string;
  appointmentStartTime: string;
  appointmentEndTime?: string;
  totalDurationMinutes: number;
  estimatedAmount: number;
  status: string;
  confirmationStatus: string;
  customerNotes?: string;
  specialRequests?: string;
  createdAt: string;
}

interface Props {
  stores: Store[];
  staff: Employee[];
  currentUser?: Employee;
  onStartService?: (appointment: Appointment, assignedStaffId: string) => void;
}

export const AppointmentsDashboard: React.FC<Props> = ({ stores, staff, currentUser, onStartService }) => {
  const toast = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  // Get manager's store UUID - prefer currentUser.storeId if it's a valid UUID
  const managerStoreId = currentUser?.storeId && currentUser.storeId.includes('-') 
    ? currentUser.storeId 
    : '';
  
  const [expandedSections, setExpandedSections] = useState<{ [key: string]: boolean }>({
    online: true,
    kiosk: true,
    completed: true,
    all: false
  });
  const [assignModal, setAssignModal] = useState<{ open: boolean; appointment: Appointment | null }>({ open: false, appointment: null });
  const [startModal, setStartModal] = useState<{ open: boolean; appointment: Appointment | null }>({ open: false, appointment: null });
  const [receiptModal, setReceiptModal] = useState<{ open: boolean; appointment: Appointment | null }>({ open: false, appointment: null });
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [storeStaffList, setStoreStaffList] = useState<any[]>([]);
  const [loadingStoreStaff, setLoadingStoreStaff] = useState(false);
  
  // Filter stores to only show manager's store(s) - match by storeId UUID
  const managerStores = managerStoreId 
    ? stores.filter(s => s.storeId === managerStoreId || s.id === managerStoreId) 
    : stores;

  const fetchAppointments = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/appointments?date=${selectedDate}`;

      // Filter by business for multi-tenancy isolation
      if (currentUser?.businessId) {
        url += `&businessId=${currentUser.businessId}`;
      }
      // Use managerStoreId directly if it's a valid UUID, otherwise don't filter by store
      if (managerStoreId) {
        url += `&storeId=${managerStoreId}`;
      }

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to load appointments');
      }
      const data = await res.json();
      setAppointments(data);
    } catch (error) {
      console.error('Failed to fetch appointments:', error);
      setError('Unable to load appointments. Please try again.');
      toast.error('Unable to load appointments', 'Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [selectedDate]);

  const updateStatus = async (appointmentId: string, newStatus: string, assignedStaffId?: string) => {
    console.log('Updating appointment:', { appointmentId, newStatus, assignedStaffId });

    const res = await fetch(`/api/appointments/${appointmentId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: newStatus,
        confirmedBy: currentUser?.id,
        assignedStaffId: assignedStaffId || undefined,
        businessId: currentUser?.businessId
      })
    });

    console.log('Response status:', res.status, res.ok);

    if (!res.ok) {
      const errorText = await res.text();
      console.error('API Error:', errorText);
      let errorJson;
      try {
        errorJson = JSON.parse(errorText);
      } catch {
        errorJson = { error: errorText || 'Unknown error' };
      }
      throw new Error(errorJson.error || 'Failed to update status');
    }

    setAppointments(prev =>
      prev.map(apt =>
        apt.appointmentId === appointmentId
          ? { ...apt, status: newStatus, assignedStaffId: assignedStaffId || apt.assignedStaffId }
          : apt
      )
    );
  };

  const fetchClockedInStaff = async (storeId: string) => {
    setLoadingStoreStaff(true);
    try {
      // Fetch only clocked-in (logged-in) staff for this store
      const res = await fetch(`/api/store-operations/clocked-in-staff/${storeId}`);
      if (res.ok) {
        const data = await res.json();
        setStoreStaffList(data || []);
      } else {
        throw new Error('Failed to load staff');
      }
    } catch (error) {
      console.error('Failed to fetch clocked-in staff:', error);
      setStoreStaffList([]);
      toast.error('Unable to load staff list', 'Please try again or select from available options.');
    } finally {
      setLoadingStoreStaff(false);
    }
  };

  const openAssignModal = async (appointment: Appointment) => {
    setSelectedStaffId(appointment.preferredStaffId || '');
    setAssignModal({ open: true, appointment });
    await fetchClockedInStaff(appointment.storeId);
  };

  const confirmWithAssignment = async () => {
    if (!assignModal.appointment || !selectedStaffId) return;

    try {
      await updateStatus(assignModal.appointment.appointmentId, 'confirmed', selectedStaffId);
      toast.success('Appointment Confirmed', `Assigned to ${storeStaffList.find(s => (s.staffId || s.id) === selectedStaffId)?.name || 'staff'}`);
      setAssignModal({ open: false, appointment: null });
      setSelectedStaffId('');
      setStoreStaffList([]);
    } catch (error: any) {
      console.error('Error confirming appointment:', error);
      toast.error('Failed to confirm', error.message || 'Please try again.');
    }
  };

  const openAssignCheckedInModal = async (appointment: Appointment) => {
    setSelectedStaffId(appointment.preferredStaffId || '');
    setStartModal({ open: true, appointment });
    await fetchClockedInStaff(appointment.storeId);
  };

  const confirmAssignment = async () => {
    if (!startModal.appointment || !selectedStaffId) return;

    try {
      // Only assign the staff, don't change status - keep as 'checked_in'
      const res = await fetch(`/api/appointments/${startModal.appointment.appointmentId}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignedStaffId: selectedStaffId,
          businessId: currentUser?.businessId
        })
      });

      if (!res.ok) throw new Error('Failed to assign staff');

      const staffName = storeStaffList.find(s => (s.staffId || s.id) === selectedStaffId)?.name || 'staff';
      toast.success('Stylist Assigned', `${startModal.appointment.customerName} assigned to ${staffName}`);

      // Refresh appointments list
      fetchAppointments();

      setStartModal({ open: false, appointment: null });
      setSelectedStaffId('');
      setStoreStaffList([]);
    } catch (error: any) {
      console.error('Error assigning staff:', error);
      toast.error('Failed to assign', error.message || 'Please try again.');
    }
  };

  const getStoreStaff = (storeId: string) => {
    return staff.filter(s => {
      const isBarber = s.role === 'Barber' || s.roles?.includes('Barber');
      const inStore = s.storeId === storeId || s.stores?.some(st => st.storeId === storeId);
      return isBarber && inStore;
    });
  };

  const getStoreName = (storeId: string) => {
    const store = stores.find(s => s.storeId === storeId || s.id === storeId);
    return store?.name || 'Unknown Store';
  };

  const getStaffName = (staffId?: string) => {
    if (!staffId) return null;
    const member = staff.find(s => s.staffId === staffId || s.id === staffId);
    return member?.name || member?.displayName || null;
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
  };

  const maskPhone = (phone: string) => {
    if (!phone || phone.length < 6) return phone;
    return phone.slice(0, 3) + '****' + phone.slice(-2);
  };

  // Section 1: Online Appointments - Need Confirmation/Assignment
  const onlineAppointments = appointments
    .filter(a => a.bookingSource === 'online' && ['pending', 'confirmed', 'checked_in'].includes(a.status))
    .sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      const timeA = new Date(`${a.appointmentDate}T${a.appointmentStartTime}`).getTime();
      const timeB = new Date(`${b.appointmentDate}T${b.appointmentStartTime}`).getTime();
      return timeB - timeA;
    });

  // Section 2: Kiosk Checked-In - Ready for Service
  const kioskCheckedIn = appointments
    .filter(a => a.bookingSource === 'kiosk' && a.status === 'checked_in')
    .sort((a, b) => {
      const timeA = new Date(`${a.appointmentDate}T${a.appointmentStartTime}`).getTime();
      const timeB = new Date(`${b.appointmentDate}T${b.appointmentStartTime}`).getTime();
      return timeB - timeA;
    });

  // Section 3: Completed & Paid
  const completedPayments = appointments
    .filter(a => a.status === 'completed')
    .sort((a, b) => {
      const timeA = new Date(`${a.appointmentDate}T${a.appointmentStartTime}`).getTime();
      const timeB = new Date(`${b.appointmentDate}T${b.appointmentStartTime}`).getTime();
      return timeB - timeA;
    });

  // All appointments sorted
  const allAppointmentsSorted = [...appointments].sort((a, b) => {
    const timeA = new Date(`${a.appointmentDate}T${a.appointmentStartTime}`).getTime();
    const timeB = new Date(`${b.appointmentDate}T${b.appointmentStartTime}`).getTime();
    return timeB - timeA;
  });

  // Helper to render an appointment section
  const renderSection = (sectionKey: string, title: string, subtitle: string, aptsToShow: Appointment[]) => {
    const isExpanded = expandedSections[sectionKey] ?? true;
    const toggleExpanded = () => {
      setExpandedSections(prev => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
    };

    return (
      <div key={sectionKey} className="border border-slate-700 rounded-xl overflow-hidden bg-slate-900/50">
        <button
          onClick={toggleExpanded}
          className="w-full bg-gradient-to-r from-slate-800 to-slate-700/50 hover:from-slate-700 hover:to-slate-600/50 px-4 py-3 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="text-lg">{title}</span>
            <span className="text-xs text-slate-400">{subtitle}</span>
            <span className={`px-3 py-1 rounded-full text-sm font-bold ${
              aptsToShow.length === 0 
                ? 'bg-slate-800 text-slate-500'
                : 'bg-indigo-600/80 text-indigo-100'
            }`}>
              {aptsToShow.length}
            </span>
          </div>
          <span className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}>▼</span>
        </button>

        {isExpanded && aptsToShow.length > 0 && (
          <div className="space-y-2 p-3">
            {aptsToShow.map((apt, index) => {
              const statusStyle = STATUS_COLORS[apt.status] || STATUS_COLORS.pending;
              const preferredStaff = getStaffName(apt.preferredStaffId);
              const assignedStaff = getStaffName(apt.assignedStaffId);
              
              return (
                <div
                  key={apt.appointmentId}
                  className="bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 hover:border-slate-600 transition-colors flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="flex items-center gap-1 flex-shrink-0 bg-slate-700/50 px-2 py-0.5 rounded text-xs">
                      <span className="font-bold text-indigo-300">#{index + 1}</span>
                      <span className="text-slate-500">•</span>
                      <span className="text-slate-400">{formatTime(apt.appointmentStartTime)}</span>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusStyle.bg} ${statusStyle.text} border ${statusStyle.border} flex-shrink-0`}>
                      {STATUS_LABELS[apt.status] || apt.status}
                    </span>
                    
                    <div className="flex items-center gap-1 min-w-0">
                      <User className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                      <span className="text-white font-medium truncate text-xs">{apt.customerName}</span>
                    </div>

                    <div className="hidden sm:flex items-center gap-1 text-slate-400 flex-shrink-0">
                      <Phone className="w-3 h-3" />
                      <span className="text-xs">{maskPhone(apt.customerPhone)}</span>
                    </div>

                    {assignedStaff && (
                      <div className="hidden md:flex items-center gap-1 text-slate-400 text-xs flex-shrink-0">
                        <Scissors className="w-3 h-3" />
                        <span>{assignedStaff}</span>
                      </div>
                    )}

                    {apt.estimatedAmount > 0 && (
                      <div className="text-xs text-emerald-400 font-medium flex-shrink-0">
                        ₹{apt.estimatedAmount.toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>

                  {/* Right Actions - Compact */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {apt.status === 'pending' && (
                      <>
                        <button
                          onClick={() => openAssignModal(apt)}
                          className="px-1.5 py-0.5 bg-blue-500/30 text-blue-300 rounded text-xs font-medium hover:bg-blue-500/40 transition-colors"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => updateStatus(apt.appointmentId, 'cancelled')}
                          className="px-1.5 py-0.5 bg-red-500/30 text-red-300 rounded text-xs font-medium hover:bg-red-500/40 transition-colors"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {apt.status === 'confirmed' && (
                      <button
                        onClick={() => updateStatus(apt.appointmentId, 'checked_in')}
                        className="px-1.5 py-0.5 bg-indigo-500/30 text-indigo-300 rounded text-xs font-medium hover:bg-indigo-500/40 transition-colors"
                      >
                        Checkin
                      </button>
                    )}
                    {apt.status === 'checked_in' && !apt.assignedStaffId && (
                      <button
                        onClick={() => openAssignCheckedInModal(apt)}
                        className="px-1.5 py-0.5 bg-purple-500/30 text-purple-300 rounded text-xs font-medium hover:bg-purple-500/40 transition-colors"
                      >
                        Assign
                      </button>
                    )}
                    {apt.status === 'checked_in' && apt.assignedStaffId && (
                      <span className="px-1.5 py-0.5 bg-green-500/30 text-green-300 rounded text-xs font-medium">
                        ✓ Assigned
                      </span>
                    )}
                    {apt.status === 'completed' && (
                      <button
                        onClick={() => setReceiptModal({ open: true, appointment: apt })}
                        className="px-1.5 py-0.5 bg-emerald-500/30 text-emerald-300 rounded text-xs font-medium hover:bg-emerald-500/40 transition-colors flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        Receipt
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isExpanded && aptsToShow.length === 0 && (
          <div className="px-4 py-6 text-center text-slate-500">
            <p className="text-sm">No appointments in this section</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <Calendar className="w-7 h-7 text-indigo-400" />
            Appointments
          </h2>
          <p className="text-slate-400 mt-1">
            {selectedDate} bookings
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
          <button
            onClick={fetchAppointments}
            className="p-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 hover:bg-slate-700 transition-colors"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin" />
        </div>
      ) : error ? (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Something went wrong</h3>
          <p className="text-slate-400 mb-4">{error}</p>
          <button
            onClick={fetchAppointments}
            className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-sm font-medium"
          >
            Try Again
          </button>
        </div>
      ) : appointments.length === 0 ? (
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-8 text-center">
          <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">No Appointments</h3>
          <p className="text-slate-400">No appointments found for the selected filters.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {renderSection('online', '📱 Online Appointments', 'Confirm and assign staff', onlineAppointments)}
          {renderSection('kiosk', '🏬 Kiosk Checked-In', 'Customers ready for service', kioskCheckedIn)}
          {renderSection('completed', '✅ Completed & Paid', 'Finished transactions', completedPayments)}
          {renderSection('all', '👥 All Customers', 'Complete view (Online & Offline)', allAppointmentsSorted)}
        </div>
      )}

      {assignModal.open && assignModal.appointment && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-blue-400" />
              Confirm Appointment
            </h3>
            
            <div className="bg-slate-800/50 rounded-xl p-4 mb-4 space-y-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-slate-500" />
                <span className="text-white font-medium">{assignModal.appointment.customerName}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Clock className="w-4 h-4" />
                <span>{formatTime(assignModal.appointment.appointmentStartTime)}</span>
                <span className="text-slate-600">({assignModal.appointment.totalDurationMinutes} min)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <MapPin className="w-4 h-4" />
                <span>{getStoreName(assignModal.appointment.storeId)}</span>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Assign Stylist <span className="text-red-400">*</span>
              </label>
              {loadingStoreStaff ? (
                <div className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-3 text-slate-400">
                  Loading staff...
                </div>
              ) : (
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Select a stylist...</option>
                  {storeStaffList.map(s => (
                    <option key={s.staffId || s.id} value={s.staffId || s.id}>
                      {s.name || s.displayName}
                      {assignModal.appointment?.preferredStaffId === (s.staffId || s.id) && ' (Requested)'}
                    </option>
                  ))}
                </select>
              )}
              {!loadingStoreStaff && storeStaffList.length === 0 && (
                <p className="text-amber-400 text-sm mt-2">No staff found for this store.</p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setAssignModal({ open: false, appointment: null });
                  setSelectedStaffId('');
                }}
                className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmWithAssignment}
                disabled={!selectedStaffId}
                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-500 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Stylist Modal for Checked-In Customers */}
      {startModal.open && startModal.appointment && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-purple-400" />
              Assign Stylist
            </h3>

            <div className="bg-slate-800/50 rounded-xl p-4 mb-6 space-y-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-slate-500" />
                <span className="text-white font-medium">{startModal.appointment.customerName}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Phone className="w-4 h-4" />
                <span>{maskPhone(startModal.appointment.customerPhone)}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Clock className="w-4 h-4" />
                <span>{formatTime(startModal.appointment.appointmentStartTime)}</span>
                <span className="text-slate-600">({startModal.appointment.totalDurationMinutes} min)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <MapPin className="w-4 h-4" />
                <span>{getStoreName(startModal.appointment.storeId)}</span>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Assign Stylist <span className="text-red-400">*</span>
              </label>
              {loadingStoreStaff ? (
                <div className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-3 text-slate-400">
                  Loading staff...
                </div>
              ) : (
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value="">Select a stylist...</option>
                  {storeStaffList.map(s => (
                    <option key={s.staffId || s.id} value={s.staffId || s.id}>
                      {s.name || s.displayName}
                      {startModal.appointment?.preferredStaffId === (s.staffId || s.id) && ' (Requested)'}
                    </option>
                  ))}
                </select>
              )}
              {!loadingStoreStaff && storeStaffList.length === 0 && (
                <p className="text-amber-400 text-sm mt-2">No staff found for this store.</p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setStartModal({ open: false, appointment: null });
                  setSelectedStaffId('');
                }}
                className="flex-1 px-4 py-3 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-700 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmAssignment}
                disabled={!selectedStaffId}
                className="flex-1 px-4 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-500 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Assign
              </button>
            </div>
          </div>
        </div>
      )}

      {receiptModal.open && receiptModal.appointment && (
        <ReceiptModal
          appointment={receiptModal.appointment}
          store={stores.find(s => s.storeId === receiptModal.appointment?.storeId || s.id === receiptModal.appointment?.storeId) || null}
          onClose={() => setReceiptModal({ open: false, appointment: null })}
          staff={Object.fromEntries(staff.map(s => [s.employeeId || s.id, s.displayName || s.name || '']))}
        />
      )}
    </div>
  );
};
