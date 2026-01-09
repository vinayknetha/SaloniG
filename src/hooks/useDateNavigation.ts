import { useState, useCallback, useMemo } from 'react';
import { isSameDay, navigateDate } from '../../utils/date';

interface UseDateNavigationOptions {
  initialDate?: Date;
  allowFuture?: boolean;
}

interface UseDateNavigationReturn {
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  handlePrevDay: () => void;
  handleNextDay: () => void;
  goToToday: () => void;
  isToday: boolean;
  canGoNext: boolean;
  formattedDate: string;
}

/**
 * Hook for managing date navigation in history/calendar views
 * Provides prev/next navigation, today detection, and optional future date restrictions
 */
export const useDateNavigation = (
  options: UseDateNavigationOptions = {}
): UseDateNavigationReturn => {
  const { initialDate = new Date(), allowFuture = false } = options;
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);

  const handlePrevDay = useCallback(() => {
    setSelectedDate(prev => navigateDate(prev, 'prev'));
  }, []);

  const handleNextDay = useCallback(() => {
    if (!allowFuture) {
      const next = navigateDate(selectedDate, 'next');
      if (next > new Date()) return;
    }
    setSelectedDate(prev => navigateDate(prev, 'next'));
  }, [selectedDate, allowFuture]);

  const goToToday = useCallback(() => {
    setSelectedDate(new Date());
  }, []);

  const isToday = useMemo(
    () => isSameDay(selectedDate, new Date()),
    [selectedDate]
  );

  const canGoNext = useMemo(
    () => allowFuture || !isSameDay(selectedDate, new Date()),
    [selectedDate, allowFuture]
  );

  const formattedDate = useMemo(() => {
    return selectedDate.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }, [selectedDate]);

  return {
    selectedDate,
    setSelectedDate,
    handlePrevDay,
    handleNextDay,
    goToToday,
    isToday,
    canGoNext,
    formattedDate
  };
};

export default useDateNavigation;
