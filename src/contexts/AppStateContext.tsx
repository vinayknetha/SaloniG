import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { BarberStatus, ActiveSession, Client, Service, SessionService, ServiceStatus, SessionType } from '../../types';
import { isSameDay } from '../../utils/date';

export type ViewMode = 'dashboard' | 'history' | 'stores' | 'staff' | 'cash' | 'appointments' | 'storeOpen' | 'earnings';
export type AppMode = 'staff' | 'client';

interface AppState {
  appMode: AppMode;
  viewMode: ViewMode;
  barberStatus: BarberStatus;
  shiftStartTime?: number;
  lastClockIn?: number;
  totalBreakTime: number;
  breakStartTime?: number;
  lastShiftCompletionTime?: number;
  activeSession?: ActiveSession;
  selectedClient?: Client;
  incomingSessions: ActiveSession[];
  // New fields for shift persistence
  activeClockId?: string;
  activeStoreId?: string;
}

interface AppStateContextType extends AppState {
  // Mode setters
  setAppMode: (mode: AppMode) => void;
  setViewMode: (mode: ViewMode) => void;

  // Clock management
  clockIn: (staffId: string, storeId: string) => Promise<boolean>;
  clockOut: (staffId: string) => Promise<boolean>;
  toggleBreak: () => void;
  canClockIn: () => boolean;
  restoreShift: (staffId: string) => Promise<boolean>;

  // Session management
  startSession: (client: Client, services?: Service[]) => void;
  updateSession: (session: ActiveSession) => void;
  endSession: () => void;
  setSelectedClient: (client: Client | undefined) => void;

  // Incoming sessions (for managers/owners)
  addIncomingSession: (session: ActiveSession) => void;
  acceptIncomingSession: (sessionId: string) => ActiveSession | undefined;
  removeIncomingSession: (sessionId: string) => void;

  // Reset state
  resetAppState: () => void;
}

const AppStateContext = createContext<AppStateContextType | undefined>(undefined);

const initialState: AppState = {
  appMode: 'staff',
  viewMode: 'dashboard',
  barberStatus: BarberStatus.IDLE,
  totalBreakTime: 0,
  incomingSessions: []
};

export const AppStateProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(initialState);

  // Mode setters
  const setAppMode = useCallback((mode: AppMode) => {
    setState(prev => ({ ...prev, appMode: mode }));
  }, []);

  const setViewMode = useCallback((mode: ViewMode) => {
    setState(prev => ({ ...prev, viewMode: mode }));
  }, []);

  // Check if user already completed a shift today
  const canClockIn = useCallback((): boolean => {
    if (state.lastShiftCompletionTime && isSameDay(state.lastShiftCompletionTime, Date.now())) {
      return false;
    }
    return state.barberStatus === BarberStatus.IDLE;
  }, [state.lastShiftCompletionTime, state.barberStatus]);

  // Clock management - now with API persistence
  const clockIn = useCallback(async (staffId: string, storeId: string): Promise<boolean> => {
    try {
      const response = await fetch('/api/clock/in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId, storeId, method: 'app' })
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('Clock in failed:', error);
        return false;
      }

      const result = await response.json();
      const clockData = result.data;

      setState(prev => ({
        ...prev,
        barberStatus: BarberStatus.CLOCKED_IN,
        shiftStartTime: clockData.clockInTime,
        lastClockIn: clockData.clockInTime,
        activeClockId: clockData.clockId,
        activeStoreId: storeId,
        totalBreakTime: 0,
        breakStartTime: undefined
      }));

      return true;
    } catch (error) {
      console.error('Clock in error:', error);
      return false;
    }
  }, []);

  const clockOut = useCallback(async (staffId: string): Promise<boolean> => {
    try {
      // Calculate break hours in decimal
      const breakHoursDecimal = state.totalBreakTime / (1000 * 60 * 60);

      const response = await fetch('/api/clock/out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId,
          clockId: state.activeClockId,
          method: 'app',
          breakHours: breakHoursDecimal
        })
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('Clock out failed:', error);
        return false;
      }

      setState(prev => ({
        ...prev,
        barberStatus: BarberStatus.IDLE,
        lastShiftCompletionTime: Date.now(),
        shiftStartTime: undefined,
        totalBreakTime: 0,
        breakStartTime: undefined,
        lastClockIn: undefined,
        activeClockId: undefined,
        activeStoreId: undefined
      }));

      return true;
    } catch (error) {
      console.error('Clock out error:', error);
      return false;
    }
  }, [state.totalBreakTime, state.activeClockId]);

  // Restore shift from database (called after login)
  const restoreShift = useCallback(async (staffId: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/clock/status/${staffId}`);

      if (!response.ok) {
        console.error('Failed to fetch clock status');
        return false;
      }

      const result = await response.json();
      const activeShift = result.data?.activeShift;

      if (!activeShift) {
        // No active shift found, that's fine
        return false;
      }

      // Restore the shift state
      const breakHoursMs = (activeShift.breakHours || 0) * 60 * 60 * 1000;

      setState(prev => ({
        ...prev,
        barberStatus: BarberStatus.CLOCKED_IN,
        shiftStartTime: activeShift.clockInTime,
        lastClockIn: activeShift.clockInTime,
        activeClockId: activeShift.clockId,
        activeStoreId: activeShift.storeId,
        totalBreakTime: breakHoursMs,
        breakStartTime: undefined
      }));

      console.log('Shift restored:', activeShift);
      return true;
    } catch (error) {
      console.error('Restore shift error:', error);
      return false;
    }
  }, []);

  const toggleBreak = useCallback(() => {
    setState(prev => {
      if (prev.barberStatus === BarberStatus.ON_BREAK) {
        // Coming back from break
        const breakDuration = prev.breakStartTime ? Date.now() - prev.breakStartTime : 0;
        return {
          ...prev,
          barberStatus: BarberStatus.CLOCKED_IN,
          totalBreakTime: prev.totalBreakTime + breakDuration,
          breakStartTime: undefined
        };
      }
      // Going on break
      return {
        ...prev,
        barberStatus: BarberStatus.ON_BREAK,
        breakStartTime: Date.now()
      };
    });
  }, []);

  // Session management
  const startSession = useCallback((client: Client, services?: Service[]) => {
    const sessionServices: SessionService[] = (services || []).map(s => ({
      ...s,
      status: ServiceStatus.PENDING
    }));
    const session: ActiveSession = {
      id: `session_${Date.now()}`,
      clientId: client.id,
      client,
      services: sessionServices,
      startTime: Date.now(),
      totalAmount: 0,
      type: SessionType.WALK_IN
    };
    setState(prev => ({
      ...prev,
      activeSession: session,
      selectedClient: client
    }));
  }, []);

  const updateSession = useCallback((session: ActiveSession) => {
    setState(prev => ({ ...prev, activeSession: session }));
  }, []);

  const endSession = useCallback(() => {
    setState(prev => ({
      ...prev,
      activeSession: undefined,
      selectedClient: undefined
    }));
  }, []);

  const setSelectedClient = useCallback((client: Client | undefined) => {
    setState(prev => ({ ...prev, selectedClient: client }));
  }, []);

  // Incoming sessions management
  const addIncomingSession = useCallback((session: ActiveSession) => {
    setState(prev => ({
      ...prev,
      incomingSessions: [...prev.incomingSessions, session]
    }));
  }, []);

  const acceptIncomingSession = useCallback((sessionId: string): ActiveSession | undefined => {
    let accepted: ActiveSession | undefined;
    setState(prev => {
      const session = prev.incomingSessions.find(s => s.id === sessionId);
      if (!session) return prev;
      accepted = session;
      return {
        ...prev,
        incomingSessions: prev.incomingSessions.filter(s => s.id !== sessionId),
        activeSession: { ...session, startTime: Date.now() },
        selectedClient: session.client
      };
    });
    return accepted;
  }, []);

  const removeIncomingSession = useCallback((sessionId: string) => {
    setState(prev => ({
      ...prev,
      incomingSessions: prev.incomingSessions.filter(s => s.id !== sessionId)
    }));
  }, []);

  // Reset state
  const resetAppState = useCallback(() => {
    setState(initialState);
  }, []);

  return (
    <AppStateContext.Provider value={{
      ...state,
      setAppMode,
      setViewMode,
      clockIn,
      clockOut,
      toggleBreak,
      canClockIn,
      restoreShift,
      startSession,
      updateSession,
      endSession,
      setSelectedClient,
      addIncomingSession,
      acceptIncomingSession,
      removeIncomingSession,
      resetAppState
    }}>
      {children}
    </AppStateContext.Provider>
  );
};

export const useAppState = () => {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return context;
};
