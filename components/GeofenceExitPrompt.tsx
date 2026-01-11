import React, { useState, useEffect } from 'react';
import { MapPin, Coffee, AlertTriangle, X, Navigation, Clock } from 'lucide-react';
import { GeofenceStatus } from '../types';

interface GeofenceExitPromptProps {
  isVisible: boolean;
  geofenceStatus: GeofenceStatus | null;
  storeName: string;
  onTakeBreak: () => void;
  onDeclineBreak: () => void;
  onDismiss: () => void;
}

export const GeofenceExitPrompt: React.FC<GeofenceExitPromptProps> = ({
  isVisible,
  geofenceStatus,
  storeName,
  onTakeBreak,
  onDeclineBreak,
  onDismiss
}) => {
  const [countdown, setCountdown] = useState(30);
  const [isLogging, setIsLogging] = useState(false);

  // Auto-log anomaly if no response within 30 seconds
  useEffect(() => {
    if (!isVisible) {
      setCountdown(30);
      return;
    }

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Auto-decline after countdown
          handleDeclineBreak();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isVisible]);

  const handleTakeBreak = () => {
    onTakeBreak();
  };

  const handleDeclineBreak = async () => {
    setIsLogging(true);
    await onDeclineBreak();
    setIsLogging(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
      <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-md border border-orange-500/50 shadow-xl shadow-orange-500/20 animate-in zoom-in-95 duration-200">
        {/* Warning Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-orange-500/20 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Location Alert</h3>
              <p className="text-orange-400 text-sm">Outside store area</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-orange-400">{countdown}s</div>
            <p className="text-xs text-slate-500">Auto-log</p>
          </div>
        </div>

        {/* Location Info */}
        <div className="bg-slate-900/70 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-2 text-slate-400 mb-3">
            <MapPin className="w-4 h-4" />
            <span className="text-sm">You are not at {storeName}</span>
          </div>

          {geofenceStatus && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Navigation className="w-5 h-5 text-orange-400" />
                <span className="text-white font-bold">
                  {Math.round(geofenceStatus.distanceFromStoreMeters)}m away
                </span>
              </div>
              <div className="text-slate-500 text-sm">
                Geofence: {geofenceStatus.geofenceRadiusMeters}m
              </div>
            </div>
          )}
        </div>

        {/* Question */}
        <p className="text-white text-center mb-6">
          As you are not at the store location, would you like to take a break?
        </p>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleDeclineBreak}
            disabled={isLogging}
            className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <X className="w-5 h-5" />
            No
          </button>
          <button
            onClick={handleTakeBreak}
            disabled={isLogging}
            className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Coffee className="w-5 h-5" />
            Yes, Take Break
          </button>
        </div>

        {/* Warning Note */}
        <p className="text-xs text-slate-500 text-center mt-4">
          Declining will log this as a location anomaly for review
        </p>
      </div>
    </div>
  );
};

// Hook to manage geofence exit prompts
export function useGeofenceExitMonitor(options: {
  staffId: string;
  storeId: string;
  isOnBreak: boolean;
  isClockedIn: boolean;
  geofenceStatus: GeofenceStatus | null;
  onTakeBreak: () => void;
}) {
  const { staffId, storeId, isOnBreak, isClockedIn, geofenceStatus, onTakeBreak } = options;
  const [showPrompt, setShowPrompt] = useState(false);
  const [lastPromptTime, setLastPromptTime] = useState<number>(0);
  const PROMPT_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes cooldown between prompts

  useEffect(() => {
    // Only monitor if clocked in and not on break
    if (!isClockedIn || isOnBreak || !geofenceStatus) {
      setShowPrompt(false);
      return;
    }

    // Check if outside geofence
    if (!geofenceStatus.isWithinGeofence) {
      const now = Date.now();
      // Check cooldown to avoid spamming
      if (now - lastPromptTime > PROMPT_COOLDOWN_MS) {
        setShowPrompt(true);
        setLastPromptTime(now);
      }
    } else {
      setShowPrompt(false);
    }
  }, [isClockedIn, isOnBreak, geofenceStatus, lastPromptTime]);

  const handleTakeBreak = () => {
    setShowPrompt(false);
    onTakeBreak();
  };

  const handleDeclineBreak = async () => {
    // Log the anomaly
    try {
      await fetch('/api/tracking/anomaly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId,
          storeId,
          anomalyType: 'geofence_exit_no_break',
          latitude: geofenceStatus?.storeLocation?.latitude,
          longitude: geofenceStatus?.storeLocation?.longitude,
          distanceFromStoreMeters: geofenceStatus?.distanceFromStoreMeters,
          breakOffered: true,
          breakDeclined: true,
          employeeResponse: 'declined_break'
        })
      });
    } catch (error) {
      console.error('Failed to log tracking anomaly:', error);
    }
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
  };

  return {
    showPrompt,
    handleTakeBreak,
    handleDeclineBreak,
    handleDismiss
  };
}
