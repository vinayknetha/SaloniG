import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { StoreAssignment } from '../types';
import { MapPin, RefreshCw, AlertTriangle, CheckCircle, Loader2, ChevronDown, Navigation } from 'lucide-react';
import { useToast } from '../src/contexts';

interface StoreSwitcherProps {
  staffId: string;
  currentWorkingStoreId: string;
  currentWorkingStoreName: string;
  stores: StoreAssignment[];
  hasActiveSession: boolean;
  onSwitchComplete?: (newStoreId: string, newStoreName: string) => void;
  disabled?: boolean;
}

interface SwitchResult {
  switchId: string;
  clockId: string;
  fromStoreId: string;
  fromStoreName: string;
  toStoreId: string;
  toStoreName: string;
  switchedAt: number;
}

export const StoreSwitcher: React.FC<StoreSwitcherProps> = ({
  staffId,
  currentWorkingStoreId,
  currentWorkingStoreName,
  stores,
  hasActiveSession,
  onSwitchComplete,
  disabled = false
}) => {
  const { t } = useTranslation(['dashboard', 'common', 'toasts']);
  const toast = useToast();
  
  const [isOpen, setIsOpen] = useState(false);
  const [isSwitching, setSwitching] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  // Filter out current store from available stores
  const availableStores = stores.filter(s => s.storeId !== currentWorkingStoreId);

  // Don't render if only assigned to one store
  if (stores.length <= 1) {
    return null;
  }

  const getCurrentLocation = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by this browser'));
        return;
      }
      
      navigator.geolocation.getCurrentPosition(
        resolve,
        (error) => {
          switch (error.code) {
            case error.PERMISSION_DENIED:
              reject(new Error('Location access denied. Please enable location permissions.'));
              break;
            case error.POSITION_UNAVAILABLE:
              reject(new Error('Location unavailable. Please try again.'));
              break;
            case error.TIMEOUT:
              reject(new Error('Location request timed out. Please try again.'));
              break;
            default:
              reject(new Error('Failed to get location'));
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        }
      );
    });
  };

  const handleStoreSwitch = useCallback(async (targetStoreId: string) => {
    if (hasActiveSession) {
      toast.error(
        t('storeSwitch.cannotSwitch', 'Cannot Switch Store'),
        t('storeSwitch.completeSessionFirst', 'Please complete your current service session before switching stores.')
      );
      return;
    }

    if (targetStoreId === currentWorkingStoreId) {
      return;
    }

    setSelectedStoreId(targetStoreId);
    setLocationError(null);
    setSwitching(true);
    setIsGettingLocation(true);

    try {
      // Get current location for geofence validation
      const position = await getCurrentLocation();
      setIsGettingLocation(false);

      const response = await fetch('/api/clock/switch-store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId,
          targetStoreId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to switch store');
      }

      const result: SwitchResult = data.data || data;
      
      toast.success(
        t('storeSwitch.switched', 'Store Switched'),
        t('storeSwitch.nowWorkingAt', 'You are now working at {{storeName}}', { storeName: result.toStoreName })
      );

      setIsOpen(false);
      onSwitchComplete?.(result.toStoreId, result.toStoreName);
    } catch (error: any) {
      console.error('Store switch error:', error);
      setLocationError(error.message);
      toast.error(
        t('storeSwitch.switchFailed', 'Switch Failed'),
        error.message
      );
    } finally {
      setSwitching(false);
      setIsGettingLocation(false);
      setSelectedStoreId(null);
    }
  }, [staffId, currentWorkingStoreId, hasActiveSession, onSwitchComplete, toast, t]);

  const getAssignmentBadge = (type: StoreAssignment['assignmentType']) => {
    switch (type) {
      case 'primary':
        return <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">Primary</span>;
      case 'secondary':
        return <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">Secondary</span>;
      case 'floating':
        return <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">Floating</span>;
      case 'temporary':
        return <span className="text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded">Temporary</span>;
      default:
        return null;
    }
  };

  return (
    <div className="relative">
      {/* Current Store Display & Toggle */}
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled || isSwitching}
        className={`
          flex items-center gap-2 px-3 py-2 rounded-lg border transition-all w-full
          ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white hover:bg-gray-50 cursor-pointer'}
          ${isOpen ? 'border-indigo-500 ring-2 ring-indigo-100' : 'border-gray-200'}
        `}
      >
        <MapPin className="w-4 h-4 text-indigo-600 flex-shrink-0" />
        <div className="flex-1 text-left min-w-0">
          <div className="text-xs text-gray-500">{t('storeSwitch.workingAt', 'Working at')}</div>
          <div className="font-medium text-gray-900 truncate">{currentWorkingStoreName}</div>
        </div>
        {availableStores.length > 0 && !disabled && (
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && availableStores.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
          <div className="px-3 py-2 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <RefreshCw className="w-4 h-4" />
              <span>{t('storeSwitch.switchTo', 'Switch to')}</span>
            </div>
          </div>

          {/* Active Session Warning */}
          {hasActiveSession && (
            <div className="px-3 py-2 bg-yellow-50 border-b border-yellow-100">
              <div className="flex items-center gap-2 text-sm text-yellow-700">
                <AlertTriangle className="w-4 h-4" />
                <span>{t('storeSwitch.completeServiceFirst', 'Complete current service first')}</span>
              </div>
            </div>
          )}

          {/* Location Error */}
          {locationError && (
            <div className="px-3 py-2 bg-red-50 border-b border-red-100">
              <div className="flex items-center gap-2 text-sm text-red-700">
                <AlertTriangle className="w-4 h-4" />
                <span>{locationError}</span>
              </div>
            </div>
          )}

          {/* Store List */}
          <div className="max-h-60 overflow-y-auto">
            {availableStores.map((store) => (
              <button
                key={store.storeId}
                onClick={() => handleStoreSwitch(store.storeId)}
                disabled={hasActiveSession || isSwitching}
                className={`
                  w-full px-3 py-3 flex items-center gap-3 text-left transition-colors
                  ${hasActiveSession ? 'opacity-50 cursor-not-allowed' : 'hover:bg-indigo-50'}
                  ${selectedStoreId === store.storeId ? 'bg-indigo-50' : ''}
                `}
              >
                {isSwitching && selectedStoreId === store.storeId ? (
                  <div className="w-5 h-5 flex items-center justify-center">
                    {isGettingLocation ? (
                      <Navigation className="w-4 h-4 text-indigo-600 animate-pulse" />
                    ) : (
                      <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                    )}
                  </div>
                ) : (
                  <div className="w-5 h-5 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-gray-300"></div>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-gray-900 truncate">{store.storeName}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    {getAssignmentBadge(store.assignmentType)}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Geofence Info */}
          <div className="px-3 py-2 border-t border-gray-100 bg-gray-50">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <MapPin className="w-3 h-3" />
              <span>{t('storeSwitch.mustBeNearStore', 'You must be near the store to switch')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Backdrop to close dropdown */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};
