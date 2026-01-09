import { useMemo } from 'react';
import { Employee } from '../../types';

interface UseRoleBasedFilteringOptions<T> {
  currentUser?: Employee | null;
  data: T[];
  storeIdField?: keyof T;
  employeeIdField?: keyof T;
}

interface UseRoleBasedFilteringReturn<T> {
  isOwner: boolean;
  isManager: boolean;
  isSuperAdmin: boolean;
  isManagementRole: boolean;
  filteredData: T[];
  canViewAll: boolean;
  canViewStore: boolean;
  canManageStaff: boolean;
  canManageCash: boolean;
  currentStoreId: string | undefined;
}

/**
 * Hook for filtering data based on user role
 * Provides role checks and automatically filters data based on permissions
 *
 * - SuperAdmin/Owner: Can see all data
 * - Manager: Can see data for their store
 * - Staff (Barber): Can only see their own data
 */
export function useRoleBasedFiltering<T extends Record<string, any>>({
  currentUser,
  data,
  storeIdField = 'storeId' as keyof T,
  employeeIdField = 'employeeId' as keyof T
}: UseRoleBasedFilteringOptions<T>): UseRoleBasedFilteringReturn<T> {

  const isSuperAdmin = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'SuperAdmin' ||
           currentUser.roles?.includes('SuperAdmin') ||
           false;
  }, [currentUser]);

  const isOwner = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'Owner' ||
           currentUser.roles?.includes('Owner') ||
           false;
  }, [currentUser]);

  const isManager = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'Manager' ||
           currentUser.roles?.includes('Manager') ||
           false;
  }, [currentUser]);

  const isManagementRole = isOwner || isManager || isSuperAdmin;
  const canViewAll = isSuperAdmin || isOwner;
  const canViewStore = isOwner || isManager;
  const canManageStaff = isOwner || isManager;
  const canManageCash = isOwner || isManager;

  const currentStoreId = currentUser?.storeId;

  const filteredData = useMemo(() => {
    if (!currentUser || !data) return data || [];

    // SuperAdmin and Owner can see everything
    if (isSuperAdmin || isOwner) {
      return data;
    }

    // Manager can see their store's data
    if (isManager && currentStoreId) {
      return data.filter((item) => {
        const itemStoreId = item[storeIdField];
        return itemStoreId === currentStoreId;
      });
    }

    // Regular staff can only see their own data
    const userId = currentUser.id;
    if (userId) {
      return data.filter((item) => {
        const itemEmployeeId = item[employeeIdField];
        return itemEmployeeId === userId;
      });
    }

    return data;
  }, [
    data,
    currentUser,
    isOwner,
    isManager,
    isSuperAdmin,
    currentStoreId,
    storeIdField,
    employeeIdField
  ]);

  return {
    isOwner,
    isManager,
    isSuperAdmin,
    isManagementRole,
    filteredData,
    canViewAll,
    canViewStore,
    canManageStaff,
    canManageCash,
    currentStoreId
  };
}

export default useRoleBasedFiltering;
