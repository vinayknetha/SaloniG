import { useState, useEffect } from 'react';

export interface FiscalPeriod {
  start: string;
  end: string;
  label: string;
}

interface FiscalPeriodData {
  config: { type: string; startDay: number; referenceDate: string | null; payDay: number };
  current: FiscalPeriod;
  previous: FiscalPeriod;
  pending: FiscalPeriod;
  advanceWindow: { start: string; end: string };
}

export function useFiscalPeriod(businessId?: string) {
  const [data, setData] = useState<FiscalPeriodData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!businessId) { setLoading(false); return; }
    setLoading(true);
    fetch(`/api/fiscal-period?businessId=${businessId}`)
      .then(r => r.json())
      .then(j => {
        if (j.success && j.data) setData(j.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [businessId]);

  return {
    loading,
    config: data?.config || null,
    currentPeriod: data?.current || null,
    previousPeriod: data?.previous || null,
    pendingPeriod: data?.pending || null,
    advanceWindow: data?.advanceWindow || null,
  };
}
