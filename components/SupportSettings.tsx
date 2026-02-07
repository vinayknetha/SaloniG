import React, { useState, useEffect } from 'react';
import { MessageSquare, Plus, ArrowLeft, Send, Clock, AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface Ticket {
  ticketId: string;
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
  businessId: string;
  createdByUserId: string;
  replies: Reply[];
}

type ViewMode = 'list' | 'create' | 'detail';

const statusConfig: Record<string, { label: string; color: string }> = {
  open: { label: 'Open', color: 'bg-blue-500/20 text-blue-400' },
  in_progress: { label: 'In Progress', color: 'bg-yellow-500/20 text-yellow-400' },
  waiting_response: { label: 'Waiting Response', color: 'bg-orange-500/20 text-orange-400' },
  resolved: { label: 'Resolved', color: 'bg-green-500/20 text-green-400' },
  closed: { label: 'Closed', color: 'bg-slate-500/20 text-slate-400' },
};

const priorityConfig: Record<string, { label: string; color: string }> = {
  low: { label: 'Low', color: 'bg-slate-500/20 text-slate-400' },
  medium: { label: 'Medium', color: 'bg-blue-500/20 text-blue-400' },
  high: { label: 'High', color: 'bg-orange-500/20 text-orange-400' },
  urgent: { label: 'Urgent', color: 'bg-red-500/20 text-red-400' },
};

interface SupportSettingsProps {
  businessId?: string;
  userId?: string;
}

export const SupportSettings: React.FC<SupportSettingsProps> = ({ businessId, userId }) => {

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create form state
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [category, setCategory] = useState('');

  // Reply state
  const [replyMessage, setReplyMessage] = useState('');

  useEffect(() => {
    if (businessId) fetchTickets();
  }, [businessId]);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/support/tickets?businessId=${businessId}`);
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
      const response = await fetch(`/api/support/tickets/${ticketId}?businessId=${businessId}`);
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

  const handleCreateTicket = async () => {
    if (!subject.trim() || !description.trim()) {
      setError('Subject and description are required');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const response = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          userId,
          subject: subject.trim(),
          description: description.trim(),
          priority,
          category: category.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setSubject('');
        setDescription('');
        setPriority('medium');
        setCategory('');
        setViewMode('list');
        fetchTickets();
      } else {
        setError(data.message || 'Failed to create ticket');
      }
    } catch (err) {
      setError('Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async () => {
    if (!replyMessage.trim() || !selectedTicket) return;
    try {
      setSubmitting(true);
      const response = await fetch(`/api/support/tickets/${selectedTicket.ticketId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          userId,
          message: replyMessage.trim(),
        }),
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

  const handleUpdateStatus = async (status: string) => {
    if (!selectedTicket) return;
    try {
      const response = await fetch(`/api/support/tickets/${selectedTicket.ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, status }),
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

  const canReply = selectedTicket && !['closed', 'resolved'].includes(selectedTicket.status);

  // Empty state
  if (!loading && viewMode === 'list' && tickets.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="text-center">
          <MessageSquare className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Support Tickets</h2>
          <p className="text-slate-400 mb-6">Need help? Create a support ticket and our team will assist you.</p>
          <button
            onClick={() => setViewMode('create')}
            className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl transition-all"
          >
            Create Your First Ticket
          </button>
        </div>
      </div>
    );
  }

  // Create form
  if (viewMode === 'create') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => { setViewMode('list'); setError(null); }}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-bold text-white">Create Support Ticket</h2>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your issue"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50"
              maxLength={255}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your issue in detail..."
              rows={5}
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-green-500/50"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Category (optional)</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Billing, Feature Request"
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleCreateTicket}
              disabled={submitting || !subject.trim() || !description.trim()}
              className="px-6 py-3 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all flex items-center gap-2"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Ticket
            </button>
            <button
              onClick={() => { setViewMode('list'); setError(null); }}
              className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Ticket detail view
  if (viewMode === 'detail' && selectedTicket) {
    const statusInfo = statusConfig[selectedTicket.status] || statusConfig.open;
    const priorityInfo = priorityConfig[selectedTicket.priority] || priorityConfig.medium;

    return (
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => { setViewMode('list'); setSelectedTicket(null); setReplyMessage(''); setError(null); }}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">{selectedTicket.subject}</h2>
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
            </div>
          </div>
        </div>

        {/* Owner actions: resolve/close */}
        {canReply && (
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => handleUpdateStatus('resolved')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-green-600/20 text-green-400 hover:bg-green-600/30 transition-all flex items-center gap-1"
            >
              <CheckCircle className="w-3.5 h-3.5" /> Mark Resolved
            </button>
            <button
              onClick={() => handleUpdateStatus('closed')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-600/20 text-slate-400 hover:bg-slate-600/30 transition-all flex items-center gap-1"
            >
              <XCircle className="w-3.5 h-3.5" /> Close Ticket
            </button>
          </div>
        )}

        {/* Original description */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-white">You</span>
            <span className="text-xs text-slate-500">{formatDate(selectedTicket.createdAt)}</span>
          </div>
          <p className="text-slate-300 text-sm whitespace-pre-wrap">{selectedTicket.description}</p>
        </div>

        {/* Replies thread */}
        {selectedTicket.replies.length > 0 && (
          <div className="space-y-3 mb-4">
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
                      {reply.userName || (isSupport ? 'Support' : 'You')}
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
        {canReply ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <textarea
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder="Write a reply..."
              rows={3}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 resize-none text-sm"
            />
            <div className="flex justify-end mt-2">
              <button
                onClick={handleReply}
                disabled={submitting || !replyMessage.trim()}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg text-sm transition-all flex items-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send Reply
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-slate-500 text-sm">
            This ticket is {selectedTicket.status === 'closed' ? 'closed' : 'resolved'}.
          </div>
        )}
      </div>
    );
  }

  // Ticket list view
  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Support Tickets</h2>
        <button
          onClick={() => setViewMode('create')}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl transition-all flex items-center gap-2 text-sm"
        >
          <Plus className="w-4 h-4" /> New Ticket
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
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
                    <h3 className="text-white font-medium text-sm truncate">{ticket.subject}</h3>
                    <p className="text-slate-400 text-xs mt-1 line-clamp-2">{ticket.description}</p>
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
                  {ticket.lastReplyBy === 'support' && (
                    <span className="text-indigo-400 font-medium">Support replied</span>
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
