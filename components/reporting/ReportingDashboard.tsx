import React, { useState, useMemo } from 'react';
import { RevenueChart } from './charts/RevenueChart';
import { PopularServicesChart } from './charts/PopularServicesChart';
import { StaffPerformanceChart } from './charts/StaffPerformanceChart';
import { PeakHoursChart } from './charts/PeakHoursChart';
import { KPICard } from './widgets/KPICard';
import { DateRangeSelector } from './widgets/DateRangeSelector';
import {
  aggregateRevenueByPeriod,
  calculateServicePopularity,
  calculateStaffMetrics,
  calculatePeakHours,
  calculateKPIs,
  comparePeriods,
  getDateRange,
  getPreviousPeriodRange,
  ServiceHistory
} from '../../utils/analytics';

// Import Chart.js setup
import '../../utils/chartSetup';

import type { Employee } from '../../types';

type TimePeriod = 'today' | 'week' | 'month' | 'quarter' | 'year';
type ChartPeriod = 'day' | 'week' | 'month';

interface ReportingDashboardProps {
  history: ServiceHistory[];
  staff: Employee[];
  storeName?: string;
  onClose?: () => void;
}

export const ReportingDashboard: React.FC<ReportingDashboardProps> = ({
  history,
  staff,
  storeName = 'Store',
  onClose
}) => {
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('month');
  const [revenueChartType, setRevenueChartType] = useState<'line' | 'bar'>('line');
  const [revenuePeriod, setRevenuePeriod] = useState<ChartPeriod>('day');
  const [servicesChartType, setServicesChartType] = useState<'doughnut' | 'bar'>('doughnut');
  const [staffMetric, setStaffMetric] = useState<'revenue' | 'sessions' | 'tips' | 'avgTicket'>('revenue');

  // Calculate date ranges
  const dateRange = useMemo(() => getDateRange(timePeriod), [timePeriod]);
  const previousRange = useMemo(() => getPreviousPeriodRange(timePeriod), [timePeriod]);

  // Calculate KPIs
  const currentKPIs = useMemo(() => calculateKPIs(history, dateRange), [history, dateRange]);
  const previousKPIs = useMemo(() => calculateKPIs(history, previousRange), [history, previousRange]);
  const comparison = useMemo(() => comparePeriods(currentKPIs, previousKPIs), [currentKPIs, previousKPIs]);

  // Revenue data
  const revenueData = useMemo(
    () => aggregateRevenueByPeriod(history, revenuePeriod, dateRange),
    [history, revenuePeriod, dateRange]
  );

  // Service popularity
  const serviceData = useMemo(
    () => calculateServicePopularity(history.filter(h => {
      const d = new Date(h.startTime);
      return d >= dateRange.from && d <= dateRange.to;
    }), 10),
    [history, dateRange]
  );

  // Staff metrics
  const staffData = useMemo(
    () => calculateStaffMetrics(history.filter(h => {
      const d = new Date(h.startTime);
      return d >= dateRange.from && d <= dateRange.to;
    }), staff),
    [history, staff, dateRange]
  );

  // Peak hours (use all data for better heatmap)
  const peakHoursData = useMemo(() => calculatePeakHours(history), [history]);

  // Icons for KPI cards
  const RevenueIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );

  const SessionsIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  );

  const TipsIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  );

  const AvgTicketIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center">
              {onClose && (
                <button
                  onClick={onClose}
                  className="mr-4 p-2 -ml-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <div>
                <h1 className="text-xl font-bold text-gray-900">Analytics Dashboard</h1>
                <p className="text-sm text-gray-500">{storeName}</p>
              </div>
            </div>

            <DateRangeSelector
              period={timePeriod}
              onPeriodChange={(p) => setTimePeriod(p as TimePeriod)}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <KPICard
            title="Total Revenue"
            value={currentKPIs.totalRevenue}
            format="currency"
            change={comparison.totalRevenue.changePercent}
            changeLabel="vs prev"
            icon={<RevenueIcon />}
          />
          <KPICard
            title="Total Sessions"
            value={currentKPIs.totalSessions}
            change={comparison.totalSessions.changePercent}
            changeLabel="vs prev"
            icon={<SessionsIcon />}
          />
          <KPICard
            title="Total Tips"
            value={currentKPIs.totalTips}
            format="currency"
            change={comparison.totalTips.changePercent}
            changeLabel="vs prev"
            icon={<TipsIcon />}
          />
          <KPICard
            title="Avg. Ticket"
            value={currentKPIs.avgTicket}
            format="currency"
            change={comparison.avgTicket.changePercent}
            changeLabel="vs prev"
            icon={<AvgTicketIcon />}
          />
        </div>

        {/* Retention Card */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500">New Customers</p>
            <p className="text-xl font-bold text-green-600">{currentKPIs.newCustomers}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500">Returning Customers</p>
            <p className="text-xl font-bold text-indigo-600">{currentKPIs.returningCustomers}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500">Retention Rate</p>
            <p className="text-xl font-bold text-gray-900">{currentKPIs.retentionRate}%</p>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue Chart */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Revenue Trend</h2>
              <div className="flex gap-2">
                <select
                  value={revenuePeriod}
                  onChange={(e) => setRevenuePeriod(e.target.value as ChartPeriod)}
                  className="text-sm border border-gray-200 rounded-lg px-2 py-1"
                >
                  <option value="day">Daily</option>
                  <option value="week">Weekly</option>
                  <option value="month">Monthly</option>
                </select>
                <button
                  onClick={() => setRevenueChartType(revenueChartType === 'line' ? 'bar' : 'line')}
                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded"
                  title="Toggle chart type"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </div>
            <RevenueChart data={revenueData} chartType={revenueChartType} height={280} />
          </div>

          {/* Popular Services */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Popular Services</h2>
              <button
                onClick={() => setServicesChartType(servicesChartType === 'doughnut' ? 'bar' : 'doughnut')}
                className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded"
                title="Toggle chart type"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            </div>
            <PopularServicesChart data={serviceData} chartType={servicesChartType} height={280} />
          </div>

          {/* Staff Performance */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Staff Performance</h2>
              <select
                value={staffMetric}
                onChange={(e) => setStaffMetric(e.target.value as typeof staffMetric)}
                className="text-sm border border-gray-200 rounded-lg px-2 py-1"
              >
                <option value="revenue">By Revenue</option>
                <option value="sessions">By Sessions</option>
                <option value="tips">By Tips</option>
                <option value="avgTicket">By Avg. Ticket</option>
              </select>
            </div>
            <StaffPerformanceChart data={staffData} metric={staffMetric} height={280} />
          </div>

          {/* Peak Hours */}
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Peak Hours</h2>
              <span className="text-sm text-gray-500">All time</span>
            </div>
            <PeakHoursChart data={peakHoursData} startHour={8} endHour={20} />
          </div>
        </div>
      </main>
    </div>
  );
};

export default ReportingDashboard;
