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
  isAccountant: boolean;
  isShopIncharge: boolean;
  isManagementRole: boolean;
  filteredData: T[];
  canViewAll: boolean;
  canViewStore: boolean;
  canManageStaff: boolean;
  canManageCash: boolean;
  canViewOpeningCash: boolean;
  canConfirmClosing: boolean;
  canApproveAdvances: boolean;
  canViewAllStores: boolean;
  canApplyDiscounts: boolean;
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

  const isAccountant = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'Accountant' ||
           currentUser.roles?.includes('Accountant') ||
           false;
  }, [currentUser]);

  const isShopIncharge = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.role === 'ShopIncharge' ||
           currentUser.roles?.includes('ShopIncharge') ||
           false;
  }, [currentUser]);

  const isManagementRole = isOwner || isManager || isSuperAdmin || isShopIncharge;
  const canViewAll = isSuperAdmin || isOwner;
  const canViewStore = isOwner || isManager || isShopIncharge;
  const canManageStaff = isOwner || isManager || isShopIncharge;
  const canManageCash = isOwner || isManager || isShopIncharge;

  // New permissions for POS & Cash Management
  const canViewOpeningCash = useMemo(() => {
    // Explicitly check for the permission from the user object first (set by server)
    if (currentUser?.canViewOpeningCash !== undefined) return currentUser.canViewOpeningCash;
    // Fallback to role-based check
    return isOwner || isManager || isAccountant || isShopIncharge;
  }, [currentUser, isOwner, isManager, isAccountant, isShopIncharge]);

  const canConfirmClosing = useMemo(() => {
    if (currentUser?.canConfirmClosing !== undefined) return currentUser.canConfirmClosing;
    return isOwner || isManager || isAccountant || isShopIncharge;
  }, [currentUser, isOwner, isManager, isAccountant, isShopIncharge]);

  const canApproveAdvances = useMemo(() => {
    if (currentUser?.canApproveAdvances !== undefined) return currentUser.canApproveAdvances;
    return isOwner || isManager || isShopIncharge; // Accountant cannot approve advances
  }, [currentUser, isOwner, isManager, isShopIncharge]);

  const canViewAllStores = useMemo(() => {
    if (currentUser?.canViewAllStores !== undefined) return currentUser.canViewAllStores;
    return isOwner || isSuperAdmin || isAccountant;
  }, [currentUser, isOwner, isSuperAdmin, isAccountant]);

  // Only Owner and Manager can apply discounts to locked bills
  const canApplyDiscounts = isOwner || isManager;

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
    isAccountant,
    isShopIncharge,
    isManagementRole,
    filteredData,
    canViewAll,
    canViewStore,
    canManageStaff,
    canManageCash,
    canViewOpeningCash,
    canConfirmClosing,
    canApproveAdvances,
    canViewAllStores,
    canApplyDiscounts,
    currentStoreId
  };
}

export default useRoleBasedFiltering;
