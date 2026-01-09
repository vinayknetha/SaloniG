import React from 'react';

type PeriodType = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

interface DateRangeSelectorProps {
  period: PeriodType;
  onPeriodChange: (period: PeriodType) => void;
  customRange?: { from: Date; to: Date };
  onCustomRangeChange?: (range: { from: Date; to: Date }) => void;
  className?: string;
}

export const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({
  period,
  onPeriodChange,
  customRange,
  onCustomRangeChange,
  className = ''
}) => {
  const periods: { value: PeriodType; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
    { value: 'quarter', label: 'This Quarter' },
    { value: 'year', label: 'This Year' }
  ];

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="flex flex-wrap gap-1">
        {periods.map(p => (
          <button
            key={p.value}
            onClick={() => onPeriodChange(p.value)}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
              period === p.value
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {period === 'custom' && onCustomRangeChange && (
        <div className="flex items-center gap-2 ml-2">
          <input
            type="date"
            value={customRange?.from.toISOString().split('T')[0] || ''}
            onChange={(e) => {
              if (customRange) {
                onCustomRangeChange({
                  from: new Date(e.target.value),
                  to: customRange.to
                });
              }
            }}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <span className="text-gray-400">to</span>
          <input
            type="date"
            value={customRange?.to.toISOString().split('T')[0] || ''}
            onChange={(e) => {
              if (customRange) {
                onCustomRangeChange({
                  from: customRange.from,
                  to: new Date(e.target.value)
                });
              }
            }}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      )}
    </div>
  );
};

export default DateRangeSelector;
