import React from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { ToastType } from '../../contexts/ToastContext';

interface ToastProps {
  type: ToastType;
  title: string;
  message?: string;
  onDismiss: () => void;
  action?: {
    label: string;
    onClick: () => void;
  };
}

const icons = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info
};

const colors = {
  success: 'bg-green-600 border-green-500',
  error: 'bg-red-600 border-red-500',
  warning: 'bg-amber-600 border-amber-500',
  info: 'bg-blue-600 border-blue-500'
};

const iconColors = {
  success: 'text-green-200',
  error: 'text-red-200',
  warning: 'text-amber-200',
  info: 'text-blue-200'
};

export const Toast: React.FC<ToastProps> = ({ type, title, message, onDismiss, action }) => {
  const Icon = icons[type];

  return (
    <div
      className={`${colors[type]} border rounded-xl p-4 shadow-2xl flex items-start gap-3 min-w-[280px] max-w-sm animate-in slide-in-from-right-5 duration-300`}
      role="alert"
    >
      <Icon className={`w-5 h-5 ${iconColors[type]} shrink-0 mt-0.5`} />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-white text-sm">{title}</p>
        {message && (
          <p className="text-white/80 text-xs mt-0.5 break-words">{message}</p>
        )}
        {action && (
          <button
            onClick={() => {
              action.onClick();
              onDismiss();
            }}
            className="mt-2 text-xs font-bold text-white underline hover:no-underline focus:outline-none focus:ring-2 focus:ring-white/50 rounded"
          >
            {action.label}
          </button>
        )}
      </div>
      <button
        onClick={onDismiss}
        className="text-white/60 hover:text-white shrink-0 p-1 rounded hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-white/50"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
