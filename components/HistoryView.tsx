
import React, { useState, useEffect, useMemo } from 'react';
import { ActiveSession, PaymentMethod } from '../types';
import { formatDuration } from '../utils/time';
import { isSameDay } from '../utils/date';
import { formatCurrency } from '../constants';
import { Calendar, Clock, User, Banknote, IndianRupee, CreditCard, Heart, ChevronRight, ChevronLeft, TrendingUp, Loader2, Search, ArrowUpDown, ArrowDown, ArrowUp } from 'lucide-react';

interface HistoryViewProps {
  history: ActiveSession[];
  employeeId?: string;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ history: localHistory, employeeId }) => {
  const [history, setHistory] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const url = employeeId
          ? `/api/service-history?employeeId=${employeeId}`
          : '/api/service-history';
        const response = await fetch(url);
        if (response.ok) {
          const result = await response.json();
          setHistory(Array.isArray(result) ? result : (result.data || []));
        } else {
          setHistory(localHistory || []);
        }
      } catch (error) {
        console.error('Error fetching history:', error);
        setHistory(localHistory || []);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [employeeId, localHistory]);

  const handlePrevDay = () => {
    const prev = new Date(selectedDate);
    prev.setDate(prev.getDate() - 1);
    setSelectedDate(prev);
  };

  const handleNextDay = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 1);
    setSelectedDate(next);
  };

  const isToday = isSameDay(selectedDate, new Date());

  const filteredHistory = useMemo(() => {
    if (!Array.isArray(history)) return [];

    // Filter by date
    let filtered = history.filter(session => {
      const sessionDate = new Date(session.endTime || session.startTime);
      return isSameDay(sessionDate, selectedDate);
    });

    // Filter by search query (name or phone)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(session => {
        const clientName = session.client?.name?.toLowerCase() || '';
        const clientPhone = session.client?.phone || '';
        return clientName.includes(query) || clientPhone.includes(query);
      });
    }

    // Sort by time
    filtered.sort((a, b) => {
      const timeA = a.endTime || a.startTime;
      const timeB = b.endTime || b.startTime;
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });

    return filtered;
  }, [history, selectedDate, searchQuery, sortOrder]);

  const totalEarnings = filteredHistory.reduce((sum, session) => 
    sum + (session.totalAmount || 0) + ((session.tipAmount as number) || 0), 0
  );

  const totalServices = filteredHistory.reduce((sum, session) => sum + session.services.length, 0);

  if (loading) {
    return (
      <div className="text-center py-20 px-4">
        <div className="bg-slate-800/50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
        </div>
        <h3 className="text-xl font-bold text-slate-400">Loading history...</h3>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-20 px-4">
        <div className="bg-slate-800/50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Calendar className="w-10 h-10 text-slate-600" />
        </div>
        <h3 className="text-xl font-bold text-slate-400">No history yet</h3>
        <p className="text-slate-500 mt-2">Completed sessions will appear here.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Date Picker - Same style as Galla tab */}
      <div className="flex items-center justify-center bg-slate-800/50 border border-slate-700 rounded-xl p-2">
        <button onClick={handlePrevDay} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 px-4 min-w-[180px] justify-center text-sm font-bold text-slate-200">
          <Calendar className="w-4 h-4 text-indigo-400" />
          {isToday ? 'Today' : selectedDate.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
        <button onClick={handleNextDay} disabled={isToday} className={`p-2 rounded-lg transition-colors ${isToday ? 'text-slate-600 cursor-not-allowed' : 'hover:bg-slate-700 text-slate-400 hover:text-white'}`}>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Search and Sort */}
      <div className="flex gap-3">
        {/* Search Input */}
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search by name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 outline-none transition-colors"
          />
        </div>
        {/* Sort Button */}
        <button
          onClick={() => setSortOrder(prev => prev === 'newest' ? 'oldest' : 'newest')}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
        >
          {sortOrder === 'newest' ? (
            <>
              <ArrowDown className="w-4 h-4" />
              <span className="hidden sm:inline">Newest</span>
            </>
          ) : (
            <>
              <ArrowUp className="w-4 h-4" />
              <span className="hidden sm:inline">Oldest</span>
            </>
          )}
        </button>
      </div>

      {/* Summary Card */}
      <div className="bg-gradient-to-br from-indigo-900/40 to-slate-900 border border-indigo-500/20 rounded-3xl p-5 sm:p-6 flex justify-between items-center shadow-2xl">
        <div>
          <p className="text-indigo-300 text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-1">{isToday ? "Today's Revenue" : "Day's Revenue"}</p>
          <h2 className="text-3xl sm:text-4xl font-black text-white flex items-baseline gap-1">
            {formatCurrency(totalEarnings)}
          </h2>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-2 text-green-400 font-bold mb-1">
            <TrendingUp className="w-4 h-4" />
            <span className="text-sm sm:text-base">{filteredHistory.length} Sessions</span>
          </div>
          <p className="text-slate-500 text-[10px] sm:text-xs font-medium">{totalServices} Services total</p>
        </div>
      </div>

      <h3 className="text-lg font-bold px-2">Service History</h3>

      <div className="space-y-4">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-10 px-4">
            <p className="text-slate-500">{searchQuery ? 'No sessions match your search.' : 'No sessions found for the selected date.'}</p>
          </div>
        ) : filteredHistory.map((session) => {
          const sessionTotal = (session.totalAmount || 0) + ((session.tipAmount as number) || 0);
          const duration = session.endTime && session.startTime ? session.endTime - session.startTime : 0;
          const sessionDate = new Date(session.endTime || session.startTime);
          const time = sessionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const dateStr = sessionDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

          return (
            <div key={session.id} className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 sm:p-5 hover:border-slate-600 transition-colors">
              <div className="flex flex-col sm:flex-row justify-between items-start mb-4 gap-4 sm:gap-0">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center text-indigo-400 font-bold text-lg sm:text-xl shrink-0">
                    {(session.client?.name || 'G').charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-base sm:text-lg truncate">{session.client?.name}</h4>
                    <div className="flex items-center gap-3 text-xs text-slate-500 font-medium flex-wrap">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {dateStr}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {time}</span>
                      <span className="text-slate-600">({formatDuration(duration)})</span>
                    </div>
                  </div>
                </div>
                <div className="w-full sm:w-auto flex flex-row sm:flex-col justify-between sm:justify-start items-center sm:items-end border-t sm:border-t-0 border-slate-700/50 pt-3 sm:pt-0">
                  <span className="sm:hidden text-xs font-bold text-slate-500 uppercase tracking-wider">Total</span>
                  <div className="text-right">
                    <p className="text-xl font-black text-white">{formatCurrency(sessionTotal)}</p>
                    <div className="flex gap-1 justify-end mt-1">
                      {session.splitPayments?.[PaymentMethod.CASH] ? <Banknote className="w-3 h-3 text-indigo-400" /> : null}
                      {session.splitPayments?.[PaymentMethod.UPI] ? <IndianRupee className="w-3 h-3 text-orange-400" /> : null}
                      {session.splitPayments?.[PaymentMethod.ONLINE] ? <CreditCard className="w-3 h-3 text-green-400" /> : null}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                {session.services.map((s, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs sm:text-sm">
                    <span className="text-slate-400 truncate pr-4">{s.name}</span>
                    <span className="text-slate-300 font-mono shrink-0">{formatCurrency(s.price)}</span>
                  </div>
                ))}
              </div>

              {/* Fix: Added explicit type cast to resolve 'unknown' type errors for tipAmount on lines 100/102 */}
              {session.tipAmount && (session.tipAmount as number) > 0 ? (
                <div className="flex justify-between items-center py-2 border-t border-slate-700/50 text-xs sm:text-sm italic">
                  <span className="text-pink-400 flex items-center gap-1"><Heart className="w-3 h-3" /> Gratuity</span>
                  <span className="text-pink-400 font-mono">+{formatCurrency(session.tipAmount as number)}</span>
                </div>
              ) : null}

              <div className="mt-3 pt-3 border-t border-slate-700/50 flex flex-wrap gap-2">
                {Object.entries(session.splitPayments || {}).map(([method, amount]) => (
                  (amount as number) > 0 && (
                    <span key={method} className="text-[10px] uppercase font-black bg-slate-900/50 px-2 py-1 rounded-md text-slate-500 border border-slate-700/50">
                      {method}: {formatCurrency(amount as number)}
                    </span>
                  )
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
