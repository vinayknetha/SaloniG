import React, { useState, useEffect, useCallback } from 'react';
import {
  Lightbulb, TrendingUp, TrendingDown, Package, Percent, Target,
  ChevronDown, ChevronRight, Check, X, RotateCcw, Loader2,
  AlertTriangle, Clock, ArrowRight, RefreshCw, History, Filter,
} from 'lucide-react';
import type { Store } from '../types';

interface RecommendationData {
  recommendationId: string;
  storeId: string | null;
  storeName: string;
  recommendationType: string;
  category: string;
  title: string;
  description: string;
  currentValues: Record<string, any>;
  suggestedValues: Record<string, any>;
  supportingData: Record<string, any>;
  impactDescription: string;
  estimatedImpactPercent: number;
  estimatedImpactAmount: number;
  priority: 'high' | 'medium' | 'low';
  confidenceScore: number;
  status: 'pending' | 'approved' | 'rejected' | 'applied' | 'reverted';
  approvedAt?: string;
  appliedAt?: string;
  appliedResult?: any;
  rejectedReason?: string;
  expiresAt?: string;
  createdAt?: string;
}

interface Summary {
  total: number;
  pending: number;
  approved: number;
  applied: number;
  rejected: number;
  total_impact: number;
}

interface BatchHistory {
  batch_id: string;
  created_at: string;
  total_recs: number;
  applied: number;
  approved: number;
  rejected: number;
  status: string;
}

interface StoreInsightsProps {
  businessId?: string;
  stores: Store[];
}

const categories = [
  { key: 'all', label: 'All', icon: Filter },
  { key: 'pricing', label: 'Pricing', icon: TrendingUp, color: 'blue' },
  { key: 'combo', label: 'Combos', icon: Package, color: 'violet' },
  { key: 'discount', label: 'Discounts', icon: Percent, color: 'emerald' },
  { key: 'upsell', label: 'Upsell', icon: Target, color: 'amber' },
  { key: 'revenue', label: 'Revenue', icon: TrendingUp, color: 'pink' },
];

const priorityConfig = {
  high: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30', label: 'High' },
  medium: { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/30', label: 'Medium' },
  low: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30', label: 'Low' },
};

const categoryColors: Record<string, string> = {
  pricing: 'border-l-blue-500',
  combo: 'border-l-violet-500',
  discount: 'border-l-emerald-500',
  upsell: 'border-l-amber-500',
  revenue: 'border-l-pink-500',
};

const typeIcons: Record<string, any> = {
  price_increase: TrendingUp,
  price_decrease: TrendingDown,
  combo_suggestion: Package,
  discount_strategy: Percent,
  upsell: Target,
  revenue_optimization: TrendingUp,
};

export function StoreInsights({ businessId, stores }: StoreInsightsProps) {
  const [recommendations, setRecommendations] = useState<RecommendationData[]>([]);
  const [summary, setSummary] = useState<Summary>({ total: 0, pending: 0, approved: 0, applied: 0, rejected: 0, total_impact: 0 });
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStore, setSelectedStore] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [history, setHistory] = useState<BatchHistory[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editedPrices, setEditedPrices] = useState<Record<string, number>>({});

  const getEffectivePrice = (rec: RecommendationData): number => {
    return editedPrices[rec.recommendationId] ?? rec.suggestedValues?.price;
  };

  const getEffectiveImpact = (rec: RecommendationData): { amount: number; description: string } => {
    const editedPrice = editedPrices[rec.recommendationId];
    if (editedPrice === undefined || rec.currentValues?.price === undefined) {
      return { amount: rec.estimatedImpactAmount, description: rec.impactDescription };
    }
    const bookings = rec.supportingData?.bookingCount || 0;
    const priceDiff = editedPrice - rec.currentValues.price;
    const impact = Math.round(priceDiff * bookings * 0.9);
    return {
      amount: impact,
      description: `~${priceDiff >= 0 ? '+' : ''}Rs ${Math.round(impact)} estimated additional revenue`,
    };
  };

  const isAdvisory = (rec: RecommendationData): boolean => {
    if (rec.recommendationType === 'price_increase' || rec.recommendationType === 'price_decrease') return false;
    if (rec.recommendationType === 'combo_suggestion') return false;
    if (rec.recommendationType === 'discount_strategy' && rec.suggestedValues?.reminderEnabled !== undefined) return false;
    return true;
  };

  const getAdvisoryAction = (rec: RecommendationData): string => {
    if (rec.recommendationType === 'discount_strategy') {
      if (rec.currentValues?.dayName) {
        return `Offer ${rec.suggestedValues?.discountPercent || 20}% off on ${rec.currentValues.dayName}s. Instruct staff to apply the discount manually during billing on that day.`;
      }
      if (rec.title?.includes('Ladies Day')) {
        return `Pick your slowest day and run a "Ladies Day" promotion with ${rec.suggestedValues?.discountPercent || 25}% off female-oriented services. Share on WhatsApp/social media to attract clientele.`;
      }
      return 'Review and implement this discount strategy manually at your stores.';
    }
    if (rec.recommendationType === 'upsell') {
      return `Train staff to suggest "${rec.suggestedValues?.pairWith || 'add-on'}" customers also try "${rec.currentValues?.serviceName}" at Rs ${rec.suggestedValues?.addonPrice}. Add a prompt card near the billing counter.`;
    }
    if (rec.recommendationType === 'revenue_optimization') {
      if (rec.title?.includes('Promotional')) {
        return `Run a promotional campaign (WhatsApp blasts, local flyers, social media) targeting the area around ${rec.storeName}. Consider a grand re-opening or festival offer.`;
      }
      return `Focus on upselling premium services at this store. Train staff to recommend add-ons and higher-tier services to close the gap.`;
    }
    return 'Implement this recommendation manually at your stores.';
  };

  const fetchRecommendations = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId });
      if (selectedStore !== 'all') params.set('storeId', selectedStore);
      const res = await fetch(`/api/insights/recommendations?${params}`);
      const data = await res.json();
      if (data.success) {
        setRecommendations(data.data.recommendations || []);
        setSummary(data.data.summary || { total: 0, pending: 0, approved: 0, applied: 0, rejected: 0, total_impact: 0 });
      }
    } catch (err) {
      console.error('Failed to fetch recommendations:', err);
    } finally {
      setLoading(false);
    }
  }, [businessId, selectedStore]);

  const fetchHistory = useCallback(async () => {
    if (!businessId) return;
    try {
      const res = await fetch(`/api/insights/history?businessId=${businessId}`);
      const data = await res.json();
      if (data.success) setHistory(data.data || []);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  }, [businessId]);

  useEffect(() => { fetchRecommendations(); }, [fetchRecommendations]);

  const handleGenerate = async () => {
    if (!businessId) return;
    setGenerating(true);
    try {
      const body: any = { businessId };
      if (selectedStore !== 'all') body.storeIds = [selectedStore];
      const res = await fetch(`/api/insights/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        await fetchRecommendations();
        setSelectedIds(new Set());
      }
    } catch (err) {
      console.error('Failed to generate insights:', err);
    } finally {
      setGenerating(false);
    }
  };

  const handleBulkAction = async (action: 'approve' | 'reject') => {
    if (!businessId || selectedIds.size === 0) return;
    try {
      // Collect edits for selected recommendations
      const edits: Record<string, { suggestedValues: any; estimatedImpactAmount: number; impactDescription: string }> = {};
      for (const id of selectedIds) {
        if (editedPrices[id] !== undefined) {
          const rec = recommendations.find(r => r.recommendationId === id);
          if (rec) {
            const eff = getEffectiveImpact(rec);
            edits[id] = {
              suggestedValues: { ...rec.suggestedValues, price: editedPrices[id] },
              estimatedImpactAmount: eff.amount,
              impactDescription: eff.description,
            };
          }
        }
      }
      const res = await fetch(`/api/insights/recommendations/bulk-action`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, recommendationIds: Array.from(selectedIds), action, edits }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchRecommendations();
        setSelectedIds(new Set());
      }
    } catch (err) {
      console.error(`Failed to ${action}:`, err);
    }
  };

  const handleApply = async () => {
    if (!businessId) return;
    const approvedIds = recommendations.filter(r => r.status === 'approved').map(r => r.recommendationId);
    if (approvedIds.length === 0) return;

    setApplying(true);
    try {
      const res = await fetch(`/api/insights/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, recommendationIds: approvedIds }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchRecommendations();
        setSelectedIds(new Set());
      }
    } catch (err) {
      console.error('Failed to apply:', err);
    } finally {
      setApplying(false);
    }
  };

  const handleRevert = async (recId: string) => {
    if (!businessId) return;
    try {
      const res = await fetch(`/api/insights/revert/${recId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId }),
      });
      const data = await res.json();
      if (data.success) await fetchRecommendations();
    } catch (err) {
      console.error('Failed to revert:', err);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const visible = filteredRecs.filter(r => r.status === 'pending');
    if (selectedIds.size === visible.length && visible.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visible.map(r => r.recommendationId)));
    }
  };

  const filteredRecs = recommendations.filter(r => {
    if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  const pendingSelected = Array.from(selectedIds).filter(id =>
    recommendations.find(r => r.recommendationId === id && r.status === 'pending')
  ).length;

  const approvedCount = recommendations.filter(r => r.status === 'approved').length;

  return (
    <div className="min-h-screen bg-slate-950 p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-yellow-500/20">
            <Lightbulb className="w-6 h-6 text-yellow-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Store Insights</h1>
            <p className="text-sm text-slate-400">Data-driven recommendations for your stores</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedStore}
            onChange={e => setSelectedStore(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 focus:ring-yellow-500 focus:border-yellow-500"
          >
            <option value="all">All Stores</option>
            {stores.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-600 to-yellow-700 hover:from-yellow-500 hover:to-yellow-600 rounded-lg font-medium transition-all disabled:opacity-50"
            style={{ color: '#ffffff' }}
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {generating ? 'Analyzing...' : 'Generate Insights'}
          </button>
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: summary.total, color: 'text-slate-300' },
          { label: 'Pending', value: summary.pending, color: 'text-yellow-400' },
          { label: 'Approved', value: summary.approved, color: 'text-green-400' },
          { label: 'Applied', value: summary.applied, color: 'text-blue-400' },
          { label: 'Est. Impact', value: `Rs ${Math.round(Number(summary.total_impact) || 0).toLocaleString('en-IN')}`, color: 'text-emerald-400' },
        ].map(item => (
          <div key={item.label} className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-500 uppercase tracking-wider">{item.label}</p>
            <p className={`text-lg font-bold ${item.color}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Category Tabs + Status Filter */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex gap-1 overflow-x-auto pb-1">
          {categories.map(cat => (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                selectedCategory === cat.key
                  ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                  : 'bg-slate-800/50 text-slate-400 border border-slate-700/50 hover:border-slate-600'
              }`}
            >
              <cat.icon className="w-3.5 h-3.5" />
              {cat.label}
            </button>
          ))}
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-slate-300 text-sm rounded-lg px-3 py-1.5"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="applied">Applied</option>
          <option value="rejected">Rejected</option>
          <option value="reverted">Reverted</option>
        </select>
      </div>

      {/* Select All */}
      {filteredRecs.some(r => r.status === 'pending') && (
        <div className="flex items-center gap-2">
          <button onClick={toggleSelectAll} className="text-sm text-slate-400 hover:text-white transition-colors">
            {selectedIds.size > 0 ? 'Deselect All' : 'Select All Pending'}
          </button>
        </div>
      )}

      {/* Recommendations List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
        </div>
      ) : filteredRecs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Lightbulb className="w-12 h-12 text-slate-600 mb-3" />
          <p className="text-slate-400 text-lg font-medium">No recommendations yet</p>
          <p className="text-slate-500 text-sm mt-1">Click "Generate Insights" to analyze your store data</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecs.map(rec => {
            const IconComponent = typeIcons[rec.recommendationType] || Lightbulb;
            const priority = priorityConfig[rec.priority];
            const borderColor = categoryColors[rec.category] || 'border-l-slate-500';
            const isPending = rec.status === 'pending';
            const isApplied = rec.status === 'applied';

            return (
              <div
                key={rec.recommendationId}
                className={`bg-slate-800/80 border border-slate-700/50 rounded-xl p-4 border-l-4 ${borderColor} transition-all hover:border-slate-600/80 ${
                  selectedIds.has(rec.recommendationId) ? 'ring-1 ring-yellow-500/50' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Checkbox */}
                  {isPending && (
                    <button
                      onClick={() => toggleSelect(rec.recommendationId)}
                      className={`mt-1 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                        selectedIds.has(rec.recommendationId)
                          ? 'bg-yellow-500 border-yellow-500'
                          : 'border-slate-600 hover:border-yellow-500'
                      }`}
                    >
                      {selectedIds.has(rec.recommendationId) && <Check className="w-3 h-3 text-white" />}
                    </button>
                  )}

                  {/* Icon */}
                  <div className={`p-2 rounded-lg flex-shrink-0 ${
                    rec.category === 'pricing' ? 'bg-blue-500/20' :
                    rec.category === 'combo' ? 'bg-violet-500/20' :
                    rec.category === 'discount' ? 'bg-emerald-500/20' :
                    rec.category === 'upsell' ? 'bg-amber-500/20' :
                    'bg-pink-500/20'
                  }`}>
                    <IconComponent className={`w-4 h-4 ${
                      rec.category === 'pricing' ? 'text-blue-400' :
                      rec.category === 'combo' ? 'text-violet-400' :
                      rec.category === 'discount' ? 'text-emerald-400' :
                      rec.category === 'upsell' ? 'text-amber-400' :
                      'text-pink-400'
                    }`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-white font-medium text-sm">{rec.title}</h3>
                        <p className="text-slate-500 text-xs mt-0.5">{rec.storeName}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${priority.bg} ${priority.text} ${priority.border} border`}>
                          {priority.label}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          rec.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                          rec.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                          rec.status === 'applied' ? 'bg-blue-500/20 text-blue-400' :
                          rec.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                          'bg-slate-500/20 text-slate-400'
                        }`}>
                          {rec.status === 'applied' && isAdvisory(rec) ? 'noted' : rec.status}
                        </span>
                        {isAdvisory(rec) && rec.status === 'pending' && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-600/30 text-slate-400 border border-slate-600/30">
                            advisory
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-slate-400 text-sm mt-1.5">{rec.description}</p>

                    {/* Advisory badge for non-automated recommendations */}
                    {isAdvisory(rec) && (
                      <div className="mt-2 flex items-start gap-2 bg-slate-700/40 border border-slate-600/30 rounded-lg p-2.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-amber-400 font-medium">Manual Action Required</p>
                          <p className="text-xs text-slate-400 mt-0.5">{getAdvisoryAction(rec)}</p>
                        </div>
                      </div>
                    )}

                    {/* Current vs Suggested (editable for pricing) */}
                    {(rec.currentValues?.price !== undefined && rec.suggestedValues?.price !== undefined) && (
                      <div className="flex items-center gap-2 mt-2 text-sm">
                        <span className="text-slate-500">Rs {rec.currentValues.price}</span>
                        <ArrowRight className="w-3 h-3 text-slate-600" />
                        {isPending ? (
                          <div className="flex items-center gap-1">
                            <span className="text-slate-500 text-xs">Rs</span>
                            <input
                              type="number"
                              value={getEffectivePrice(rec)}
                              onChange={e => {
                                const val = parseInt(e.target.value) || 0;
                                setEditedPrices(prev => ({ ...prev, [rec.recommendationId]: val }));
                              }}
                              className="w-20 bg-slate-700 border border-slate-600 text-emerald-400 font-medium text-sm rounded px-2 py-0.5 focus:ring-1 focus:ring-yellow-500 focus:border-yellow-500 outline-none"
                            />
                            {editedPrices[rec.recommendationId] !== undefined && editedPrices[rec.recommendationId] !== rec.suggestedValues.price && (
                              <button
                                onClick={() => setEditedPrices(prev => { const n = { ...prev }; delete n[rec.recommendationId]; return n; })}
                                className="text-slate-500 hover:text-slate-300 text-xs ml-1"
                                title="Reset to suggested"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-emerald-400 font-medium">Rs {rec.suggestedValues.price}</span>
                        )}
                      </div>
                    )}

                    {rec.suggestedValues?.comboPrice && (
                      <div className="flex items-center gap-2 mt-2 text-sm">
                        <span className="text-emerald-400 font-medium">Combo: Rs {rec.suggestedValues.comboPrice}</span>
                        <span className="text-slate-500">(save Rs {rec.suggestedValues.savings})</span>
                      </div>
                    )}

                    {/* Impact + Confidence */}
                    <div className="flex items-center gap-4 mt-2">
                      <span className="text-xs text-emerald-400">{getEffectiveImpact(rec).description}</span>
                      <div className="flex items-center gap-1">
                        <div className="w-16 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              rec.confidenceScore >= 80 ? 'bg-green-500' :
                              rec.confidenceScore >= 60 ? 'bg-yellow-500' :
                              'bg-red-500'
                            }`}
                            style={{ width: `${rec.confidenceScore}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-500">{Math.round(rec.confidenceScore)}%</span>
                      </div>
                    </div>

                    {/* Revert button for applied */}
                    {isApplied && rec.appliedResult?.action !== 'advisory_noted' && (
                      <button
                        onClick={() => handleRevert(rec.recommendationId)}
                        className="flex items-center gap-1 mt-2 text-xs text-slate-400 hover:text-red-400 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Revert
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Action Bar */}
      {(pendingSelected > 0 || approvedCount > 0) && (
        <div className="sticky bottom-4 bg-slate-800 border border-slate-700 rounded-xl p-3 flex items-center justify-between shadow-2xl">
          <div className="text-sm text-slate-400">
            {pendingSelected > 0 && `${pendingSelected} selected`}
          </div>
          <div className="flex items-center gap-2">
            {pendingSelected > 0 && (
              <>
                <button
                  onClick={() => handleBulkAction('approve')}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg text-sm font-medium transition-colors"
                  style={{ color: '#ffffff' }}
                >
                  <Check className="w-4 h-4" />
                  Approve ({pendingSelected})
                </button>
                <button
                  onClick={() => handleBulkAction('reject')}
                  className="flex items-center gap-1.5 px-4 py-2 bg-red-600/80 hover:bg-red-500 rounded-lg text-sm font-medium transition-colors"
                  style={{ color: '#ffffff' }}
                >
                  <X className="w-4 h-4" />
                  Reject
                </button>
              </>
            )}
            {approvedCount > 0 && (
              <button
                onClick={handleApply}
                disabled={applying}
                className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-yellow-600 to-yellow-700 hover:from-yellow-500 hover:to-yellow-600 rounded-lg text-sm font-medium transition-all disabled:opacity-50"
                style={{ color: '#ffffff' }}
              >
                {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Apply Approved ({approvedCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* History Section */}
      <div className="border-t border-slate-800 pt-4">
        <button
          onClick={() => { setShowHistory(!showHistory); if (!showHistory) fetchHistory(); }}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
        >
          {showHistory ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          <History className="w-4 h-4" />
          <span className="text-sm font-medium">Past Analyses</span>
        </button>

        {showHistory && (
          <div className="mt-3 space-y-2">
            {history.length === 0 ? (
              <p className="text-sm text-slate-500 pl-6">No previous analyses</p>
            ) : (
              history.map(batch => (
                <div key={batch.batch_id} className="bg-slate-800/50 border border-slate-700/30 rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">
                      {new Date(batch.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${
                        batch.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-slate-600/20 text-slate-500'
                      }`}>{batch.status}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {batch.total_recs} recommendations - {batch.applied} applied, {batch.approved} approved, {batch.rejected} rejected
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
