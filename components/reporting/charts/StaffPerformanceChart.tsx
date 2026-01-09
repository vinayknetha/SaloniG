import React, { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import { chartColors, colorPalette, StaffMetrics } from '../../../utils/analytics';
import { horizontalBarChartOptions, formatCurrency } from '../../../utils/chartSetup';

interface StaffPerformanceChartProps {
  data: StaffMetrics[];
  metric?: 'revenue' | 'sessions' | 'tips' | 'avgTicket';
  height?: number;
}

export const StaffPerformanceChart: React.FC<StaffPerformanceChartProps> = ({
  data,
  metric = 'revenue',
  height = 300
}) => {
  const chartData = useMemo(() => {
    const labels = data.map(d => d.staffName);
    const values = data.map(d => d[metric]);

    return {
      labels,
      datasets: [{
        label: getMetricLabel(metric),
        data: values,
        backgroundColor: colorPalette.slice(0, data.length),
        borderColor: colorPalette.slice(0, data.length),
        borderWidth: 1,
        borderRadius: 4
      }]
    };
  }, [data, metric]);

  const options = useMemo(() => ({
    ...horizontalBarChartOptions,
    plugins: {
      ...horizontalBarChartOptions.plugins,
      tooltip: {
        ...horizontalBarChartOptions.plugins?.tooltip,
        callbacks: {
          label: function(context: any) {
            const staffMember = data[context.dataIndex];
            const lines = [
              `${getMetricLabel(metric)}: ${formatMetric(context.raw, metric)}`,
              `Sessions: ${staffMember.sessions}`,
              `Revenue: ${formatCurrency(staffMember.revenue)}`,
              `Tips: ${formatCurrency(staffMember.tips)}`
            ];
            return lines;
          }
        }
      }
    }
  }), [data, metric]);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        No data available
      </div>
    );
  }

  return (
    <div style={{ height }}>
      <Bar data={chartData} options={options} />
    </div>
  );
};

function getMetricLabel(metric: string): string {
  switch (metric) {
    case 'revenue': return 'Revenue';
    case 'sessions': return 'Sessions';
    case 'tips': return 'Tips';
    case 'avgTicket': return 'Avg. Ticket';
    default: return metric;
  }
}

function formatMetric(value: number, metric: string): string {
  if (metric === 'sessions') return String(value);
  return formatCurrency(value);
}

export default StaffPerformanceChart;
