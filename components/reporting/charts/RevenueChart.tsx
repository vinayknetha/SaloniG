import React, { useMemo } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import { chartColors, colorPalette, RevenueDataPoint } from '../../../utils/analytics';
import { lineChartOptions, barChartOptions, formatCurrency } from '../../../utils/chartSetup';

interface RevenueChartProps {
  data: RevenueDataPoint[];
  chartType?: 'line' | 'bar';
  showTips?: boolean;
  height?: number;
}

export const RevenueChart: React.FC<RevenueChartProps> = ({
  data,
  chartType = 'line',
  showTips = true,
  height = 300
}) => {
  const chartData = useMemo(() => {
    const labels = data.map(d => d.label);
    const revenueData = data.map(d => d.revenue);
    const tipsData = data.map(d => d.tips);

    const datasets = [
      {
        label: 'Revenue',
        data: revenueData,
        borderColor: chartColors.primary,
        backgroundColor: chartType === 'bar' ? chartColors.primary : chartColors.primaryLight,
        fill: chartType === 'line',
        borderWidth: 2
      }
    ];

    if (showTips) {
      datasets.push({
        label: 'Tips',
        data: tipsData,
        borderColor: chartColors.success,
        backgroundColor: chartType === 'bar' ? chartColors.success : chartColors.successLight,
        fill: chartType === 'line',
        borderWidth: 2
      });
    }

    return { labels, datasets };
  }, [data, chartType, showTips]);

  const options = useMemo(() => {
    const baseOptions = chartType === 'line' ? lineChartOptions : barChartOptions;
    return {
      ...baseOptions,
      plugins: {
        ...baseOptions.plugins,
        tooltip: {
          ...baseOptions.plugins?.tooltip,
          callbacks: {
            label: function(context: any) {
              return `${context.dataset.label}: ${formatCurrency(context.raw)}`;
            }
          }
        }
      }
    };
  }, [chartType]);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        No data available
      </div>
    );
  }

  const ChartComponent = chartType === 'line' ? Line : Bar;

  return (
    <div style={{ height }}>
      <ChartComponent data={chartData} options={options} />
    </div>
  );
};

export default RevenueChart;
