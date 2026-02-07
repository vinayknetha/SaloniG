import React, { useState, useEffect } from 'react';
import { MessageSquare, ArrowLeft, Send, Clock, Loader2, Filter } from 'lucide-react';

interface Ticket {
  ticketId: string;
  businessId: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  category: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  lastReplyAt: string | null;
  lastReplyBy: string | null;
  businessName: string;
  createdByName: string;
  replyCount: number;
}

interface Reply {
  replyId: string;
  ticketId: string;
  userId: string;
  message: string;
  createdAt: string;
  userName: string;
  userType: string;
}

interface TicketDetail extends Ticket {
  createdByUserId: string;
  replies: Reply[];
}

const statusConfig: Record<string, { label: string; color: string }> = {
  open: { label: 'Open', color: 'bg-blue-500/20 text-blue-400' },
  in_progress: { label: 'In Progress', color: 'bg-yellow-500/20 text-yellow-400' },
  waiting_response: { label: 'Waiting', color: 'bg-orange-500/20 text-orange-400' },
  resolved: { label: 'Resolved', color: 'bg-green-500/20 text-green-400' },
  closed: { label: 'Closed', color: 'bg-slate-500/20 text-slate-400' },
};

const priorityConfig: Record<string, { label: string; color: string }> = {
  low: { label: 'Low', color: 'bg-slate-500/20 text-slate-400' },
  medium: { label: 'Medium', color: 'bg-blue-500/20 text-blue-400' },
  high: { label: 'High', color: 'bg-orange-500/20 text-orange-400' },
  urgent: { label: 'Urgent', color: 'bg-red-500/20 text-red-400' },
};

interface TicketManagementProps {
  userId?: string;
}

export const TicketManagement: React.FC<TicketManagementProps> = ({ userId }) => {

  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');

  // Reply state
  const [replyMessage, setReplyMessage] = useState('');

  useEffect(() => {
    fetchTickets();
  }, [filterStatus, filterPriority]);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filterStatus) params.set('status', filterStatus);
      if (filterPriority) params.set('priority', filterPriority);
      const response = await fetch(`/api/superadmin/tickets?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setTickets(data.data);
      }
    } catch (err) {
      setError('Failed to load tickets');
    } finally {
      setLoading(false);
    }
  };

  const fetchTicketDetail = async (ticketId: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/superadmin/tickets/${ticketId}`);
      const data = await response.json();
      if (data.success) {
        setSelectedTicket(data.data);
        setViewMode('detail');
      }
    } catch (err) {
      setError('Failed to load ticket details');
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async () => {
    if (!replyMessage.trim() || !selectedTicket) return;
    try {
      setSubmitting(true);
      const response = await fetch(`/api/superadmin/tickets/${selectedTicket.ticketId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, message: replyMessage.trim() }),
      });
      const data = await response.json();
      if (data.success) {
        setReplyMessage('');
        fetchTicketDetail(selectedTicket.ticketId);
      }
    } catch (err) {
      setError('Failed to send reply');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTicket = async (field: 'status' | 'priority', value: string) => {
    if (!selectedTicket) return;
    try {
      const response = await fetch(`/api/superadmin/tickets/${selectedTicket.ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      });
      const data = await response.json();
      if (data.success) {
        fetchTicketDetail(selectedTicket.ticketId);
        fetchTickets();
      }
    } catch (err) {
      setError('Failed to update ticket');
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  // Ticket detail view
  if (viewMode === 'detail' && selectedTicket) {
    const statusInfo = statusConfig[selectedTicket.status] || statusConfig.open;
    const priorityInfo = priorityConfig[selectedTicket.priority] || priorityConfig.medium;

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setViewMode('list'); setSelectedTicket(null); setReplyMessage(''); setError(null); }}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white">{selectedTicket.subject}</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityInfo.color}`}>
                {priorityInfo.label}
              </span>
              {selectedTicket.category && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-700 text-slate-300">
                  {selectedTicket.category}
                </span>
              )}
              <span className="text-xs text-slate-500">
                from <span className="text-slate-300">{selectedTicket.businessName || 'Unknown Business'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Status & Priority controls */}
        <div className="flex gap-4 bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-400 mb-1">Status</label>
            <select
              value={selectedTicket.status}
              onChange={(e) => handleUpdateTicket('status', e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_response">Waiting Response</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-400 mb-1">Priority</label>
            <select
              value={selectedTicket.priority}
              onChange={(e) => handleUpdateTicket('priority', e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        {/* Original description */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-white">
              {selectedTicket.createdByName || 'Owner'}
            </span>
            <span className="text-xs text-slate-500">{formatDate(selectedTicket.createdAt)}</span>
          </div>
          <p className="text-slate-300 text-sm whitespace-pre-wrap">{selectedTicket.description}</p>
        </div>

        {/* Replies thread */}
        {selectedTicket.replies.length > 0 && (
          <div className="space-y-3">
            {selectedTicket.replies.map((reply) => {
              const isSupport = reply.userType === 'superadmin';
              return (
                <div
                  key={reply.replyId}
                  className={`rounded-xl p-4 ${
                    isSupport
                      ? 'bg-indigo-500/10 border border-indigo-500/20'
                      : 'bg-slate-800 border border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium text-white">
                      {reply.userName || (isSupport ? 'Support' : 'Owner')}
                    </span>
                    {isSupport && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white uppercase">
                        Support
                      </span>
                    )}
                    <span className="text-xs text-slate-500">{formatDate(reply.createdAt)}</span>
                  </div>
                  <p className="text-slate-300 text-sm whitespace-pre-wrap">{reply.message}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Reply composer */}
        {selectedTicket.status !== 'closed' ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <textarea
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder="Write a reply as support..."
              rows={3}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none text-sm"
            />
            <div className="flex justify-end mt-2">
              <button
                onClick={handleReply}
                disabled={submitting || !replyMessage.trim()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg text-sm transition-all flex items-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Reply as Support
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-slate-500 text-sm">
            This ticket is closed.
          </div>
        )}
      </div>
    );
  }

  // Ticket list view
  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="waiting_response">Waiting Response</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
        <span className="text-xs text-slate-500 ml-auto">
          {tickets.length} ticket{tickets.length !== 1 ? 's' : ''}
        </span>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
        </div>
      ) : tickets.length === 0 ? (
        <div className="text-center py-12">
          <MessageSquare className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No tickets found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const statusInfo = statusConfig[ticket.status] || statusConfig.open;
            const priorityInfo = priorityConfig[ticket.priority] || priorityConfig.medium;

            return (
              <button
                key={ticket.ticketId}
                onClick={() => fetchTicketDetail(ticket.ticketId)}
                className="w-full text-left bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-white font-medium text-sm truncate">{ticket.subject}</h4>
                    <p className="text-slate-500 text-xs mt-0.5">
                      {ticket.businessName || 'Unknown Business'} — {ticket.createdByName || 'Unknown User'}
                    </p>
                    <p className="text-slate-400 text-xs mt-1 line-clamp-1">{ticket.description}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusInfo.color}`}>
                      {statusInfo.label}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${priorityInfo.color}`}>
                      {priorityInfo.label}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 mt-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDate(ticket.createdAt)}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    {ticket.replyCount} {ticket.replyCount === 1 ? 'reply' : 'replies'}
                  </span>
                  {ticket.lastReplyBy && (
                    <span className={ticket.lastReplyBy === 'support' ? 'text-indigo-400' : 'text-green-400'}>
                      Last: {ticket.lastReplyBy === 'support' ? 'Support' : 'Owner'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
