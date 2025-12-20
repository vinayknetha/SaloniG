
import React, { useState, useEffect, useRef } from 'react';
import { BarberState, BarberStatus, Client, ActiveSession, PaymentMethod, Employee, SessionType, Store, CashRequest, CashOp } from './types';
import { MOCK_HISTORY } from './constants';
import { ClockPanel } from './components/ClockPanel';
import { ClientSearch } from './components/ClientSearch';
import { ActiveSessionView } from './components/ActiveSessionView';
import { HistoryView } from './components/HistoryView';
import { LoginPage } from './components/LoginPage';
import { StoreManagement } from './components/StoreManagement';
import { StaffManagement } from './components/StaffManagement';
import { CashManagement } from './components/CashManagement';
import { ClientPortal } from './components/ClientPortal';
import { Scissors, ClipboardList, CheckCircle, History as HistoryIcon, LayoutDashboard, LogOut, User, ChevronDown, BarChart3, Repeat, Store as StoreIcon, Users, Wallet, Globe, ArrowRight as ArrowRightIcon, Bell, Star, Calendar } from 'lucide-react';

type ViewMode = 'dashboard' | 'history' | 'stores' | 'staff' | 'cash';
type AppMode = 'staff' | 'client';

const STORAGE_PREFIX = 'salonmate_data_';
const ACTIVE_USER_KEY = 'salonmate_active_user';

const MOCK_STORES: Store[] = [
    { id: 'st1', name: 'Style Studio Calicut', address: 'SM Street, Kozhikode, Kerala 673001', phone: '0495-2721234', isActive: true, managerName: 'Anitha Krishnan' },
    { id: 'st2', name: 'Royal Cuts Beach Road', address: 'Beach Road, Kozhikode, Kerala 673032', phone: '0495-2765432', isActive: true, managerName: 'Suresh Menon' },
    { id: 'st3', name: 'Malabar Grooming Lounge', address: 'Mavoor Road, Kozhikode, Kerala 673004', phone: '0495-2734567', isActive: true, managerName: 'Fathima Beevi' },
    { id: 'st4', name: 'Focus Mall Salon', address: 'Focus Mall, Arayidathupalam, Kozhikode 673004', phone: '0495-2789012', isActive: false, managerName: 'Vineeth Kumar' },
    { id: 'st5', name: 'Karipur Airport Salon', address: 'Calicut International Airport, Karipur, Kerala 673647', phone: '0483-2712345', isActive: true, managerName: 'Raghunath Nair' },
];

const MOCK_STAFF: Employee[] = [
    { id: 'EMP-001', name: 'Vijayan Nambiar', role: 'Owner', roles: ['Owner', 'Manager', 'Barber'], storeId: 'st1', cashAdvanceLimit: 50000 },
    { id: 'EMP-002', name: 'Anitha Krishnan', role: 'Manager', roles: ['Manager', 'Barber'], storeId: 'st1', cashAdvanceLimit: 25000 },
    { id: 'EMP-003', name: 'Suresh Menon', role: 'Barber', roles: ['Barber'], storeId: 'st2', cashAdvanceLimit: 10000 },
    { id: 'EMP-004', name: 'Fathima Beevi', role: 'Manager', roles: ['Manager'], storeId: 'st3', cashAdvanceLimit: 25000 },
    { id: 'EMP-005', name: 'Ramesh Pillai', role: 'Barber', roles: ['Barber'], storeId: 'st2', cashAdvanceLimit: 10000 },
    { id: 'EMP-006', name: 'Lakshmi Devi', role: 'Barber', roles: ['Barber'], storeId: 'st1', cashAdvanceLimit: 10000 },
    { id: 'EMP-007', name: 'Vineeth Kumar', role: 'Manager', roles: ['Manager'], storeId: 'st4', cashAdvanceLimit: 25000 },
    { id: 'EMP-008', name: 'Raghunath Nair', role: 'Owner', roles: ['Owner'], storeId: 'st5', cashAdvanceLimit: 50000 },
    { id: 'EMP-009', name: 'Deepa Mohan', role: 'Barber', roles: ['Barber'], storeId: 'st1', cashAdvanceLimit: 8000 },
    { id: 'EMP-010', name: 'Arjun Varma', role: 'Barber', roles: ['Barber'], storeId: 'st1', cashAdvanceLimit: 10000 },
    { id: 'EMP-011', name: 'Kavitha Nair', role: 'Barber', roles: ['Barber'], storeId: 'st2', cashAdvanceLimit: 10000 },
    { id: 'EMP-012', name: 'Mohammed Rashid', role: 'Barber', roles: ['Barber'], storeId: 'st2', cashAdvanceLimit: 10000 },
    { id: 'EMP-013', name: 'Preethi Thomas', role: 'Manager', roles: ['Manager', 'Barber'], storeId: 'st2', cashAdvanceLimit: 25000 },
    { id: 'EMP-014', name: 'Santhosh Kumar', role: 'Barber', roles: ['Barber'], storeId: 'st3', cashAdvanceLimit: 10000 },
    { id: 'EMP-015', name: 'Reshma Chandran', role: 'Barber', roles: ['Barber'], storeId: 'st3', cashAdvanceLimit: 10000 },
    { id: 'EMP-016', name: 'Anil Raj', role: 'Barber', roles: ['Barber'], storeId: 'st3', cashAdvanceLimit: 10000 },
    { id: 'EMP-017', name: 'Meera Krishnan', role: 'Barber', roles: ['Barber'], storeId: 'st3', cashAdvanceLimit: 10000 },
    { id: 'EMP-018', name: 'Gopal Menon', role: 'Barber', roles: ['Barber'], storeId: 'st4', cashAdvanceLimit: 10000 },
    { id: 'EMP-019', name: 'Shyama Pillai', role: 'Barber', roles: ['Barber'], storeId: 'st4', cashAdvanceLimit: 10000 },
    { id: 'EMP-020', name: 'Abdul Hameed', role: 'Barber', roles: ['Barber'], storeId: 'st4', cashAdvanceLimit: 10000 },
    { id: 'EMP-021', name: 'Divya Nambiar', role: 'Manager', roles: ['Manager', 'Barber'], storeId: 'st4', cashAdvanceLimit: 25000 },
    { id: 'EMP-022', name: 'Jayesh Warrier', role: 'Manager', roles: ['Manager', 'Barber'], storeId: 'st5', cashAdvanceLimit: 25000 },
    { id: 'EMP-023', name: 'Sowmya Prasad', role: 'Barber', roles: ['Barber'], storeId: 'st5', cashAdvanceLimit: 10000 },
    { id: 'EMP-024', name: 'Murali Krishnan', role: 'Barber', roles: ['Barber'], storeId: 'st5', cashAdvanceLimit: 10000 },
    { id: 'EMP-025', name: 'Nisha Mohan', role: 'Barber', roles: ['Barber'], storeId: 'st5', cashAdvanceLimit: 10000 },
];

const isSameDay = (d1: number, d2: number) => {
  const date1 = new Date(d1);
  const date2 = new Date(d2);
  return date1.getFullYear() === date2.getFullYear() &&
         date1.getMonth() === date2.getMonth() &&
         date1.getDate() === date2.getDate();
};

const loadUserData = (userId: string): BarberState => {
  try {
    const saved = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Compatibility checks
      if (parsed.currentUser && !parsed.currentUser.roles) {
        parsed.currentUser.roles = [parsed.currentUser.role || 'Barber'];
      }
      if (!parsed.stores) parsed.stores = [];
      if (!parsed.staff) parsed.staff = [];
      if (!parsed.cashRequests) parsed.cashRequests = [];
      if (!parsed.cashOps) parsed.cashOps = [];
      if (!parsed.incomingSessions) parsed.incomingSessions = [];
      return parsed;
    }
  } catch (e) {
    console.error("Failed to load user data", e);
  }
  return {
    isLoggedIn: true,
    status: BarberStatus.IDLE,
    totalBreakTime: 0,
    history: MOCK_HISTORY,
    stores: [],
    staff: [],
    cashRequests: [],
    cashOps: [],
    incomingSessions: []
  };
};

const App: React.FC = () => {
  const [appMode, setAppMode] = useState<AppMode>('staff');
  
  const [barber, setBarber] = useState<BarberState>(() => {
    // Attempt to restore active session
    const activeUserId = localStorage.getItem(ACTIVE_USER_KEY);
    if (activeUserId) {
      const userData = loadUserData(activeUserId);
      return { ...userData, isLoggedIn: true };
    }
    return {
      isLoggedIn: false,
      status: BarberStatus.IDLE,
      totalBreakTime: 0,
      history: MOCK_HISTORY,
      stores: [],
      staff: [],
      cashRequests: [],
      cashOps: [],
      incomingSessions: []
    };
  });

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('dashboard');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Persistence Effect
  useEffect(() => {
    if (barber.isLoggedIn && barber.currentUser?.id) {
      localStorage.setItem(`${STORAGE_PREFIX}${barber.currentUser.id}`, JSON.stringify(barber));
      localStorage.setItem(ACTIVE_USER_KEY, barber.currentUser.id);
    }
  }, [barber]);

  // Fetch stores from API on mount
  useEffect(() => {
    const fetchStores = async () => {
      try {
        const response = await fetch('/api/stores');
        if (response.ok) {
          const stores = await response.json();
          setBarber(prev => ({ ...prev, stores, staff: prev.staff.length ? prev.staff : MOCK_STAFF }));
        } else {
          setBarber(prev => ({ ...prev, stores: MOCK_STORES, staff: MOCK_STAFF }));
        }
      } catch (error) {
        console.error('Failed to fetch stores from API, using fallback:', error);
        setBarber(prev => ({ ...prev, stores: MOCK_STORES, staff: MOCK_STAFF }));
      }
    };
    fetchStores();
  }, []);

  // Fetch cash data from API on mount
  useEffect(() => {
    const fetchCashData = async () => {
      try {
        const [requestsRes, opsRes] = await Promise.all([
          fetch('/api/cash-requests'),
          fetch('/api/cash-ops')
        ]);
        const cashRequests = requestsRes.ok ? await requestsRes.json() : [];
        const rawOps = opsRes.ok ? await opsRes.json() : [];
        const cashOps = rawOps.map((op: any) => ({ ...op, performedBy: op.recordedBy }));
        setBarber(prev => ({ ...prev, cashRequests, cashOps }));
      } catch (error) {
        console.error('Failed to fetch cash data:', error);
      }
    };
    fetchCashData();
  }, []);

  // Close profile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogin = (employee: Employee) => {
    const userData = loadUserData(employee.id);
    
    // Maintain the active role from login if provided, otherwise default
    const activeRole = employee.role || (employee.roles && employee.roles.length > 0 ? employee.roles[0] : 'Barber');
    
    // Default store assignment for demo users if missing
    let assignedStoreId = employee.storeId;
    if (!assignedStoreId && (employee.id === 'EMP-001' || employee.id === 'EMP-002' || employee.id === 'EMP-006')) assignedStoreId = 'st1';
    
    // Merge loaded data with current login info
    // IMPORTANT: Preserve global stores/incoming sessions if they exist in state but not user data
    setBarber(prev => ({
      ...userData,
      isLoggedIn: true,
      currentUser: { ...employee, role: activeRole, storeId: assignedStoreId },
      stores: userData.stores?.length ? userData.stores : prev.stores,
      staff: userData.staff?.length ? userData.staff : prev.staff,
      history: userData.history?.length ? userData.history : MOCK_HISTORY,
      cashRequests: userData.cashRequests || [],
      cashOps: userData.cashOps || [],
      incomingSessions: [...prev.incomingSessions, ...(userData.incomingSessions || [])].filter((v,i,a)=>a.findIndex(t=>(t.id === v.id))===i) // Merge unique
    }));
    
    setViewMode('dashboard');
  };

  const handleLogout = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setShowLogoutModal(true);
    setIsProfileMenuOpen(false);
  };

  const confirmLogout = () => {
    if (barber.currentUser?.id) {
       try {
           localStorage.setItem(`${STORAGE_PREFIX}${barber.currentUser.id}`, JSON.stringify(barber));
       } catch (err) {
           console.error("Failed to save data on logout", err);
       }
    }
    localStorage.removeItem(ACTIVE_USER_KEY);
    setShowLogoutModal(false);
    
    // Keep global data (stores, incoming) but remove user session
    setBarber(prev => ({
      ...prev,
      isLoggedIn: false,
      status: BarberStatus.IDLE,
      totalBreakTime: 0,
      history: [],
      cashRequests: [],
      cashOps: [],
      activeSession: undefined,
      currentUser: undefined
    }));
    setViewMode('dashboard');
  };

  const switchRole = (newRole: string) => {
    if (!barber.currentUser) return;
    setBarber(prev => ({
      ...prev,
      currentUser: { ...prev.currentUser!, role: newRole }
    }));
    setIsProfileMenuOpen(false);
    setViewMode('dashboard');
  };

  // --- Clock In/Out Logic ---
  const handleClockIn = () => {
    if (barber.lastShiftCompletionTime && isSameDay(barber.lastShiftCompletionTime, Date.now())) {
      alert("You have already completed a shift today. See you tomorrow!");
      return;
    }
    setBarber(prev => ({
      ...prev,
      status: BarberStatus.CLOCKED_IN,
      shiftStartTime: prev.shiftStartTime || Date.now(),
      lastClockIn: Date.now()
    }));
  };

  const handleClockOut = () => {
    if (window.confirm('Are you sure you want to clock out? This will end your shift for the day.')) {
      setBarber(prev => ({
        ...prev,
        status: BarberStatus.IDLE,
        lastShiftCompletionTime: Date.now(),
        shiftStartTime: undefined,
        totalBreakTime: 0,
        breakStartTime: undefined,
        lastClockIn: undefined
      }));
      setViewMode('dashboard');
    }
  };

  const handleToggleBreak = () => {
    setBarber(prev => {
      if (prev.status === BarberStatus.ON_BREAK) {
        const breakDuration = prev.breakStartTime ? Date.now() - prev.breakStartTime : 0;
        return {
          ...prev,
          status: BarberStatus.CLOCKED_IN,
          totalBreakTime: prev.totalBreakTime + breakDuration,
          breakStartTime: undefined
        };
      } else {
        return {
          ...prev,
          status: BarberStatus.ON_BREAK,
          breakStartTime: Date.now()
        };
      }
    });
  };

  // --- Session Logic ---
  const handleStartSession = (client: Client, type: SessionType) => {
    setSelectedClient(client);
    const initialSession: ActiveSession = {
      id: `session_${Date.now()}`,
      clientId: client.id,
      client: client,
      services: [],
      startTime: Date.now(),
      totalAmount: 0,
      type: type,
      storeId: barber.currentUser?.storeId || 'st1',
      employeeId: barber.currentUser?.id,
      employeeName: barber.currentUser?.name
    };
    setBarber(prev => ({
      ...prev,
      activeSession: initialSession
    }));
  };

  // Logic for Online Portal Check-ins
  const handleOnlineCheckIn = (session: ActiveSession) => {
     setBarber(prev => ({
         ...prev,
         incomingSessions: [...prev.incomingSessions, session]
     }));
  };

  // Logic for Staff accepting an online check-in
  const handleAcceptOnlineSession = (session: ActiveSession) => {
      if (barber.activeSession) {
          alert("Please finish your current active session first.");
          return;
      }
      
      // Remove from incoming, set as active, assign current employee
      const updatedSession = {
          ...session,
          employeeId: barber.currentUser?.id,
          employeeName: barber.currentUser?.name,
          startTime: Date.now() // Reset start time to when they actually get seated
      };

      setBarber(prev => ({
          ...prev,
          incomingSessions: prev.incomingSessions.filter(s => s.id !== session.id),
          activeSession: updatedSession
      }));
      setSelectedClient(updatedSession.client || null);
  };

  const handleUpdateSession = (session: ActiveSession) => {
    setBarber(prev => ({ ...prev, activeSession: session }));
  };

  const handleCompleteSession = async (method: PaymentMethod, sendReview: boolean) => {
    if (!barber.activeSession) return;
    const endTime = Date.now();
    const client = selectedClient || barber.activeSession.client;
    const completedSession: ActiveSession = {
      ...barber.activeSession,
      endTime,
      client
    };

    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: client?.id || '',
          clientName: client?.name || 'Walk-in',
          clientPhone: client?.phone || '',
          clientEmail: client?.email || '',
          services: completedSession.services,
          startTime: completedSession.startTime,
          endTime,
          totalAmount: completedSession.totalAmount || 0,
          tipAmount: completedSession.tipAmount || 0,
          paymentMethod: completedSession.paymentMethod || method,
          sessionType: completedSession.type || 'walk-in',
          storeId: barber.currentUser?.storeId || '',
          employeeId: barber.currentUser?.id || '',
          employeeName: barber.currentUser?.name || '',
          splitPayments: completedSession.splitPayments || null
        })
      });
      
      if (!response.ok) {
        console.error('Failed to save session to database');
      }
    } catch (error) {
      console.error('Error saving session:', error);
    }

    setBarber(prev => ({
      ...prev,
      activeSession: undefined,
      history: [...prev.history, completedSession]
    }));
    setSelectedClient(null);
    setShowCompletionMessage(true);
    setTimeout(() => setShowCompletionMessage(false), 3000);
  };

  // --- Store & Staff Logic ---
  const handleAddStore = async (newStoreData: Omit<Store, 'id'>) => {
      try {
        const response = await fetch('/api/stores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newStoreData),
        });
        if (response.ok) {
          const savedStore = await response.json();
          setBarber(prev => ({ ...prev, stores: [...prev.stores, savedStore] }));
        } else {
          console.error('Failed to save store to API');
        }
      } catch (error) {
        console.error('Failed to save store to API:', error);
      }
  };

  const handleUpdateStore = async (updatedStore: Store) => {
      try {
        const response = await fetch(`/api/stores/${updatedStore.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedStore),
        });
        if (response.ok) {
          const savedStore = await response.json();
          setBarber(prev => ({
            ...prev,
            stores: prev.stores.map(s => s.id === savedStore.id ? savedStore : s)
          }));
        } else {
          console.error('Failed to update store in API');
        }
      } catch (error) {
        console.error('Failed to update store in API:', error);
      }
  };

  const handleAddStaff = (newEmployee: Employee) => {
     setBarber(prev => ({
         ...prev,
         staff: [...prev.staff, newEmployee]
     }));
  };

  const handleUpdateStaff = (updatedEmployee: Employee) => {
     setBarber(prev => ({
         ...prev,
         staff: prev.staff.map(e => e.id === updatedEmployee.id ? updatedEmployee : e)
     }));
  };

  const handleUpdateStaffStore = (employeeId: string, storeId: string | undefined) => {
     setBarber(prev => ({
         ...prev,
         staff: prev.staff.map(e => e.id === employeeId ? { ...e, storeId } : e)
     }));
  };

  // --- Cash Management Handlers ---
  const handleAddCashRequest = async (req: CashRequest) => {
      try {
        const response = await fetch('/api/cash-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requesterId: req.requesterId,
            requesterName: req.requesterName,
            requesterRole: req.requesterRole,
            storeId: req.storeId,
            amount: req.amount,
            reason: req.reason
          })
        });
        if (response.ok) {
          const savedReq = await response.json();
          setBarber(prev => ({
            ...prev,
            cashRequests: [...prev.cashRequests, savedReq]
          }));
        }
      } catch (error) {
        console.error('Error creating cash request:', error);
      }
  };

  const handleProcessCashRequest = async (reqId: string, status: 'APPROVED' | 'REJECTED') => {
      try {
        const response = await fetch(`/api/cash-requests/${reqId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status,
            processedBy: barber.currentUser?.name
          })
        });
        if (response.ok) {
          const updatedReq = await response.json();
          setBarber(prev => ({
            ...prev,
            cashRequests: prev.cashRequests.map(req => 
              req.id === reqId ? updatedReq : req
            )
          }));
        }
      } catch (error) {
        console.error('Error processing cash request:', error);
      }
  };

  const handleAddCashOp = async (op: CashOp) => {
      try {
        const response = await fetch('/api/cash-ops', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId: op.storeId,
            type: op.type,
            category: op.category,
            amount: op.amount,
            description: op.description,
            recordedBy: op.performedBy
          })
        });
        if (response.ok) {
          const savedOp = await response.json();
          setBarber(prev => ({
            ...prev,
            cashOps: [...prev.cashOps, { ...savedOp, performedBy: savedOp.recordedBy }]
          }));
        }
      } catch (error) {
        console.error('Error creating cash operation:', error);
      }
  };

  // RENDER: Client Portal
  if (appMode === 'client') {
     return <ClientPortal stores={barber.stores.filter(s => s.isActive)} allStaff={barber.staff} onCheckIn={handleOnlineCheckIn} onExit={() => setAppMode('staff')} />;
  }

  // RENDER: Staff Login
  if (!barber.isLoggedIn) {
    return <LoginPage onLogin={handleLogin} onEnterClientPortal={() => setAppMode('client')} />;
  }

  const isManagementRole = barber.currentUser?.role === 'Owner' || barber.currentUser?.role === 'Manager';
  const isOwner = barber.currentUser?.role === 'Owner';
  const activeRole = barber.currentUser?.role || 'Barber';
  
  // Filter incoming sessions for the current user's store
  const incomingForStore = barber.incomingSessions.filter(s => 
     isOwner || s.storeId === barber.currentUser?.storeId
  );

  // Split Incoming into "My Requests" and "General Queue"
  // "My Requests" = assigned explicitly to current user
  const myUpcomingSessions = incomingForStore.filter(s => s.employeeId === barber.currentUser?.id);
  
  // "General Queue" = unassigned OR assigned to someone else (Managers see all, Barbers see general + theirs)
  // If I'm a barber, I shouldn't see sessions assigned to *other* barbers unless I'm a manager.
  // But generally, the queue shows "Available to Pick" (no employeeId) and "My Requests".
  // Other barbers' requests are usually hidden from a regular barber to reduce clutter/poaching, 
  // but let's keep it simple: Show 'General' (no employeeId) in the main list.
  const generalQueueSessions = incomingForStore.filter(s => !s.employeeId);

  // If Manager/Owner, they might want to see "Assigned to Others" too, but let's stick to the prompt's request for "My Appointments".

  return (
    <div className="min-h-screen bg-slate-950 pb-20">
      <header className="bg-slate-900 border-b border-slate-800 p-3 sm:p-4 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Scissors className="text-white w-5 h-5" />
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tighter text-white hidden sm:block">SalonMate</h1>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex bg-slate-800 p-1 rounded-xl">
                <button 
                  onClick={() => setViewMode('dashboard')}
                  className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  {isManagementRole ? <BarChart3 className="w-3.5 h-3.5" /> : <LayoutDashboard className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{isManagementRole ? 'Dashboard' : 'Active'}</span>
                </button>
                
                {isOwner && (
                    <>
                        <button 
                            onClick={() => setViewMode('stores')}
                            className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'stores' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            <StoreIcon className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Stores</span>
                        </button>
                        <button 
                            onClick={() => setViewMode('staff')}
                            className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'staff' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            <Users className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Staff</span>
                        </button>
                    </>
                )}
                
                <button 
                  onClick={() => setViewMode('cash')}
                  className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'cash' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Galla</span>
                </button>

                <button 
                  onClick={() => setViewMode('history')}
                  className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'history' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  <HistoryIcon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">History</span>
                </button>
            </div>
            
            <div className="h-8 w-px bg-slate-800 mx-1 sm:mx-2" />

            <div className="flex items-center gap-2 sm:gap-3 pl-1 sm:pl-2" ref={profileMenuRef}>
              <div className="hidden sm:flex flex-col items-end">
                <p className="text-xs font-black text-white">{barber.currentUser?.name}</p>
                <div className="flex items-center gap-1">
                   <span className={`w-1.5 h-1.5 rounded-full ${isManagementRole ? 'bg-orange-500' : 'bg-indigo-500'}`} />
                   <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{activeRole}</p>
                </div>
              </div>
              <div className="relative">
                <button 
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-800 border flex items-center justify-center transition-all ${isProfileMenuOpen ? 'border-indigo-500 text-white bg-slate-700' : 'border-slate-700 text-indigo-400 hover:bg-slate-700'}`}
                >
                  <User className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                
                {isProfileMenuOpen && (
                  <div className="absolute top-full right-0 mt-3 w-60 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-2 z-[60] animate-in fade-in zoom-in-95 duration-200">
                    <div className="px-4 py-3 border-b border-slate-700/50 sm:hidden">
                      <p className="text-sm font-black text-white">{barber.currentUser?.name}</p>
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{activeRole}</p>
                    </div>
                    
                    {barber.currentUser?.roles && barber.currentUser.roles.length > 1 && (
                      <div className="py-2 border-b border-slate-700/50 mb-1">
                        <p className="px-4 text-[10px] font-black uppercase text-slate-500 mb-2">Switch Role</p>
                        {barber.currentUser.roles.map(role => (
                          role !== activeRole && (
                            <button
                              key={role}
                              onClick={() => switchRole(role)}
                              className="w-full flex items-center gap-3 px-4 py-2 text-slate-300 hover:bg-slate-700 font-bold text-sm transition-colors group"
                            >
                              <Repeat className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" /> 
                              {role}
                            </button>
                          )
                        ))}
                      </div>
                    )}

                    <div className="border-t border-slate-700/50 mt-1 pt-1">
                      <button 
                        type="button"
                        onClick={handleLogout} 
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-400/10 font-bold text-sm transition-colors"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-2 sm:px-4 mt-4 sm:mt-6">
        
        {viewMode === 'cash' ? (
             <CashManagement 
                history={barber.history}
                currentUser={barber.currentUser!}
                stores={barber.stores}
                requests={barber.cashRequests}
                ops={barber.cashOps}
                onRequestAdvance={handleAddCashRequest}
                onProcessRequest={handleProcessCashRequest}
                onAddOp={handleAddCashOp}
             />
        ) : viewMode === 'staff' && isOwner ? (
             <StaffManagement
                staff={barber.staff}
                stores={barber.stores}
                onAddStaff={handleAddStaff}
                onUpdateStaff={handleUpdateStaff}
             />
        ) : viewMode === 'stores' && isOwner ? (
             <StoreManagement 
                stores={barber.stores} 
                staff={barber.staff}
                onAddStore={handleAddStore} 
                onUpdateStore={handleUpdateStore}
                onUpdateStaffStore={handleUpdateStaffStore}
             />
        ) : isManagementRole ? (
           viewMode === 'history' ? (
                <HistoryView history={barber.history} employeeId={barber.currentUser?.id} />
           ) : (
                <div className="animate-in fade-in duration-500">
                    <div className="bg-slate-900/50 border border-indigo-500/20 rounded-3xl p-6 sm:p-8 mb-6 text-center">
                        <div className="inline-flex p-4 bg-indigo-500/10 rounded-2xl mb-4">
                            <BarChart3 className="w-8 h-8 text-indigo-400" />
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">{activeRole} Dashboard</h2>
                        <p className="text-slate-400 max-w-md mx-auto mb-6">Overview of shop performance, revenue, and service history. Operational tools are disabled in this view.</p>
                        
                        {/* Manager View: Combined Queues */}
                        {incomingForStore.length > 0 && (
                           <div className="mb-8 bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 text-left">
                              <div className="p-4 bg-indigo-600/20 border-b border-indigo-500/30 flex justify-between items-center">
                                 <h3 className="font-bold text-white flex items-center gap-2">
                                     <Globe className="w-5 h-5 text-indigo-400" /> Total Online Check-ins
                                 </h3>
                                 <span className="bg-indigo-600 text-white text-xs font-bold px-2 py-1 rounded-full">{incomingForStore.length}</span>
                              </div>
                              <div className="divide-y divide-slate-700/50">
                                 {incomingForStore.map(session => (
                                     <div key={session.id} className="p-4 flex justify-between items-center">
                                        <div>
                                            <p className="font-bold text-white text-lg">{session.client?.name}</p>
                                            <p className="text-slate-400 text-sm">{session.client?.phone}</p>
                                            {session.employeeName ? (
                                                <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                                                    <Star className="w-3 h-3 text-indigo-400" />
                                                    Requested: {session.employeeName}
                                                </div>
                                            ) : (
                                                <div className="mt-1 text-xs text-slate-500">Any Professional</div>
                                            )}
                                            <div className="flex gap-2 mt-1">
                                                {session.services.map(s => (
                                                    <span key={s.id} className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded">{s.name}</span>
                                                ))}
                                            </div>
                                        </div>
                                        <button 
                                          onClick={() => handleAcceptOnlineSession(session)}
                                          className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-lg"
                                        >
                                           Accept & Start
                                        </button>
                                     </div>
                                 ))}
                              </div>
                           </div>
                        )}

                        <HistoryView history={barber.history} employeeId={barber.currentUser?.id} />
                    </div>
                </div>
           )
        ) : (
          <>
            {viewMode !== 'history' && (
              <ClockPanel 
                state={barber} 
                onClockIn={handleClockIn} 
                onClockOut={handleClockOut} 
                onToggleBreak={handleToggleBreak}
              />
            )}

            {viewMode === 'dashboard' ? (
              <>
                {/* 1. MY APPOINTMENTS / REQUESTS */}
                {barber.status !== BarberStatus.IDLE && myUpcomingSessions.length > 0 && !barber.activeSession && (
                    <div className="mb-6 bg-gradient-to-br from-indigo-900 to-slate-900 rounded-3xl overflow-hidden border border-indigo-400/50 shadow-2xl animate-in slide-in-from-top-4 relative">
                         {/* Shine effect */}
                         <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-400/10 rounded-full blur-2xl -mr-10 -mt-10" />
                         
                         <div className="p-4 border-b border-indigo-500/30 flex justify-between items-center bg-indigo-900/40 backdrop-blur-sm">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-indigo-300" /> My Upcoming Appointments
                            </h3>
                            <span className="bg-white text-indigo-900 text-xs font-black px-2 py-1 rounded-full border border-indigo-300">{myUpcomingSessions.length}</span>
                        </div>
                        <div className="divide-y divide-indigo-500/20">
                            {myUpcomingSessions.map(session => (
                                <div key={session.id} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-indigo-900/10">
                                    <div className="relative z-10">
                                        <div className="flex items-center gap-2">
                                            <p className="font-black text-white text-lg">{session.client?.name}</p>
                                            <span className="text-[10px] bg-indigo-500 text-white px-2 py-0.5 rounded-full uppercase font-bold flex items-center gap-1 border border-indigo-400/50">
                                                <Star className="w-3 h-3 fill-current" /> Priority Request
                                            </span>
                                        </div>
                                        <p className="text-indigo-200 text-sm mt-0.5 flex items-center gap-2">
                                            {session.client?.phone}
                                        </p>
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {session.services.map(s => (
                                                <span key={s.id} className="text-xs font-bold bg-indigo-950/50 border border-indigo-500/30 text-indigo-200 px-2 py-1 rounded-md">{s.name}</span>
                                            ))}
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => handleAcceptOnlineSession(session)}
                                        className="w-full sm:w-auto bg-white text-indigo-900 hover:bg-indigo-50 border-2 border-transparent hover:border-indigo-200 px-6 py-3 rounded-xl font-black text-sm shadow-xl flex items-center justify-center gap-2 relative z-10"
                                    >
                                        Start Appointment <ArrowRightIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 2. GENERAL QUEUE */}
                {barber.status !== BarberStatus.IDLE && generalQueueSessions.length > 0 && !barber.activeSession && (
                    <div className="mb-6 bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 shadow-xl animate-in slide-in-from-top-4">
                        <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <Users className="w-5 h-5 text-slate-400" /> General Online Queue
                            </h3>
                            <span className="bg-slate-700 text-slate-300 text-xs font-bold px-2 py-1 rounded-full border border-slate-600">{generalQueueSessions.length}</span>
                        </div>
                        <div className="divide-y divide-slate-700/50">
                            {generalQueueSessions.map(session => (
                                <div key={session.id} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p className="font-bold text-white text-lg">{session.client?.name}</p>
                                            <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded uppercase">Waiting</span>
                                        </div>
                                        <p className="text-slate-400 text-sm mt-0.5 flex items-center gap-2">
                                            {session.client?.phone} 
                                        </p>
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {session.services.map(s => (
                                                <span key={s.id} className="text-xs font-bold bg-slate-900 border border-slate-700 text-slate-300 px-2 py-1 rounded-md">{s.name}</span>
                                            ))}
                                            {session.services.length === 0 && <span className="text-xs italic text-slate-500">No services selected</span>}
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => handleAcceptOnlineSession(session)}
                                        className="w-full sm:w-auto bg-green-600 hover:bg-green-500 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2"
                                    >
                                        Accept & Seat <ArrowRightIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {barber.status !== BarberStatus.IDLE && !barber.activeSession && (
                  <div className="mt-6 sm:mt-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <div className="flex items-center gap-3 mb-4 sm:mb-6 px-2 sm:px-4">
                      <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-500" />
                      <h2 className="text-xl sm:text-2xl font-bold">New Client Walk-in</h2>
                    </div>
                    <ClientSearch onSelectClient={handleStartSession} history={barber.history} />
                  </div>
                )}

                {barber.activeSession && (selectedClient || barber.activeSession.client) && (
                  <ActiveSessionView 
                    session={barber.activeSession}
                    client={selectedClient || barber.activeSession.client!}
                    onUpdateSession={handleUpdateSession}
                    onCompleteSession={handleCompleteSession}
                  />
                )}
                
                {barber.status === BarberStatus.IDLE && barber.lastShiftCompletionTime && isSameDay(barber.lastShiftCompletionTime, Date.now()) && (
                  <div className="mt-20 text-center px-4">
                    <div className="inline-flex p-6 bg-slate-900 rounded-full mb-6">
                      <CheckCircle className="w-16 h-16 text-green-500" />
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">Great job today!</h2>
                    <p className="text-slate-500 max-w-sm mx-auto">Your shift is complete. You earned ₹{barber.history.filter(s => s.endTime && isSameDay(s.endTime, Date.now())).reduce((a, b) => a + (b.totalAmount || 0) + ((b.tipAmount as number) || 0), 0).toLocaleString('en-IN')} today.</p>
                    <div className="mt-8">
                      <button onClick={() => setViewMode('history')} className="text-indigo-400 font-bold flex items-center gap-2 mx-auto hover:underline">
                        View Daily Summary <ArrowRightIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <HistoryView history={barber.history} employeeId={barber.currentUser?.id} />
            )}
          </>
        )}
      </main>

      {showCompletionMessage && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 bg-green-600 text-white px-6 py-3 sm:px-8 sm:py-4 rounded-full shadow-2xl flex items-center gap-3 z-50 animate-bounce w-[90%] sm:w-auto justify-center">
          <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
          <span className="font-bold text-sm sm:text-base">Session Completed & Recorded!</span>
        </div>
      )}

      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-slate-700 p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <LogOut className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Sign Out?</h3>
              <p className="text-slate-400 text-sm">Your current shift and history will be saved.</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmLogout}
                className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors shadow-lg"
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
