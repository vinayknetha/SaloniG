import { useState, useEffect } from 'react';

interface PaymentBreakdown {
  cash: number;
  upi: number;
  online: number;
}

interface TodayStats {
  sessions: number;
  revenue: number;
  paymentBreakdown: PaymentBreakdown;
  loading: boolean;
}

interface UseTodayStatsParams {
  businessId?: string;
  storeId?: string;
  employeeId?: string;
}

/**
 * Hook to fetch today's session stats from the API.
 * For managers: pass storeId to see all store sessions
 * For staff: pass employeeId to see only their sessions
 */
export function useTodayStats({ businessId, storeId, employeeId }: UseTodayStatsParams): TodayStats {
  const [stats, setStats] = useState<TodayStats>({
    sessions: 0,
    revenue: 0,
    paymentBreakdown: { cash: 0, upi: 0, online: 0 },
    loading: true
  });
  const [refreshKey, setRefreshKey] = useState(0);

  // Auto-refresh every 60 seconds so stats stay current
  useEffect(() => {
    const interval = setInterval(() => setRefreshKey(k => k + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const fetchTodayStats = async () => {
      if (!businessId) {
        setStats({ sessions: 0, revenue: 0, paymentBreakdown: { cash: 0, upi: 0, online: 0 }, loading: false });
        return;
      }

      try {
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const params = new URLSearchParams({ limit: '200', date: dateStr });
        params.set('businessId', businessId);
        if (storeId) params.set('storeId', storeId);
        if (employeeId) params.set('employeeId', employeeId);

        const res = await fetch(`/api/service-history?${params}`);
        if (res.ok) {
          const result = await res.json();
          const sessions = Array.isArray(result) ? result : (result.data || []);
          
          // Calculate total revenue and payment breakdown
          let revenue = 0;
          const breakdown: PaymentBreakdown = { cash: 0, upi: 0, online: 0 };
          
          for (const s of sessions) {
            const amount = (parseFloat(s.totalAmount) || 0) + (parseFloat(s.tipAmount) || 0);
            revenue += amount;
            
            // Always use splitPayments object if present
            if (s.splitPayments && typeof s.splitPayments === 'object' && !Array.isArray(s.splitPayments)) {
              breakdown.cash += s.splitPayments['CASH'] || s.splitPayments['cash'] || 0;
              breakdown.upi += s.splitPayments['UPI'] || s.splitPayments['upi'] || 0;
              breakdown.online += s.splitPayments['ONLINE'] || s.splitPayments['online'] || 0;
            } else if (Array.isArray(s.splitPayments)) {
              for (const sp of s.splitPayments) {
                const splitAmount = parseFloat(sp.amount) || 0;
                const method = (sp.method || '').toLowerCase();
                if (method === 'cash') breakdown.cash += splitAmount;
                else if (method === 'upi') breakdown.upi += splitAmount;
                else if (method === 'card' || method === 'online') breakdown.online += splitAmount;
              }
            } else {
              // Single payment method
              const method = (s.paymentMethod || '').toLowerCase();
              if (method === 'cash') breakdown.cash += amount;
              else if (method === 'upi') breakdown.upi += amount;
              else if (method === 'card' || method === 'online') breakdown.online += amount;
            }
          }
          
          setStats({ sessions: sessions.length, revenue, paymentBreakdown: breakdown, loading: false });
        } else {
          setStats({ sessions: 0, revenue: 0, paymentBreakdown: { cash: 0, upi: 0, online: 0 }, loading: false });
        }
      } catch (error) {
        console.error('Error fetching today stats:', error);
        setStats({ sessions: 0, revenue: 0, paymentBreakdown: { cash: 0, upi: 0, online: 0 }, loading: false });
      }
    };

    fetchTodayStats();
  }, [businessId, storeId, employeeId, refreshKey]);

  return stats;
}
