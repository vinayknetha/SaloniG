import React, { useMemo } from 'react';
import { Doughnut, Bar } from 'react-chartjs-2';
import { colorPalette, colorPaletteLight, ServicePopularity } from '../../../utils/analytics';
import { pieChartOptions, horizontalBarChartOptions, formatCurrency } from '../../../utils/chartSetup';

interface PopularServicesChartProps {
  data: ServicePopularity[];
  chartType?: 'doughnut' | 'bar';
  showBy?: 'count' | 'revenue';
  height?: number;
}

export const PopularServicesChart: React.FC<PopularServicesChartProps> = ({
  data,
  chartType = 'doughnut',
  showBy = 'count',
  height = 300
}) => {
  const chartData = useMemo(() => {
    const labels = data.map(d => d.serviceName);
    const values = data.map(d => showBy === 'count' ? d.count : d.revenue);

    return {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colorPalette.slice(0, data.length),
        borderColor: colorPalette.slice(0, data.length),
        borderWidth: chartType === 'doughnut' ? 0 : 1
      }]
    };
  }, [data, showBy, chartType]);

  const options = useMemo(() => {
    const baseOptions = chartType === 'doughnut' ? pieChartOptions : horizontalBarChartOptions;
    return {
      ...baseOptions,
      plugins: {
        ...baseOptions.plugins,
        tooltip: {
          ...baseOptions.plugins?.tooltip,
          callbacks: {
            label: function(context: any) {
              const item = data[context.dataIndex];
              if (showBy === 'count') {
                return `${item.serviceName}: ${item.count} (${item.percentage}%)`;
              }
              return `${item.serviceName}: ${formatCurrency(item.revenue)}`;
            }
          }
        }
      }
    };
  }, [chartType, data, showBy]);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        No data available
      </div>
    );
  }

  const ChartComponent = chartType === 'doughnut' ? Doughnut : Bar;

  return (
    <div style={{ height }}>
      <ChartComponent data={chartData} options={options} />
    </div>
  );
};

export default PopularServicesChart;
