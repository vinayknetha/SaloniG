import React, { useState, useEffect } from 'react';
import { Clock, AlertTriangle, X, DoorClosed } from 'lucide-react';
import { useTimezone } from '../src/hooks';

interface StoreClosingBannerProps {
  storeName: string;
  closingTime: string;
  storeId: string;
  onCloseStore: () => void;
  onDismiss?: () => void;
}

export const StoreClosingBanner: React.FC<StoreClosingBannerProps> = ({
  storeName,
  closingTime,
  storeId,
  onCloseStore,
  onDismiss
}) => {
  const [minutesRemaining, setMinutesRemaining] = useState<number | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const { tz } = useTimezone(storeId);

  useEffect(() => {
    const calculateMinutesRemaining = () => {
      if (!closingTime) return null;

      // Use store timezone
      const now = new Date();
      const istFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false
      });
      const parts = istFormatter.formatToParts(now);
      const currentHours = parseInt(parts.find(p => p.type === 'hour')!.value);
      const currentMinutes = parseInt(parts.find(p => p.type === 'minute')!.value);

      const [closeHours, closeMinutes] = closingTime.split(':').map(Number);

      const currentTotalMinutes = currentHours * 60 + currentMinutes;
      const closeTotalMinutes = closeHours * 60 + closeMinutes;

      return closeTotalMinutes - currentTotalMinutes;
    };

    // Initial calculation
    setMinutesRemaining(calculateMinutesRemaining());

    // Update every 30 seconds
    const interval = setInterval(() => {
      setMinutesRemaining(calculateMinutesRemaining());
    }, 30000);

    return () => clearInterval(interval);
  }, [closingTime, tz]);

  const handleDismiss = () => {
    setIsDismissed(true);
    onDismiss?.();
  };

  // Don't show if dismissed or no minutes remaining
  if (isDismissed || minutesRemaining === null) return null;

  // Don't show if more than 15 minutes remaining
  if (minutesRemaining > 15) return null;

  // Determine urgency level
  const isUrgent = minutesRemaining <= 5;
  const isPastClosing = minutesRemaining <= 0;

  // Different styles based on urgency
  const bannerStyles = isPastClosing
    ? 'bg-red-900/80 border-red-500/50'
    : isUrgent
    ? 'bg-amber-900/80 border-amber-500/50 animate-pulse'
    : 'bg-amber-800/60 border-amber-500/30';

  const iconStyles = isPastClosing
    ? 'text-red-400'
    : isUrgent
    ? 'text-amber-400'
    : 'text-amber-300';

  const formatTimeRemaining = () => {
    if (isPastClosing) {
      const minutesPast = Math.abs(minutesRemaining);
      return `${minutesPast} min past closing`;
    }
    if (minutesRemaining === 1) {
      return '1 minute';
    }
    return `${minutesRemaining} minutes`;
  };

  return (
    <div className={`rounded-xl border-2 p-4 mb-4 ${bannerStyles}`}>
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg ${isPastClosing ? 'bg-red-500/20' : 'bg-amber-500/20'}`}>
          {isPastClosing ? (
            <AlertTriangle className={`w-5 h-5 ${iconStyles}`} />
          ) : (
            <Clock className={`w-5 h-5 ${iconStyles}`} />
          )}
        </div>

        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h4 className={`font-bold ${isPastClosing ? 'text-red-300' : 'text-amber-200'}`}>
              {isPastClosing ? 'Store Closing Overdue!' : 'Store Closing Soon'}
            </h4>
            {!isPastClosing && onDismiss && (
              <button
                onClick={handleDismiss}
                className="p-1 hover:bg-slate-700/50 rounded-lg transition-colors"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            )}
          </div>

          <p className={`text-sm mt-1 ${isPastClosing ? 'text-red-200/80' : 'text-amber-200/80'}`}>
            {isPastClosing ? (
              <>
                <strong>{storeName}</strong> was scheduled to close at <strong>{closingTime}</strong>.
                It has been <strong>{formatTimeRemaining()}</strong>. Please close the store now.
              </>
            ) : (
              <>
                <strong>{storeName}</strong> closes at <strong>{closingTime}</strong> ({formatTimeRemaining()} remaining).
                Please complete pending tasks and close the store.
              </>
            )}
          </p>

          <div className="mt-3 flex gap-2">
            <button
              onClick={onCloseStore}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-all ${
                isPastClosing
                  ? 'bg-red-500 hover:bg-red-600 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-900'
              }`}
            >
              <DoorClosed className="w-4 h-4" />
              Close Store Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Hook for managing store closing reminders
export const useStoreClosingReminder = (closingTime: string | undefined) => {
  const [showReminder, setShowReminder] = useState(false);
  const [minutesRemaining, setMinutesRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!closingTime) {
      setShowReminder(false);
      return;
    }

    const calculateMinutes = () => {
      const now = new Date();
      const [hours, minutes] = closingTime.split(':').map(Number);
      const closingDateTime = new Date();
      closingDateTime.setHours(hours, minutes, 0, 0);

      const diff = closingDateTime.getTime() - now.getTime();
      return Math.ceil(diff / (1000 * 60));
    };

    const check = () => {
      const mins = calculateMinutes();
      setMinutesRemaining(mins);

      // Show reminder when within 15 minutes of closing or past closing
      setShowReminder(mins <= 15);
    };

    check();
    const interval = setInterval(check, 30000);

    return () => clearInterval(interval);
  }, [closingTime]);

  return { showReminder, minutesRemaining };
};
