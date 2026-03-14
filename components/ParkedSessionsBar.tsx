import React, { useState, useEffect } from 'react';
import { ActiveSession } from '../types';
import { formatDuration } from '../utils/time';
import { PauseCircle, Play, User } from 'lucide-react';

interface ParkedSessionsBarProps {
  sessions: ActiveSession[];
  onResume: (sessionId: string) => void;
}

export const ParkedSessionsBar: React.FC<ParkedSessionsBarProps> = ({ sessions, onResume }) => {
  const [, setTick] = useState(0);

  // Tick every second to update timers
  useEffect(() => {
    if (sessions.length === 0) return;
    const interval = window.setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, [sessions.length]);

  if (sessions.length === 0) return null;

  return (
    <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 sm:p-4">
      <div className="flex items-center gap-2 mb-2">
        <PauseCircle className="w-4 h-4 text-amber-400" />
        <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
          Parked Sessions ({sessions.length})
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {sessions.map(session => (
          <button
            key={session.id}
            onClick={() => onResume(session.id)}
            className="flex-shrink-0 bg-slate-800/80 hover:bg-slate-700 border border-amber-500/30 hover:border-amber-400/60 rounded-xl p-3 transition-all active:scale-95 min-w-[140px] text-left group"
          >
            <div className="flex items-center gap-2 mb-1">
              <User className="w-3 h-3 text-slate-400" />
              <span className="text-sm font-bold text-white truncate max-w-[100px]">
                {session.client?.name || 'Walk-in'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-amber-400">
                {formatDuration(Date.now() - session.startTime)}
              </span>
              <span className="text-[9px] font-bold text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                <Play className="w-3 h-3" /> Resume
              </span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1 truncate">
              {session.services.map(s => s.name).join(', ') || 'No services'}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
