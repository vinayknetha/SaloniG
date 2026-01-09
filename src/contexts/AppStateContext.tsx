import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { BarberStatus, ActiveSession, Client, Service } from '../../types';

export type ViewMode = 'dashboard' | 'history' | 'stores' | 'staff' | 'cash' | 'appointments' | 'storeOpen';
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
}

interface AppStateContextType extends AppState {
  // Mode setters
  setAppMode: (mode: AppMode) => void;
  setViewMode: (mode: ViewMode) => void;

  // Clock management
  clockIn: () => void;
  clockOut: () => void;
  toggleBreak: () => void;
  canClockIn: () => boolean;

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
  const isSameDay = (timestamp1: number, timestamp2: number): boolean => {
    const d1 = new Date(timestamp1);
    const d2 = new Date(timestamp2);
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  };

  const canClockIn = useCallback((): boolean => {
    if (state.lastShiftCompletionTime && isSameDay(state.lastShiftCompletionTime, Date.now())) {
      return false;
    }
    return state.barberStatus === BarberStatus.IDLE;
  }, [state.lastShiftCompletionTime, state.barberStatus]);

  // Clock management
  const clockIn = useCallback(() => {
    setState(prev => ({
      ...prev,
      barberStatus: BarberStatus.CLOCKED_IN,
      shiftStartTime: prev.shiftStartTime || Date.now(),
      lastClockIn: Date.now()
    }));
  }, []);

  const clockOut = useCallback(() => {
    setState(prev => ({
      ...prev,
      barberStatus: BarberStatus.IDLE,
      lastShiftCompletionTime: Date.now(),
      shiftStartTime: undefined,
      totalBreakTime: 0,
      breakStartTime: undefined,
      lastClockIn: undefined
    }));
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
    const session: ActiveSession = {
      id: `session_${Date.now()}`,
      client,
      services: services || [],
      startTime: Date.now(),
      totalAmount: 0,
      type: 'walk-in'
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
