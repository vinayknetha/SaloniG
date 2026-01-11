import React, { useState, useEffect } from 'react';
import {
  TrendingUp, TrendingDown, Minus, DollarSign, Users, Calendar,
  BarChart3, Clock, Star, RefreshCw, ChevronDown, Target, Zap
} from 'lucide-react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Quick date range presets
const DATE_PRESETS = [
  { label: 'Last 7 Days', days: 7 },
  { label: 'Last 30 Days', days: 30 },
  { label: 'Last 90 Days', days: 90 }
];

interface AdvancedAnalyticsDashboardProps {
  storeId: string;
  storeName?: string;
}

interface KPI {
  value: number;
  previousValue?: number;
  change?: number;
}

interface KPIData {
  revenue: KPI;
  sessions: KPI;
  avgTicket: KPI;
  uniqueClients: KPI;
  newClients: KPI;
  tips: KPI;
  walkInSessions: number;
  onlineSessions: number;
}

interface StaffData {
  staffId: string;
  staffName: string;
  avatar?: string;
  rank: number;
  totalRevenue: number;
  totalTips: number;
  avgTicket: number;
  totalSessions: number;
  uniqueClients: number;
}

interface RetentionData {
  totalClients: number;
  newClients: number;
  returningClients: number;
  retentionRate: number;
  churnRate: number;
  avgVisitsPerClient: number;
  avgRevenuePerClient: number;
}

interface ForecastData {
  date: string;
  predictedRevenue: number;
  predictedSessions: number;
  confidence: number;
}

const AdvancedAnalyticsDashboard: React.FC<AdvancedAnalyticsDashboardProps> = ({
  storeId,
  storeName
}) => {
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  });

  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<KPIData | null>(null);
  const [staffData, setStaffData] = useState<StaffData[]>([]);
  const [retention, setRetention] = useState<RetentionData | null>(null);
  const [forecast, setForecast] = useState<{
    historical: { date: string; revenue: number; sessions: number }[];
    forecast: ForecastData[];
    summary: { trend: string; avgDailyRevenue: number; projectedWeeklyRevenue: number };
  } | null>(null);
  const [serviceTrends, setServiceTrends] = useState<any[]>([]);
  const [peakHours, setPeakHours] = useState<any>(null);

  useEffect(() => {
    fetchAllData();
  }, [storeId, dateRange]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        storeId,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate
      });

      const [kpisRes, staffRes, retentionRes, forecastRes, trendsRes, peakRes] = await Promise.all([
        fetch(`/api/analytics/kpis?${params}`),
        fetch(`/api/analytics/staff-comparison?${params}`),
        fetch(`/api/analytics/retention?${params}`),
        fetch(`/api/analytics/forecast?storeId=${storeId}&days=7`),
        fetch(`/api/analytics/services-trend?${params}&limit=8`),
        fetch(`/api/analytics/peak-hours?${params}`)
      ]);

      if (kpisRes.ok) {
        const data = await kpisRes.json();
        setKpis(data.data?.kpis || null);
      }

      if (staffRes.ok) {
        const data = await staffRes.json();
        setStaffData(data.data?.staff || []);
      }

      if (retentionRes.ok) {
        const data = await retentionRes.json();
        setRetention(data.data?.metrics || null);
      }

      if (forecastRes.ok) {
        const data = await forecastRes.json();
        setForecast(data.data || null);
      }

      if (trendsRes.ok) {
        const data = await trendsRes.json();
        setServiceTrends(data.data?.services || []);
      }

      if (peakRes.ok) {
        const data = await peakRes.json();
        setPeakHours(data.data || null);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getTrendIcon = (change?: number) => {
    if (!change || change === 0) return <Minus className="w-4 h-4 text-gray-400" />;
    if (change > 0) return <TrendingUp className="w-4 h-4 text-green-500" />;
    return <TrendingDown className="w-4 h-4 text-red-500" />;
  };

  const getTrendColor = (change?: number) => {
    if (!change || change === 0) return 'text-gray-500';
    return change > 0 ? 'text-green-500' : 'text-red-500';
  };

  // Chart configurations
  const forecastChartData = forecast ? {
    labels: [
      ...forecast.historical.map(h => new Date(h.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
      ...forecast.forecast.map(f => new Date(f.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    ],
    datasets: [
      {
        label: 'Actual Revenue',
        data: [...forecast.historical.map(h => h.revenue), ...Array(forecast.forecast.length).fill(null)],
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        fill: true,
        tension: 0.4
      },
      {
        label: 'Forecast',
        data: [...Array(forecast.historical.length).fill(null), ...forecast.forecast.map(f => f.predictedRevenue)],
        borderColor: '#10b981',
        borderDash: [5, 5],
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  } : null;

  const staffChartData = {
    labels: staffData.slice(0, 6).map(s => s.staffName?.split(' ')[0] || 'Unknown'),
    datasets: [
      {
        label: 'Revenue',
        data: staffData.slice(0, 6).map(s => s.totalRevenue),
        backgroundColor: '#6366f1',
        borderRadius: 8
      },
      {
        label: 'Tips',
        data: staffData.slice(0, 6).map(s => s.totalTips),
        backgroundColor: '#10b981',
        borderRadius: 8
      }
    ]
  };

  const retentionChartData = retention ? {
    labels: ['New Clients', 'Returning Clients'],
    datasets: [{
      data: [retention.newClients, retention.returningClients],
      backgroundColor: ['#3b82f6', '#10b981'],
      borderWidth: 0
    }]
  } : null;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Advanced Analytics</h2>
          <p className="text-slate-400">{storeName || 'All Stores'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1">
            {DATE_PRESETS.map(preset => (
              <button
                key={preset.days}
                onClick={() => {
                  const end = new Date();
                  const start = new Date(Date.now() - preset.days * 24 * 60 * 60 * 1000);
                  setDateRange({
                    startDate: start.toISOString().split('T')[0],
                    endDate: end.toISOString().split('T')[0]
                  });
                }}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                  Math.ceil((new Date(dateRange.endDate).getTime() - new Date(dateRange.startDate).getTime()) / (1000 * 60 * 60 * 24)) === preset.days
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
              className="px-2 py-1.5 bg-slate-700 border border-slate-600 rounded-lg text-white"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
              className="px-2 py-1.5 bg-slate-700 border border-slate-600 rounded-lg text-white"
            />
          </div>
          <button
            onClick={fetchAllData}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      {kpis && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <DollarSign className="w-5 h-5 text-indigo-400" />
              {getTrendIcon(kpis.revenue.change)}
            </div>
            <p className="text-2xl font-bold text-white">{formatCurrency(kpis.revenue.value)}</p>
            <p className="text-xs text-slate-400">Revenue</p>
            <p className={`text-xs mt-1 ${getTrendColor(kpis.revenue.change)}`}>
              {kpis.revenue.change !== undefined ? `${kpis.revenue.change > 0 ? '+' : ''}${kpis.revenue.change}%` : ''}
            </p>
          </div>

          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              {getTrendIcon(kpis.sessions.change)}
            </div>
            <p className="text-2xl font-bold text-white">{kpis.sessions.value}</p>
            <p className="text-xs text-slate-400">Sessions</p>
            <p className={`text-xs mt-1 ${getTrendColor(kpis.sessions.change)}`}>
              {kpis.sessions.change !== undefined ? `${kpis.sessions.change > 0 ? '+' : ''}${kpis.sessions.change}%` : ''}
            </p>
          </div>

          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <Target className="w-5 h-5 text-green-400" />
              {getTrendIcon(kpis.avgTicket.change)}
            </div>
            <p className="text-2xl font-bold text-white">{formatCurrency(kpis.avgTicket.value)}</p>
            <p className="text-xs text-slate-400">Avg Ticket</p>
            <p className={`text-xs mt-1 ${getTrendColor(kpis.avgTicket.change)}`}>
              {kpis.avgTicket.change !== undefined ? `${kpis.avgTicket.change > 0 ? '+' : ''}${kpis.avgTicket.change}%` : ''}
            </p>
          </div>

          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <Users className="w-5 h-5 text-purple-400" />
              {getTrendIcon(kpis.uniqueClients.change)}
            </div>
            <p className="text-2xl font-bold text-white">{kpis.uniqueClients.value}</p>
            <p className="text-xs text-slate-400">Unique Clients</p>
            <p className={`text-xs mt-1 ${getTrendColor(kpis.uniqueClients.change)}`}>
              {kpis.uniqueClients.change !== undefined ? `${kpis.uniqueClients.change > 0 ? '+' : ''}${kpis.uniqueClients.change}%` : ''}
            </p>
          </div>

          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <Zap className="w-5 h-5 text-yellow-400" />
            </div>
            <p className="text-2xl font-bold text-white">{kpis.newClients.value}</p>
            <p className="text-xs text-slate-400">New Clients</p>
          </div>

          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center justify-between mb-2">
              <Star className="w-5 h-5 text-orange-400" />
            </div>
            <p className="text-2xl font-bold text-white">{formatCurrency(kpis.tips.value)}</p>
            <p className="text-xs text-slate-400">Tips Earned</p>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Forecast */}
        {forecastChartData && (
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-white">Revenue Forecast</h3>
              {forecast?.summary && (
                <span className={`text-sm px-2 py-1 rounded ${
                  forecast.summary.trend === 'up' ? 'bg-green-500/20 text-green-400' :
                  forecast.summary.trend === 'down' ? 'bg-red-500/20 text-red-400' :
                  'bg-gray-500/20 text-gray-400'
                }`}>
                  {forecast.summary.trend === 'up' ? 'Trending Up' :
                   forecast.summary.trend === 'down' ? 'Trending Down' : 'Stable'}
                </span>
              )}
            </div>
            <div className="h-64">
              <Line
                data={forecastChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      display: true,
                      position: 'top',
                      labels: { color: '#94a3b8' }
                    }
                  },
                  scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                    y: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } }
                  }
                }}
              />
            </div>
            {forecast?.summary && (
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div className="bg-slate-700/50 rounded-lg p-3">
                  <p className="text-slate-400">Avg Daily</p>
                  <p className="font-semibold text-white">{formatCurrency(forecast.summary.avgDailyRevenue)}</p>
                </div>
                <div className="bg-slate-700/50 rounded-lg p-3">
                  <p className="text-slate-400">Projected Week</p>
                  <p className="font-semibold text-white">{formatCurrency(forecast.summary.projectedWeeklyRevenue)}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Staff Performance */}
        {staffData.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="font-semibold text-white mb-4">Staff Performance</h3>
            <div className="h-64">
              <Bar
                data={staffChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      display: true,
                      position: 'top',
                      labels: { color: '#94a3b8' }
                    }
                  },
                  scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
                    y: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } }
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Second Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Client Retention */}
        {retention && retentionChartData && (
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="font-semibold text-white mb-4">Client Retention</h3>
            <div className="h-48 flex items-center justify-center">
              <Doughnut
                data={retentionChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      display: true,
                      position: 'bottom',
                      labels: { color: '#94a3b8' }
                    }
                  },
                  cutout: '70%'
                }}
              />
            </div>
            <div className="mt-4 text-center">
              <p className="text-3xl font-bold text-green-400">{retention.retentionRate}%</p>
              <p className="text-sm text-slate-400">Retention Rate</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <div className="bg-slate-700/50 rounded-lg p-2 text-center">
                <p className="text-slate-400">Avg Visits</p>
                <p className="font-semibold text-white">{retention.avgVisitsPerClient}</p>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-2 text-center">
                <p className="text-slate-400">Avg Value</p>
                <p className="font-semibold text-white">{formatCurrency(retention.avgRevenuePerClient)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Service Trends */}
        {serviceTrends.length > 0 && (
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="font-semibold text-white mb-4">Service Trends</h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {serviceTrends.map((service, idx) => (
                <div key={idx} className="flex items-center justify-between bg-slate-700/30 rounded-lg p-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white truncate">{service.serviceName}</p>
                    <p className="text-xs text-slate-400">{service.count} bookings</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-300">{formatCurrency(service.revenue)}</span>
                    <span className={`text-xs px-2 py-0.5 rounded flex items-center gap-1 ${
                      service.trendDirection === 'up' ? 'bg-green-500/20 text-green-400' :
                      service.trendDirection === 'down' ? 'bg-red-500/20 text-red-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {service.trendDirection === 'up' ? <TrendingUp className="w-3 h-3" /> :
                       service.trendDirection === 'down' ? <TrendingDown className="w-3 h-3" /> :
                       <Minus className="w-3 h-3" />}
                      {service.trendPercent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Peak Hours */}
        {peakHours?.peakHours && (
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="font-semibold text-white mb-4">Peak Hours</h3>
            <div className="space-y-3">
              {peakHours.peakHours.slice(0, 5).map((peak: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between bg-slate-700/30 rounded-lg p-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                      idx === 0 ? 'bg-yellow-500 text-yellow-900' :
                      idx === 1 ? 'bg-gray-300 text-gray-800' :
                      idx === 2 ? 'bg-orange-400 text-orange-900' :
                      'bg-slate-600 text-slate-300'
                    }`}>
                      #{idx + 1}
                    </div>
                    <div>
                      <p className="font-medium text-white">{peak.day}</p>
                      <p className="text-xs text-slate-400">{peak.hour}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-white">{peak.sessions} sessions</p>
                    <p className="text-xs text-slate-400">{formatCurrency(peak.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Staff Leaderboard */}
      {staffData.length > 0 && (
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
          <h3 className="font-semibold text-white mb-4">Staff Leaderboard</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="pb-3 font-medium">Rank</th>
                  <th className="pb-3 font-medium">Staff</th>
                  <th className="pb-3 font-medium text-right">Sessions</th>
                  <th className="pb-3 font-medium text-right">Revenue</th>
                  <th className="pb-3 font-medium text-right">Tips</th>
                  <th className="pb-3 font-medium text-right">Avg Ticket</th>
                  <th className="pb-3 font-medium text-right">Clients</th>
                </tr>
              </thead>
              <tbody>
                {staffData.map((staff, idx) => (
                  <tr key={staff.staffId} className="border-t border-slate-700">
                    <td className="py-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        idx === 0 ? 'bg-yellow-500 text-yellow-900' :
                        idx === 1 ? 'bg-gray-300 text-gray-800' :
                        idx === 2 ? 'bg-orange-400 text-orange-900' :
                        'bg-slate-700 text-slate-300'
                      }`}>
                        {staff.rank}
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs">
                          {staff.staffName?.charAt(0) || '?'}
                        </div>
                        <span className="font-medium text-white">{staff.staffName || 'Unknown'}</span>
                      </div>
                    </td>
                    <td className="py-3 text-right text-slate-300">{staff.totalSessions}</td>
                    <td className="py-3 text-right text-white font-medium">{formatCurrency(staff.totalRevenue)}</td>
                    <td className="py-3 text-right text-green-400">{formatCurrency(staff.totalTips)}</td>
                    <td className="py-3 text-right text-slate-300">{formatCurrency(staff.avgTicket)}</td>
                    <td className="py-3 text-right text-slate-300">{staff.uniqueClients}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedAnalyticsDashboard;
