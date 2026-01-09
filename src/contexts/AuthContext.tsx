import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Employee } from '../../types';

interface AuthState {
  isLoggedIn: boolean;
  currentUser: Employee | null;
  activeRole: string | null;
}

interface AuthContextType extends AuthState {
  login: (employee: Employee) => void;
  logout: () => void;
  switchRole: (role: string) => void;
  updateUser: (updates: Partial<Employee>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const initialState: AuthState = {
  isLoggedIn: false,
  currentUser: null,
  activeRole: null
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<AuthState>(initialState);

  const login = useCallback((employee: Employee) => {
    const activeRole = employee.role || employee.roles?.[0] || 'Barber';

    // Resolve store assignment from stores array if storeId not directly set
    let assignedStoreId = employee.storeId;
    if (!assignedStoreId && employee.stores?.length) {
      const primary = employee.stores.find(s => s.assignmentType === 'primary');
      assignedStoreId = primary?.storeId || employee.stores[0].storeId;
    }

    setAuthState({
      isLoggedIn: true,
      currentUser: {
        ...employee,
        role: activeRole,
        storeId: assignedStoreId
      },
      activeRole
    });
  }, []);

  const logout = useCallback(() => {
    setAuthState(initialState);
  }, []);

  const switchRole = useCallback((role: string) => {
    setAuthState(prev => {
      if (!prev.currentUser) return prev;
      return {
        ...prev,
        activeRole: role,
        currentUser: {
          ...prev.currentUser,
          role
        }
      };
    });
  }, []);

  const updateUser = useCallback((updates: Partial<Employee>) => {
    setAuthState(prev => {
      if (!prev.currentUser) return prev;
      return {
        ...prev,
        currentUser: {
          ...prev.currentUser,
          ...updates
        }
      };
    });
  }, []);

  return (
    <AuthContext.Provider value={{
      ...authState,
      login,
      logout,
      switchRole,
      updateUser
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
