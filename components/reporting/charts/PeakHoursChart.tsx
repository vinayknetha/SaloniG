import React, { useMemo } from 'react';
import { PeakHourData } from '../../../utils/analytics';

interface PeakHoursChartProps {
  data: PeakHourData[];
  startHour?: number;
  endHour?: number;
}

export const PeakHoursChart: React.FC<PeakHoursChartProps> = ({
  data,
  startHour = 8,
  endHour = 20
}) => {
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Filter hours within business hours
  const filteredData = useMemo(() => {
    return data.filter(d => d.hour >= startHour && d.hour <= endHour);
  }, [data, startHour, endHour]);

  // Get hours array for header
  const hours = useMemo(() => {
    const arr = [];
    for (let h = startHour; h <= endHour; h++) {
      arr.push(h);
    }
    return arr;
  }, [startHour, endHour]);

  // Build grid data
  const gridData = useMemo(() => {
    const grid: Record<number, Record<number, PeakHourData>> = {};

    for (let day = 0; day < 7; day++) {
      grid[day] = {};
      for (const hour of hours) {
        const item = filteredData.find(d => d.dayOfWeek === day && d.hour === hour);
        grid[day][hour] = item || { hour, dayOfWeek: day, dayName: DAY_NAMES[day], count: 0, intensity: 0 };
      }
    }

    return grid;
  }, [filteredData, hours]);

  // Get intensity color
  const getColor = (intensity: number): string => {
    if (intensity === 0) return 'bg-gray-100';
    if (intensity < 0.2) return 'bg-indigo-100';
    if (intensity < 0.4) return 'bg-indigo-200';
    if (intensity < 0.6) return 'bg-indigo-300';
    if (intensity < 0.8) return 'bg-indigo-400';
    return 'bg-indigo-500';
  };

  const formatHour = (hour: number): string => {
    if (hour === 0) return '12a';
    if (hour === 12) return '12p';
    if (hour < 12) return `${hour}a`;
    return `${hour - 12}p`;
  };

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        No data available
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <div className="min-w-max">
        {/* Header with hours */}
        <div className="flex mb-1">
          <div className="w-12 flex-shrink-0" />
          {hours.map(hour => (
            <div
              key={hour}
              className="w-8 h-6 flex items-center justify-center text-xs text-gray-500"
            >
              {formatHour(hour)}
            </div>
          ))}
        </div>

        {/* Grid rows */}
        {DAY_NAMES.map((dayName, dayIndex) => (
          <div key={dayIndex} className="flex mb-1">
            <div className="w-12 flex-shrink-0 flex items-center text-xs text-gray-600 font-medium">
              {dayName}
            </div>
            {hours.map(hour => {
              const cell = gridData[dayIndex]?.[hour];
              return (
                <div
                  key={hour}
                  className={`w-8 h-8 rounded ${getColor(cell?.intensity || 0)} flex items-center justify-center text-xs cursor-default transition-colors`}
                  title={`${dayName} ${formatHour(hour)}: ${cell?.count || 0} sessions`}
                >
                  {cell?.count > 0 && (
                    <span className={cell.intensity > 0.5 ? 'text-white' : 'text-gray-700'}>
                      {cell.count}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Legend */}
        <div className="flex items-center justify-end mt-4 space-x-2 text-xs text-gray-500">
          <span>Less</span>
          <div className="w-4 h-4 rounded bg-gray-100" />
          <div className="w-4 h-4 rounded bg-indigo-100" />
          <div className="w-4 h-4 rounded bg-indigo-200" />
          <div className="w-4 h-4 rounded bg-indigo-300" />
          <div className="w-4 h-4 rounded bg-indigo-400" />
          <div className="w-4 h-4 rounded bg-indigo-500" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
};

export default PeakHoursChart;
