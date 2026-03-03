import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { Store, Employee, ActiveSession, CashRequest, CashOp } from '../../types';

interface LoadingState {
  stores: boolean;
  staff: boolean;
  history: boolean;
  cashRequests: boolean;
  cashOps: boolean;
  storeStatus: boolean;
}

interface ErrorState {
  stores: string | null;
  staff: string | null;
  history: string | null;
  cashRequests: string | null;
  cashOps: string | null;
  storeStatus: string | null;
}

interface DataState {
  stores: Store[];
  staff: Employee[];
  history: ActiveSession[];
  cashRequests: CashRequest[];
  cashOps: CashOp[];
  storeStatus: Record<string, boolean>;
  isLoading: LoadingState;
  errors: ErrorState;
}

interface DataContextType extends DataState {
  // Fetch methods
  fetchStores: () => Promise<void>;
  fetchStaff: (storeId?: string) => Promise<void>;
  fetchHistory: (employeeId?: string) => Promise<void>;
  fetchCashData: () => Promise<void>;
  fetchStoreStatus: () => Promise<void>;
  refreshAll: () => Promise<void>;

  // Store mutations
  addStore: (store: Omit<Store, 'id' | 'storeId'>) => Promise<Store | null>;
  updateStore: (store: Store) => Promise<Store | null>;
  deleteStore: (id: string) => Promise<boolean>;

  // Staff mutations
  addStaff: (staffData: any) => Promise<Employee | null>;
  updateStaff: (staffData: any) => Promise<boolean>;

  // Cash mutations
  addCashRequest: (request: Omit<CashRequest, 'id'>) => Promise<CashRequest | null>;
  processCashRequest: (id: string, status: 'APPROVED' | 'REJECTED', processedBy: string) => Promise<boolean>;
  addCashOp: (op: Omit<CashOp, 'id'>) => Promise<CashOp | null>;

  // History mutations
  addHistoryEntry: (session: ActiveSession) => Promise<boolean>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

const initialLoadingState: LoadingState = {
  stores: false,
  staff: false,
  history: false,
  cashRequests: false,
  cashOps: false,
  storeStatus: false
};

const initialErrorState: ErrorState = {
  stores: null,
  staff: null,
  history: null,
  cashRequests: null,
  cashOps: null,
  storeStatus: null
};

// Helper to extract data from API response (handles both old and new format)
const extractData = <T,>(response: any): T => {
  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }
  return response;
};

export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [stores, setStores] = useState<Store[]>([]);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [history, setHistory] = useState<ActiveSession[]>([]);
  const [cashRequests, setCashRequests] = useState<CashRequest[]>([]);
  const [cashOps, setCashOps] = useState<CashOp[]>([]);
  const [storeStatus, setStoreStatus] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState<LoadingState>(initialLoadingState);
  const [errors, setErrors] = useState<ErrorState>(initialErrorState);

  const setLoading = (key: keyof LoadingState, value: boolean) => {
    setIsLoading(prev => ({ ...prev, [key]: value }));
  };

  const setError = (key: keyof ErrorState, value: string | null) => {
    setErrors(prev => ({ ...prev, [key]: value }));
  };

  // Fetch stores
  const fetchStores = useCallback(async () => {
    setLoading('stores', true);
    setError('stores', null);
    try {
      const res = await fetch('/api/stores');
      if (!res.ok) throw new Error('Failed to fetch stores');
      const data = await res.json();
      setStores(extractData<Store[]>(data) || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch stores';
      setError('stores', message);
      console.error('Error fetching stores:', err);
    } finally {
      setLoading('stores', false);
    }
  }, []);

  // Fetch staff
  const fetchStaff = useCallback(async (storeId?: string) => {
    setLoading('staff', true);
    setError('staff', null);
    try {
      const url = storeId ? `/api/staff?storeId=${storeId}` : '/api/staff';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch staff');
      const data = await res.json();
      const staffData = extractData<any[]>(data) || [];

      // Transform to Employee format
      const employees: Employee[] = staffData.map((s: any) => ({
        id: s.id,
        staffId: s.id,
        name: s.displayName || `${s.firstName} ${s.lastName}`.trim(),
        role: s.designation || 'Staff',
        roles: s.designation ? [s.designation] : ['Staff'],
        avatar: s.profileImage || s.photoUrl,
        storeId: s.stores?.[0]?.storeId,
        stores: s.stores,
        ...s
      }));
      setStaff(employees);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch staff';
      setError('staff', message);
      console.error('Error fetching staff:', err);
    } finally {
      setLoading('staff', false);
    }
  }, []);

  // Fetch history
  const fetchHistory = useCallback(async (employeeId?: string) => {
    setLoading('history', true);
    setError('history', null);
    try {
      const url = employeeId ? `/api/service-history?employeeId=${employeeId}` : '/api/service-history';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch history');
      const data = await res.json();
      setHistory(extractData<ActiveSession[]>(data) || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch history';
      setError('history', message);
      console.error('Error fetching history:', err);
    } finally {
      setLoading('history', false);
    }
  }, []);

  // Fetch cash data
  const fetchCashData = useCallback(async () => {
    setLoading('cashRequests', true);
    setLoading('cashOps', true);
    setError('cashRequests', null);
    setError('cashOps', null);
    try {
      const [requestsRes, opsRes] = await Promise.all([
        fetch('/api/cash-requests'),
        fetch('/api/cash-ops')
      ]);

      if (requestsRes.ok) {
        const data = await requestsRes.json();
        setCashRequests(extractData<CashRequest[]>(data) || []);
      }
      if (opsRes.ok) {
        const data = await opsRes.json();
        setCashOps(extractData<CashOp[]>(data) || []);
      }
    } catch (err) {
      console.error('Error fetching cash data:', err);
    } finally {
      setLoading('cashRequests', false);
      setLoading('cashOps', false);
    }
  }, []);

  // Fetch store status
  const fetchStoreStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/store-operations/status');
      if (res.ok) {
        const data = await res.json();
        const statusData = extractData<any[]>(data) || [];
        const statusMap: Record<string, boolean> = {};
        statusData.forEach((s: any) => {
          statusMap[s.storeId] = s.isOpen === true;
        });
        setStoreStatus(statusMap);
      }
    } catch (err) {
      console.error('Error fetching store status:', err);
    }
  }, []);

  // Refresh all data
  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchStores(),
      fetchStaff(),
      fetchHistory(),
      fetchCashData(),
      fetchStoreStatus()
    ]);
  }, [fetchStores, fetchStaff, fetchHistory, fetchCashData, fetchStoreStatus]);

  // Store mutations
  const addStore = useCallback(async (storeData: Omit<Store, 'id' | 'storeId'>): Promise<Store | null> => {
    try {
      const res = await fetch('/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(storeData)
      });
      if (!res.ok) throw new Error('Failed to create store');
      const data = await res.json();
      const newStore = extractData<Store>(data);
      setStores(prev => [...prev, newStore]);
      return newStore;
    } catch (err) {
      console.error('Error creating store:', err);
      return null;
    }
  }, []);

  const updateStore = useCallback(async (store: Store): Promise<Store | null> => {
    try {
      const res = await fetch(`/api/stores/${store.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(store)
      });
      if (!res.ok) throw new Error('Failed to update store');
      const data = await res.json();
      const updatedStore = extractData<Store>(data);
      setStores(prev => prev.map(s => s.id === store.id ? updatedStore : s));
      return updatedStore;
    } catch (err) {
      console.error('Error updating store:', err);
      return null;
    }
  }, []);

  const deleteStore = useCallback(async (id: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/stores/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete store');
      setStores(prev => prev.filter(s => s.id !== id));
      return true;
    } catch (err) {
      console.error('Error deleting store:', err);
      return false;
    }
  }, []);

  // Staff mutations
  const addStaff = useCallback(async (staffData: any): Promise<Employee | null> => {
    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(staffData)
      });
      if (!res.ok) throw new Error('Failed to create staff');
      const data = await res.json();
      const newStaff = extractData<Employee>(data);
      await fetchStaff(); // Refresh to get full data
      return newStaff;
    } catch (err) {
      console.error('Error creating staff:', err);
      return null;
    }
  }, [fetchStaff]);

  const updateStaff = useCallback(async (staffData: any): Promise<boolean> => {
    try {
      const res = await fetch(`/api/staff/${staffData.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(staffData)
      });
      if (!res.ok) throw new Error('Failed to update staff');
      await fetchStaff(); // Refresh to get full data
      return true;
    } catch (err) {
      console.error('Error updating staff:', err);
      return false;
    }
  }, [fetchStaff]);

  // Cash mutations
  const addCashRequest = useCallback(async (request: Omit<CashRequest, 'id'>): Promise<CashRequest | null> => {
    try {
      const res = await fetch('/api/cash-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request)
      });
      if (!res.ok) throw new Error('Failed to create cash request');
      const data = await res.json();
      const newRequest = extractData<CashRequest>(data);
      setCashRequests(prev => [...prev, newRequest]);
      return newRequest;
    } catch (err) {
      console.error('Error creating cash request:', err);
      return null;
    }
  }, []);

  const processCashRequest = useCallback(async (
    id: string,
    status: 'APPROVED' | 'REJECTED',
    processedBy: string
  ): Promise<boolean> => {
    try {
      const res = await fetch(`/api/cash-requests/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, processedBy })
      });
      if (!res.ok) throw new Error('Failed to process cash request');
      setCashRequests(prev => prev.map(r =>
        r.id === id ? { ...r, status, processedBy } : r
      ));
      return true;
    } catch (err) {
      console.error('Error processing cash request:', err);
      return false;
    }
  }, []);

  const addCashOp = useCallback(async (op: Omit<CashOp, 'id'>): Promise<CashOp | null> => {
    try {
      const res = await fetch('/api/cash-ops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(op)
      });
      if (!res.ok) throw new Error('Failed to create cash operation');
      const data = await res.json();
      const newOp = extractData<CashOp>(data);
      setCashOps(prev => [...prev, newOp]);
      return newOp;
    } catch (err) {
      console.error('Error creating cash operation:', err);
      return null;
    }
  }, []);

  // History mutations
  const addHistoryEntry = useCallback(async (session: ActiveSession): Promise<boolean> => {
    try {
      const res = await fetch('/api/service-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: session.client?.id,
          clientName: session.client?.name,
          clientPhone: session.client?.phone,
          clientEmail: session.client?.email,
          services: session.services,
          startTime: session.startTime,
          endTime: session.endTime || Date.now(),
          totalAmount: session.totalAmount,
          tipAmount: session.tipAmount || 0,
          paymentMethod: session.paymentMethod,
          sessionType: session.type,
          storeId: session.storeId,
          employeeId: session.employeeId,
          employeeName: session.employeeName,
          splitPayments: session.splitPayments,
          appointmentId: session.appointmentId // Link to appointment
        })
      });
      if (!res.ok) throw new Error('Failed to save session');
      setHistory(prev => [session, ...prev]);
      return true;
    } catch (err) {
      console.error('Error saving session:', err);
      return false;
    }
  }, []);

  // Initial data fetch
  useEffect(() => {
    fetchStores();
    fetchStaff();
    fetchCashData();
  }, []);

  // Poll store status
  useEffect(() => {
    fetchStoreStatus();
    const interval = setInterval(fetchStoreStatus, 60000);
    return () => clearInterval(interval);
  }, [fetchStoreStatus]);

  return (
    <DataContext.Provider value={{
      stores,
      staff,
      history,
      cashRequests,
      cashOps,
      storeStatus,
      isLoading,
      errors,
      fetchStores,
      fetchStaff,
      fetchHistory,
      fetchCashData,
      fetchStoreStatus,
      refreshAll,
      addStore,
      updateStore,
      deleteStore,
      addStaff,
      updateStaff,
      addCashRequest,
      processCashRequest,
      addCashOp,
      addHistoryEntry
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within DataProvider');
  }
  return context;
};
