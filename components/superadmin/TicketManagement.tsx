import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, ArrowLeft, Send, Clock, Loader2, Filter, Search, UserCheck, Paperclip, Download, ChevronLeft, ChevronRight, BarChart3, Eye, EyeOff, Activity } from 'lucide-react';

interface Attachment {
  attachmentId: string;
  ticketId: string;
  replyId: string | null;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedByUserId: string | null;
  createdAt: string;
}

interface ActivityItem {
  activityId: string;
  ticketId: string;
  actorId: string | null;
  actorName: string | null;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

interface Ticket {
  ticketId: string;
  ticketNumber: number;
  businessId: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  category: string | null;
  ticketType: string;
  requesterName: string | null;
  requesterEmail: string | null;
  requesterPhone: string | null;
  assignedToUserId: string | null;
  assignedToName: string | null;
  firstResponseAt: string | null;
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
  isInternalNote: boolean;
  createdAt: string;
  userName: string;
  userType: string;
}

interface TicketDetail extends Ticket {
  createdByUserId: string;
  replies: Reply[];
  attachments: Attachment[];
  activity: ActivityItem[];
}

interface TicketStats {
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  byType: Record<string, number>;
  totalOpen: number;
  totalThisWeek: number;
  avgResolutionHours: number | null;
  avgFirstResponseHours: number | null;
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

const ticketTypeConfig: Record<string, string> = {
  question: 'Question',
  incident: 'Incident',
  problem: 'Problem',
  feature_request: 'Feature Request',
  training: 'Training',
};

const activityLabels: Record<string, string> = {
  created: 'Created ticket',
  reply_added: 'Added reply',
  internal_note_added: 'Added internal note',
  status_changed: 'Changed status',
  priority_changed: 'Changed priority',
  assigned: 'Assigned ticket',
  attachment_added: 'Added attachment',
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
  const [stats, setStats] = useState<TicketStats | null>(null);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  // Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterType, setFilterType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reply state
  const [replyMessage, setReplyMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Activity panel
  const [showActivity, setShowActivity] = useState(false);

  useEffect(() => {
    fetchTickets();
    fetchStats();
  }, [filterStatus, filterPriority, filterType, page]);

  // Debounced search
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      setPage(1);
      fetchTickets();
    }, 400);
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current); };
  }, [searchQuery]);

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/superadmin/tickets/stats');
      const data = await response.json();
      if (data.success) setStats(data.data);
    } catch (err) {
      // stats are not critical
    }
  };

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('limit', String(limit));
      params.set('offset', String((page - 1) * limit));
      if (filterStatus) params.set('status', filterStatus);
      if (filterPriority) params.set('priority', filterPriority);
      if (filterType) params.set('ticketType', filterType);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const response = await fetch(`/api/superadmin/tickets?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setTickets(data.data);
        if (data.pagination) {
          setTotal(data.pagination.total);
          setTotalPages(data.pagination.totalPages);
        }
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
        body: JSON.stringify({ userId, message: replyMessage.trim(), isInternalNote }),
      });
      const data = await response.json();
      if (data.success) {
        // Upload files if any
        if (replyFiles.length > 0) {
          const formData = new FormData();
          replyFiles.forEach(f => formData.append('files', f));
          formData.append('userId', userId || '');
          await fetch(`/api/support/tickets/${selectedTicket.ticketId}/attachments`, {
            method: 'POST',
            body: formData,
          });
        }
        setReplyMessage('');
        setIsInternalNote(false);
        setReplyFiles([]);
        fetchTicketDetail(selectedTicket.ticketId);
        fetchStats();
      }
    } catch (err) {
      setError('Failed to send reply');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTicket = async (updates: Record<string, string | null>) => {
    if (!selectedTicket) return;
    try {
      const response = await fetch(`/api/superadmin/tickets/${selectedTicket.ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...updates, userId }),
      });
      const data = await response.json();
      if (data.success) {
        fetchTicketDetail(selectedTicket.ticketId);
        fetchTickets();
        fetchStats();
      }
    } catch (err) {
      setError('Failed to update ticket');
    }
  };

  const handleAssignToMe = () => {
    if (userId) handleUpdateTicket({ assignedToUserId: userId });
  };

  const handleUnassign = () => {
    handleUpdateTicket({ assignedToUserId: null });
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Ticket detail view
  if (viewMode === 'detail' && selectedTicket) {
    const statusInfo = statusConfig[selectedTicket.status] || statusConfig.open;
    const priorityInfo = priorityConfig[selectedTicket.priority] || priorityConfig.medium;
    const ticketAttachments = selectedTicket.attachments || [];
    const activityLog = selectedTicket.activity || [];

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setViewMode('list'); setSelectedTicket(null); setReplyMessage(''); setError(null); setShowActivity(false); setIsInternalNote(false); setReplyFiles([]); }}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-white">
              <span className="text-slate-500 mr-2">#{selectedTicket.ticketNumber}</span>
              {selectedTicket.subject}
            </h3>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityInfo.color}`}>
                {priorityInfo.label}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-700 text-slate-300">
                {ticketTypeConfig[selectedTicket.ticketType] || selectedTicket.ticketType}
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

        {/* Requester info */}
        {(selectedTicket.requesterName || selectedTicket.requesterEmail || selectedTicket.requesterPhone) && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center gap-4 text-xs text-slate-400">
            {selectedTicket.requesterName && <span>Name: <span className="text-slate-200">{selectedTicket.requesterName}</span></span>}
            {selectedTicket.requesterEmail && <span>Email: <span className="text-slate-200">{selectedTicket.requesterEmail}</span></span>}
            {selectedTicket.requesterPhone && <span>Phone: <span className="text-slate-200">{selectedTicket.requesterPhone}</span></span>}
          </div>
        )}

        {/* Controls row: status, priority, assignment */}
        <div className="flex gap-4 bg-slate-900 border border-slate-800 rounded-xl p-4 flex-wrap">
          <div className="flex-1 min-w-[120px]">
            <label className="block text-xs font-medium text-slate-400 mb-1">Status</label>
            <select
              value={selectedTicket.status}
              onChange={(e) => handleUpdateTicket({ status: e.target.value })}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_response">Waiting Response</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          <div className="flex-1 min-w-[120px]">
            <label className="block text-xs font-medium text-slate-400 mb-1">Priority</label>
            <select
              value={selectedTicket.priority}
              onChange={(e) => handleUpdateTicket({ priority: e.target.value })}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-slate-400 mb-1">Assigned To</label>
            <div className="flex items-center gap-2">
              {selectedTicket.assignedToUserId ? (
                <>
                  <span className="text-sm text-white truncate">{selectedTicket.assignedToName || 'Assigned'}</span>
                  <button
                    onClick={handleUnassign}
                    className="text-xs text-red-400 hover:text-red-300 whitespace-nowrap"
                  >
                    Unassign
                  </button>
                </>
              ) : (
                <button
                  onClick={handleAssignToMe}
                  className="px-3 py-2 bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 rounded-lg text-sm font-medium transition-all flex items-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5" /> Assign to me
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Toggle activity */}
        <div className="flex justify-end">
          <button
            onClick={() => setShowActivity(!showActivity)}
            className="text-xs text-slate-400 hover:text-slate-300 flex items-center gap-1 transition-all"
          >
            <Activity className="w-3.5 h-3.5" />
            {showActivity ? 'Hide' : 'Show'} Activity Log ({activityLog.length})
          </button>
        </div>

        {/* Activity timeline */}
        {showActivity && activityLog.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-medium text-slate-400 mb-3 uppercase tracking-wide">Activity Log</h4>
            <div className="space-y-2">
              {activityLog.map((item) => (
                <div key={item.activityId} className="flex items-start gap-3 text-xs">
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-600 mt-1.5 shrink-0" />
                  <div className="flex-1">
                    <span className="text-slate-300">{activityLabels[item.action] || item.action}</span>
                    {item.oldValue && item.newValue && (
                      <span className="text-slate-500"> ({item.oldValue} &rarr; {item.newValue})</span>
                    )}
                    {!item.oldValue && item.newValue && (
                      <span className="text-slate-500"> ({item.newValue})</span>
                    )}
                    {item.actorName && <span className="text-slate-500"> by {item.actorName}</span>}
                  </div>
                  <span className="text-slate-600 whitespace-nowrap">{formatDate(item.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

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

        {/* Ticket-level attachments */}
        {ticketAttachments.filter(a => !a.replyId).length > 0 && (
          <div className="space-y-1">
            {ticketAttachments.filter(a => !a.replyId).map(att => (
              <a
                key={att.attachmentId}
                href={att.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs text-indigo-400 hover:text-indigo-300 bg-slate-800 rounded-lg px-3 py-2"
              >
                <Download className="w-3 h-3" />
                {att.fileName}
                <span className="text-slate-500">({formatFileSize(att.fileSize)})</span>
              </a>
            ))}
          </div>
        )}

        {/* Replies thread */}
        {selectedTicket.replies.length > 0 && (
          <div className="space-y-3">
            {selectedTicket.replies.map((reply) => {
              const isSupport = reply.userType === 'superadmin';
              const isInternal = reply.isInternalNote;
              const replyAttachments = ticketAttachments.filter(a => a.replyId === reply.replyId);
              return (
                <div
                  key={reply.replyId}
                  className={`rounded-xl p-4 ${
                    isInternal
                      ? 'bg-amber-500/10 border border-amber-500/20'
                      : isSupport
                        ? 'bg-indigo-500/10 border border-indigo-500/20'
                        : 'bg-slate-800 border border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium text-white">
                      {reply.userName || (isSupport ? 'Support' : 'Owner')}
                    </span>
                    {isInternal && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-600 text-white uppercase">
                        Internal Note
                      </span>
                    )}
                    {isSupport && !isInternal && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white uppercase">
                        Support
                      </span>
                    )}
                    <span className="text-xs text-slate-500">{formatDate(reply.createdAt)}</span>
                  </div>
                  <p className="text-slate-300 text-sm whitespace-pre-wrap">{reply.message}</p>
                  {replyAttachments.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {replyAttachments.map(att => (
                        <a
                          key={att.attachmentId}
                          href={att.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-xs text-indigo-400 hover:text-indigo-300"
                        >
                          <Download className="w-3 h-3" />
                          {att.fileName}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Reply composer */}
        {selectedTicket.status !== 'closed' ? (
          <div className={`border rounded-xl p-4 ${isInternalNote ? 'bg-amber-500/5 border-amber-500/20' : 'bg-slate-900 border-slate-800'}`}>
            {/* Internal note toggle */}
            <div className="flex items-center gap-3 mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInternalNote}
                  onChange={(e) => setIsInternalNote(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/50"
                />
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  {isInternalNote ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  Internal note {isInternalNote && '(not visible to owner)'}
                </span>
              </label>
            </div>
            <textarea
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder={isInternalNote ? 'Write an internal note...' : 'Write a reply as support...'}
              rows={3}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none text-sm"
            />

            {/* File attachment for reply */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  setReplyFiles(prev => [...prev, ...Array.from(e.target.files!)].slice(0, 5));
                }
              }}
            />
            {replyFiles.length > 0 && (
              <div className="mt-2 space-y-1">
                {replyFiles.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                    <Paperclip className="w-3 h-3" />
                    <span>{f.name}</span>
                    <button onClick={() => setReplyFiles(prev => prev.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-300">Remove</button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between mt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-slate-400 hover:text-slate-300 flex items-center gap-1"
              >
                <Paperclip className="w-3.5 h-3.5" /> Attach
              </button>
              <button
                onClick={handleReply}
                disabled={submitting || !replyMessage.trim()}
                className={`px-4 py-2 ${isInternalNote ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'} disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg text-sm transition-all flex items-center gap-2`}
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {isInternalNote ? 'Add Note' : 'Reply as Support'}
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
      {/* Stats bar */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-blue-400">{stats.totalOpen}</div>
            <div className="text-xs text-slate-500">Open Tickets</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-red-400">{stats.byPriority?.urgent || 0}</div>
            <div className="text-xs text-slate-500">Urgent</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-green-400">{stats.totalThisWeek}</div>
            <div className="text-xs text-slate-500">This Week</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-indigo-400">
              {stats.avgFirstResponseHours != null ? `${stats.avgFirstResponseHours}h` : '--'}
            </div>
            <div className="text-xs text-slate-500">Avg Response</div>
          </div>
        </div>
      )}

      {/* Search bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tickets by subject..."
          className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <Filter className="w-4 h-4 text-slate-400" />
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="waiting_response">Waiting Response</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={filterPriority}
          onChange={(e) => { setFilterPriority(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
        <select
          value={filterType}
          onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
        >
          <option value="">All Types</option>
          <option value="question">Question</option>
          <option value="incident">Incident</option>
          <option value="problem">Problem</option>
          <option value="feature_request">Feature Request</option>
          <option value="training">Training</option>
        </select>
        <span className="text-xs text-slate-500 ml-auto">
          {total} ticket{total !== 1 ? 's' : ''}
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
        <>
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
                      <h4 className="text-white font-medium text-sm truncate">
                        <span className="text-slate-500 mr-1.5">#{ticket.ticketNumber}</span>
                        {ticket.subject}
                      </h4>
                      <p className="text-slate-500 text-xs mt-0.5">
                        {ticket.businessName || 'Unknown Business'} — {ticket.createdByName || ticket.requesterName || 'Unknown User'}
                        {ticket.assignedToName && (
                          <span className="text-indigo-400 ml-2">Assigned: {ticket.assignedToName}</span>
                        )}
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
                      {ticket.ticketType && ticket.ticketType !== 'question' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-700 text-slate-300">
                          {ticketTypeConfig[ticket.ticketType] || ticket.ticketType}
                        </span>
                      )}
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

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-4">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 text-sm disabled:opacity-40 hover:bg-slate-700 transition-all flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <span className="text-sm text-slate-400">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 text-sm disabled:opacity-40 hover:bg-slate-700 transition-all flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
