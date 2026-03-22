import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ArrowRight, Gift, PartyPopper, Percent, Scissors, Cake, UserX, Sparkles, Users as UsersIcon, Send, Clock, Check, Loader2, ChevronDown, MessageSquare, Mail, Smartphone, Bell, Calendar, Eye, Plus, X, RefreshCw, Copy } from 'lucide-react';
import { useToast } from '../src/contexts/ToastContext';

interface CampaignCreatorProps {
  businessId: string;
  onBack: () => void;
}

interface Template {
  id: string;
  templateName: string;
  campaignType: string;
  channel: string;
  messageContent: string;
  ctaText: string;
  isSystem: boolean;
}

interface AudiencePreview {
  count: number;
  total: number;
  preview: { id: string; name: string; phone: string; email: string; rewardPoints: number; lastVisit: string; isVip: boolean }[];
}

const CAMPAIGN_TYPES = [
  { id: 'rewards_reminder', label: 'Rewards Reminder', icon: Gift, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30', desc: 'Remind customers about unused reward points' },
  { id: 'festival_offer', label: 'Festival Offer', icon: PartyPopper, color: 'text-pink-400', bg: 'bg-pink-500/10', border: 'border-pink-500/30', desc: 'Special offers for festivals and holidays' },
  { id: 'discount_promotion', label: 'Discount Promo', icon: Percent, color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30', desc: 'Run discounts and promotions' },
  { id: 'service_due', label: 'Service Reminder', icon: Scissors, color: 'text-indigo-400', bg: 'bg-indigo-500/10', border: 'border-indigo-500/30', desc: 'Remind about overdue services' },
  { id: 'birthday_anniversary', label: 'Birthday Wishes', icon: Cake, color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/30', desc: 'Birthday and anniversary greetings' },
  { id: 'inactive_reengagement', label: 'Win-Back', icon: UserX, color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/30', desc: 'Re-engage inactive customers' },
  { id: 'new_service', label: 'New Service', icon: Sparkles, color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', desc: 'Announce new services' },
  { id: 'referral', label: 'Referral', icon: UsersIcon, color: 'text-violet-400', bg: 'bg-violet-500/10', border: 'border-violet-500/30', desc: 'Referral reward campaigns' },
];

const AUDIENCE_TYPES = [
  { id: 'all', label: 'All Customers', desc: 'Everyone opted in to marketing' },
  { id: 'reward_points', label: 'With Reward Points', desc: 'Customers with available points', hasInput: true, inputLabel: 'Min points', inputKey: 'minPoints' },
  { id: 'inactive_days', label: 'Inactive Customers', desc: 'Haven\'t visited in X days', hasInput: true, inputLabel: 'Inactive days', inputKey: 'days' },
  { id: 'recent_visitors', label: 'Recent Visitors', desc: 'Visited in last X days', hasInput: true, inputLabel: 'Last X days', inputKey: 'days' },
  { id: 'vip', label: 'VIP Customers', desc: 'Customers marked as VIP' },
  { id: 'birthday_month', label: 'Birthday This Month', desc: 'Customers with birthday this month' },
];

// Auto-filled per recipient (not editable by user)
const AUTO_PLACEHOLDERS = [
  { tag: '{Customer Name}', label: 'Customer Name', desc: 'Auto-filled per recipient' },
  { tag: '{Reward Points}', label: 'Reward Points', desc: 'Auto-filled from loyalty points' },
];

// Editable by user (campaign-level values)
const EDITABLE_PLACEHOLDERS = [
  { tag: '{Business Name}', label: 'Business Name', defaultValue: 'Like Me Salon' },
  { tag: '{Offer Expiry Date}', label: 'Offer Expiry Date', defaultValue: 'March 31, 2026' },
  { tag: '{Festival Name}', label: 'Festival Name', defaultValue: 'Diwali' },
  { tag: '{Discount Value}', label: 'Discount Value (%)', defaultValue: '20' },
  { tag: '{Service Name}', label: 'Service Name', defaultValue: 'Hair Spa' },
  { tag: '{Eligible Services}', label: 'Eligible Services', defaultValue: 'all beauty services' },
  { tag: '{Offer Details}', label: 'Offer Details', defaultValue: '20% off on your next visit' },
  { tag: '{Phone Number}', label: 'Phone Number', defaultValue: '9876543210' },
  { tag: '{Location Address}', label: 'Location Address', defaultValue: 'MG Road, Bangalore' },
];

const ALL_PLACEHOLDERS = [...AUTO_PLACEHOLDERS, ...EDITABLE_PLACEHOLDERS];

const CHANNELS = [
  { id: 'sms', label: 'SMS', icon: MessageSquare },
  { id: 'whatsapp', label: 'WhatsApp', icon: Smartphone },
  { id: 'email', label: 'Email', icon: Mail },
];

interface Campaign {
  id: string;
  name: string;
  campaignType: string;
  channel: string;
  status: string;
  messageContent: string;
  recipientCount: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  sentAt: string;
  createdAt: string;
}

export const CampaignCreator: React.FC<CampaignCreatorProps> = ({ businessId, onBack }) => {
  const toast = useToast();
  // ── All State Declarations (hooks must be before any return) ──
  const [view, setView] = useState<'home' | 'create' | 'detail'>('home');
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [pastCampaigns, setPastCampaigns] = useState<Campaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);

  // Fetch past campaigns
  useEffect(() => {
    const fetchCampaigns = async () => {
      if (!businessId) return;
      try {
        const res = await fetch(`/api/campaigns?businessId=${businessId}`);
        if (res.ok) setPastCampaigns(await res.json());
      } catch {}
      setLoadingCampaigns(false);
    };
    fetchCampaigns();
  }, [businessId]);

  // ── Wizard States ──
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [campaignType, setCampaignType] = useState('');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [campaignName, setCampaignName] = useState('');
  const [messageContent, setMessageContent] = useState('');
  const [ctaText, setCtaText] = useState('Book Now');
  const [channel, setChannel] = useState('sms');
  const [audienceType, setAudienceType] = useState('all');
  const [audienceInput, setAudienceInput] = useState('');
  const [audiencePreview, setAudiencePreview] = useState<AudiencePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [sendNow, setSendNow] = useState(true);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [sentResult, setSentResult] = useState<{ recipientCount: number } | null>(null);
  const [placeholderValues, setPlaceholderValues] = useState<Record<string, string>>(() => {
    const vals: Record<string, string> = {};
    EDITABLE_PLACEHOLDERS.forEach(p => { vals[p.tag] = p.defaultValue; });
    return vals;
  });

  const renderPreview = (msg: string) => {
    let result = msg;
    EDITABLE_PLACEHOLDERS.forEach(p => {
      result = result.replace(new RegExp(p.tag.replace(/[{}]/g, '\\$&'), 'g'), placeholderValues[p.tag] || p.defaultValue);
    });
    return result;
  };

  useEffect(() => {
    if (!campaignType) return;
    const fetchTemplates = async () => {
      try {
        const res = await fetch(`/api/campaign-templates?businessId=${businessId}&campaignType=${campaignType}&channel=${channel}`);
        if (res.ok) setTemplates(await res.json());
      } catch { }
    };
    fetchTemplates();
  }, [campaignType, channel, businessId]);

  const previewAudience = useCallback(async () => {
    if (!businessId) return;
    setPreviewLoading(true);
    try {
      const criteria: any = { type: audienceType };
      if (audienceInput) criteria[audienceType === 'reward_points' ? 'minPoints' : 'days'] = parseInt(audienceInput);
      const res = await fetch('/api/campaigns/audience-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, criteria: audienceType === 'all' ? null : criteria }),
      });
      if (res.ok) setAudiencePreview(await res.json());
    } catch (e) { console.error('Audience preview failed:', e); }
    setPreviewLoading(false);
  }, [businessId, audienceType, audienceInput]);

  useEffect(() => { if (step === 5) previewAudience(); }, [step, audienceType, audienceInput]);

  const handleSelectTemplate = (t: Template) => {
    setSelectedTemplate(t);
    setMessageContent(t.messageContent);
    setCtaText(t.ctaText || 'Book Now');
    setCampaignName(t.templateName);
  };

  const insertPlaceholder = (p: string) => {
    setMessageContent(prev => prev + ' ' + p);
  };

  const rerunCampaign = (campaign: Campaign) => {
    setView('create');
    setCampaignType(campaign.campaignType);
    setMessageContent(campaign.messageContent);
    setCampaignName(campaign.name + ' (copy)');
    setChannel(campaign.channel);
    setStep(3);
  };

  const handleSend = async () => {
    setSending(true);
    try {
      const criteria: any = { type: audienceType };
      if (audienceInput) criteria[audienceType === 'reward_points' ? 'minPoints' : 'days'] = parseInt(audienceInput);
      const createRes = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId, name: campaignName, campaignType, channel, messageContent,
          targetCriteria: audienceType === 'all' ? null : criteria,
          scheduledAt: sendNow ? null : `${scheduledDate}T${scheduledTime}:00`,
          ctaText,
        }),
      });
      const createData = await createRes.json();
      if (!createData.success) { setSending(false); return; }
      if (sendNow) {
        const sendRes = await fetch(`/api/campaigns/${createData.id}/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ businessId }),
        });
        const sendData = await sendRes.json();
        setSentResult({ recipientCount: sendData.recipientCount || 0 });
      } else {
        setSentResult({ recipientCount: audiencePreview?.count || 0 });
      }
      setStep(8);
    } catch { }
    setSending(false);
  };

  const typeInfo = CAMPAIGN_TYPES.find(t => t.id === campaignType);
  const totalSteps = 7;

  // ── Helper Functions ──
  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string }> = {
      draft: { bg: 'bg-slate-500/20', text: 'text-slate-400' },
      scheduled: { bg: 'bg-blue-500/20', text: 'text-blue-400' },
      sending: { bg: 'bg-amber-500/20', text: 'text-amber-400' },
      sent: { bg: 'bg-emerald-500/20', text: 'text-emerald-400' },
      failed: { bg: 'bg-red-500/20', text: 'text-red-400' },
      cancelled: { bg: 'bg-slate-500/20', text: 'text-slate-500' },
    };
    return badges[status] || badges.draft;
  };

  const typeLabel = (type: string) => CAMPAIGN_TYPES.find(t => t.id === type)?.label || type;

  // Generate unique duplicate name (prevents "Festival Offer (copy) (copy)")
  const getUniqueCopyName = (baseName: string) => {
    const cleanName = baseName.replace(/\s*\(copy\s*\d*\)\s*$/i, '').trim();
    const existingNames = new Set([
      ...templates.map(t => t.templateName.toLowerCase()),
      ...pastCampaigns.map(c => c.name.toLowerCase()),
    ]);
    let copyName = `${cleanName} (copy)`;
    let counter = 2;
    while (existingNames.has(copyName.toLowerCase())) {
      copyName = `${cleanName} (copy ${counter})`;
      counter++;
    }
    return copyName;
  };

  const saveAsTemplate = async () => {
    if (!campaignName || !messageContent) return;
    setSavingTemplate(true);
    try {
      const res = await fetch('/api/campaign-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          templateName: campaignName,
          campaignType: campaignType || 'promotion',
          channel,
          messageContent,
          ctaText,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTemplateSaved(true);
        // Refresh templates list
        const tmplRes = await fetch(`/api/campaign-templates?businessId=${businessId}&campaignType=${campaignType}&channel=${channel}`);
        if (tmplRes.ok) setTemplates(await tmplRes.json());
        setTimeout(() => setTemplateSaved(false), 3000);
      } else {
        toast.error(data.message || 'Failed to save template');
      }
    } catch { }
    setSavingTemplate(false);
  };

  const duplicateTemplate = (t: Template, e: React.MouseEvent) => {
    e.stopPropagation(); // Don't trigger the parent button's onClick
    const newName = getUniqueCopyName(t.templateName);
    setMessageContent(t.messageContent);
    setCtaText(t.ctaText || 'Book Now');
    setCampaignName(newName);
    setChannel(t.channel);
    setStep(3);
  };

  // Campaign Home View
  if (view === 'home') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-black text-white">Campaigns</h1>
              <p className="text-slate-400 text-sm">Create & manage marketing campaigns</p>
            </div>
          </div>
        </div>

        {/* Create Campaign CTA */}
        <button
          onClick={() => { setView('create'); setStep(1); }}
          className="w-full p-6 bg-indigo-600 hover:bg-indigo-500 rounded-2xl text-left transition-all group"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-xl group-hover:bg-white/20 transition-colors">
              <Plus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Create New Campaign</h2>
              <p className="text-indigo-200 text-sm">Send offers, reminders & promotions to your customers</p>
            </div>
            <ArrowRight className="w-5 h-5 text-white/60 ml-auto group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* Past Campaigns */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">Past Campaigns</h2>
          {loadingCampaigns ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
            </div>
          ) : pastCampaigns.length === 0 ? (
            <div className="text-center py-12 bg-slate-900 rounded-2xl border border-slate-800">
              <Send className="w-8 h-8 text-slate-700 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">No campaigns yet. Create your first one!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {pastCampaigns.map(campaign => {
                const badge = getStatusBadge(campaign.status);
                const TypeIcon = CAMPAIGN_TYPES.find(t => t.id === campaign.campaignType)?.icon || Send;
                const typeColor = CAMPAIGN_TYPES.find(t => t.id === campaign.campaignType)?.color || 'text-slate-400';
                return (
                  <div key={campaign.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <TypeIcon className={`w-4 h-4 ${typeColor}`} />
                        <div>
                          <h3 className="font-bold text-white text-sm">{campaign.name}</h3>
                          <p className="text-xs text-slate-500">
                            {typeLabel(campaign.campaignType)} · {campaign.channel.toUpperCase()} · {
                              campaign.sentAt
                                ? `Sent ${new Date(campaign.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} at ${new Date(campaign.sentAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                                : `Created ${new Date(campaign.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} at ${new Date(campaign.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                            }
                          </p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${badge.bg} ${badge.text}`}>
                        {campaign.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3">{campaign.messageContent?.substring(0, 100)}...</p>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-3 text-xs text-slate-500">
                        {campaign.recipientCount > 0 && <span>📤 {campaign.sentCount || 0}/{campaign.recipientCount} sent</span>}
                      </div>
                      <button
                        onClick={() => { setSelectedCampaign(campaign); setView('detail'); }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold rounded-lg border border-indigo-500/20 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        View
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Campaign Detail/Preview View
  if (view === 'detail' && selectedCampaign) {
    const badge = getStatusBadge(selectedCampaign.status);
    const TypeIcon = CAMPAIGN_TYPES.find(t => t.id === selectedCampaign.campaignType)?.icon || Send;
    const typeColor = CAMPAIGN_TYPES.find(t => t.id === selectedCampaign.campaignType)?.color || 'text-slate-400';
    const typeBg = CAMPAIGN_TYPES.find(t => t.id === selectedCampaign.campaignType)?.bg || 'bg-slate-500/10';

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button onClick={() => { setView('home'); setSelectedCampaign(null); }} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-xl font-black text-white">{selectedCampaign.name}</h1>
            <p className="text-slate-400 text-sm">{typeLabel(selectedCampaign.campaignType)} · {selectedCampaign.channel.toUpperCase()}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${badge.bg} ${badge.text}`}>
            {selectedCampaign.status}
          </span>
        </div>

        {/* Stats */}
        {selectedCampaign.recipientCount > 0 && (
          <div className="grid grid-cols-4 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-white">{selectedCampaign.recipientCount}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold">Recipients</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-emerald-400">{selectedCampaign.sentCount || 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold">Sent</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-blue-400">{selectedCampaign.deliveredCount || 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold">Delivered</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
              <p className="text-lg font-bold text-red-400">{selectedCampaign.failedCount || 0}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold">Failed</p>
            </div>
          </div>
        )}

        {/* Message Preview */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center gap-3">
            <div className={`p-2 rounded-xl ${typeBg}`}>
              <TypeIcon className={`w-5 h-5 ${typeColor}`} />
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase font-bold">Message Preview</p>
              <p className="text-xs text-slate-600">{selectedCampaign.channel.toUpperCase()} · {selectedCampaign.sentAt ? new Date(selectedCampaign.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not sent yet'}</p>
            </div>
          </div>
          <div className="p-5">
            <div className="bg-slate-800 rounded-xl p-4 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
              {renderPreview(selectedCampaign.messageContent || '')}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={() => { setView('home'); setSelectedCampaign(null); }}
            className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700 transition-colors"
          >
            Back
          </button>
          <button
            onClick={() => rerunCampaign(selectedCampaign)}
            className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Re-run Campaign
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={step === 1 ? onBack : () => setStep(s => s - 1)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-black text-white">{step === 8 ? 'Campaign Sent!' : 'Create Campaign'}</h1>
            {step < 8 && <p className="text-slate-400 text-sm">Step {step} of {totalSteps}</p>}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {step < 8 && (
        <div className="flex gap-1">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div key={i} className={`flex-1 h-1.5 rounded-full ${i < step ? 'bg-indigo-500' : 'bg-slate-800'}`} />
          ))}
        </div>
      )}

      {/* Step 1: Campaign Type */}
      {step === 1 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-white">Choose Campaign Type</h2>
          <div className="grid grid-cols-2 gap-3">
            {CAMPAIGN_TYPES.map(type => {
              const Icon = type.icon;
              return (
                <button
                  key={type.id}
                  onClick={() => { setCampaignType(type.id); setStep(2); }}
                  className={`p-4 rounded-2xl border text-left transition-all hover:scale-[1.02] ${
                    campaignType === type.id ? `${type.bg} ${type.border}` : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className={`p-2 rounded-xl ${type.bg} inline-block mb-2`}>
                    <Icon className={`w-5 h-5 ${type.color}`} />
                  </div>
                  <h3 className="font-bold text-white text-sm">{type.label}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{type.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Select Template */}
      {step === 2 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-white">Choose a Template</h2>
          <div className="space-y-2">
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => { handleSelectTemplate(t); setStep(3); }}
                className={`w-full p-4 rounded-2xl border text-left transition-all ${
                  selectedTemplate?.id === t.id ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-white text-sm">{t.templateName}</h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{t.messageContent.substring(0, 120)}...</p>
                  </div>
                  <div className="flex items-center gap-2 ml-2 shrink-0">
                    <button
                      onClick={(e) => duplicateTemplate(t, e)}
                      className="p-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-500 hover:text-white rounded-lg border border-slate-700 hover:border-indigo-500 transition-colors"
                      title="Duplicate & edit"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">{t.channel}</span>
                  </div>
                </div>
              </button>
            ))}
            <button
              onClick={() => { setMessageContent(''); setCampaignName('Custom Campaign'); setStep(3); }}
              className="w-full p-4 rounded-2xl border-2 border-dashed border-slate-700 text-slate-400 hover:text-white hover:border-indigo-500 transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" /> Write Custom Message
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Edit Message */}
      {step === 3 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">Edit Your Message</h2>
          <div>
            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Campaign Name</label>
            <input value={campaignName} onChange={e => setCampaignName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2.5 px-4 outline-none text-white text-sm" />
          </div>
          <div>
            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Message</label>
            <textarea value={messageContent} onChange={e => setMessageContent(e.target.value)} rows={6}
              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-3 px-4 outline-none text-white text-sm resize-none" />
            <p className="text-xs text-slate-600 mt-1">{messageContent.length} characters</p>
          </div>
          {/* Auto-filled placeholders (per recipient — not editable) */}
          <div>
            <label className="text-xs text-slate-500 uppercase font-bold block mb-2">Auto-filled per recipient (click to insert)</label>
            <div className="flex flex-wrap gap-1.5">
              {AUTO_PLACEHOLDERS.map(p => (
                <button key={p.tag} onClick={() => insertPlaceholder(p.tag)}
                  className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-lg border border-emerald-500/30 transition-colors">
                  + {p.label} <span className="text-emerald-600 ml-1">auto</span>
                </button>
              ))}
            </div>
          </div>

          {/* Editable placeholders (campaign-level values) */}
          <div>
            <label className="text-xs text-slate-500 uppercase font-bold block mb-2">Campaign Values — click to insert, edit values</label>
            <div className="space-y-1.5">
              {EDITABLE_PLACEHOLDERS.map(p => (
                <div key={p.tag} className="flex items-center gap-2">
                  <button onClick={() => insertPlaceholder(p.tag)}
                    className="shrink-0 px-2.5 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white text-xs font-bold rounded-lg border border-slate-700 hover:border-indigo-500 transition-colors min-w-[140px] text-left">
                    + {p.label}
                  </button>
                  <input
                    value={placeholderValues[p.tag] || ''}
                    onChange={e => setPlaceholderValues(prev => ({ ...prev, [p.tag]: e.target.value }))}
                    placeholder={p.defaultValue}
                    className="flex-1 bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-lg py-1.5 px-2.5 outline-none text-white text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Live Preview */}
          <div>
            <label className="text-xs text-slate-500 uppercase font-bold block mb-2">Live Preview</label>
            <div className="bg-slate-800 rounded-xl p-4 text-sm text-slate-200 whitespace-pre-wrap border border-slate-700">
              {renderPreview(messageContent) || <span className="text-slate-600 italic">Start typing your message above...</span>}
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">CTA Button Text</label>
            <input value={ctaText} onChange={e => setCtaText(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2.5 px-4 outline-none text-white text-sm" />
          </div>
          <div className="flex gap-3">
            <button onClick={saveAsTemplate} disabled={!messageContent || !campaignName || savingTemplate || templateSaved}
              className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-800 text-white font-bold rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-2">
              {savingTemplate ? <Loader2 className="w-4 h-4 animate-spin" /> : templateSaved ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {templateSaved ? 'Saved!' : 'Save Template'}
            </button>
            <button onClick={() => setStep(4)} disabled={!messageContent || !campaignName}
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
              Next <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Channel */}
      {step === 4 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">Delivery Channel</h2>
          <div className="space-y-2">
            {CHANNELS.map(ch => {
              const Icon = ch.icon;
              return (
                <button key={ch.id} onClick={() => setChannel(ch.id)}
                  className={`w-full p-4 rounded-2xl border flex items-center gap-4 transition-all ${
                    channel === ch.id ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}>
                  <div className={`p-2.5 rounded-xl ${channel === ch.id ? 'bg-indigo-500/20' : 'bg-slate-800'}`}>
                    <Icon className={`w-5 h-5 ${channel === ch.id ? 'text-indigo-400' : 'text-slate-400'}`} />
                  </div>
                  <span className="font-bold text-white">{ch.label}</span>
                  {channel === ch.id && <Check className="w-5 h-5 text-indigo-400 ml-auto" />}
                </button>
              );
            })}
          </div>
          <button onClick={() => setStep(5)} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl flex items-center justify-center gap-2">
            Next <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Step 5: Audience */}
      {step === 5 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">Select Audience</h2>
          <div className="space-y-2">
            {AUDIENCE_TYPES.map(a => (
              <div key={a.id}>
                <button onClick={() => { setAudienceType(a.id); setAudienceInput(''); }}
                  className={`w-full p-3 rounded-xl border flex items-center justify-between transition-all ${
                    audienceType === a.id ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}>
                  <div>
                    <p className="font-bold text-white text-sm">{a.label}</p>
                    <p className="text-xs text-slate-500">{a.desc}</p>
                  </div>
                  {audienceType === a.id && <Check className="w-5 h-5 text-indigo-400" />}
                </button>
                {audienceType === a.id && a.hasInput && (
                  <div className="mt-2 ml-4">
                    <input type="number" value={audienceInput} onChange={e => setAudienceInput(e.target.value)} placeholder={a.inputLabel}
                      className="w-32 bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-lg py-2 px-3 outline-none text-white text-sm" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Audience Preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-bold text-white">
                {previewLoading ? 'Counting...' : `${audiencePreview?.count || 0} recipients`}
              </span>
              <button onClick={previewAudience} className="text-xs text-indigo-400 hover:text-indigo-300">Refresh</button>
            </div>
            {audiencePreview && audiencePreview.preview.length > 0 && (
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {audiencePreview.preview.slice(0, 5).map(c => (
                  <div key={c.id} className="flex justify-between text-xs text-slate-400">
                    <span>{c.name}</span>
                    <span>{c.phone}</span>
                  </div>
                ))}
                {audiencePreview.count > 5 && <p className="text-xs text-slate-600">...and {audiencePreview.count - 5} more</p>}
              </div>
            )}
          </div>

          <button onClick={() => setStep(6)} disabled={!audiencePreview || audiencePreview.count === 0}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold rounded-xl flex items-center justify-center gap-2">
            Next <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Step 6: Schedule */}
      {step === 6 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">When to Send?</h2>
          <div className="space-y-2">
            <button onClick={() => setSendNow(true)}
              className={`w-full p-4 rounded-xl border flex items-center gap-4 ${sendNow ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-slate-900 border-slate-800'}`}>
              <Send className={`w-5 h-5 ${sendNow ? 'text-indigo-400' : 'text-slate-400'}`} />
              <div className="text-left">
                <p className="font-bold text-white">Send Now</p>
                <p className="text-xs text-slate-500">Campaign will be sent immediately</p>
              </div>
            </button>
            <button onClick={() => setSendNow(false)}
              className={`w-full p-4 rounded-xl border flex items-center gap-4 ${!sendNow ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-slate-900 border-slate-800'}`}>
              <Clock className={`w-5 h-5 ${!sendNow ? 'text-indigo-400' : 'text-slate-400'}`} />
              <div className="text-left">
                <p className="font-bold text-white">Schedule for Later</p>
                <p className="text-xs text-slate-500">Choose date and time</p>
              </div>
            </button>
          </div>
          {!sendNow && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Date</label>
                <input type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-xl py-2.5 px-3 outline-none text-white text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Time</label>
                <input type="time" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-xl py-2.5 px-3 outline-none text-white text-sm" />
              </div>
            </div>
          )}
          <button onClick={() => setStep(7)}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl flex items-center justify-center gap-2">
            Preview <Eye className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Step 7: Preview & Confirm */}
      {step === 7 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-white">Preview & Send</h2>

          {/* Summary */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="font-bold text-white">{campaignName}</h3>
              <div className="flex gap-2 mt-2">
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">{typeInfo?.label}</span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">{channel}</span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400">{audiencePreview?.count || 0} recipients</span>
              </div>
            </div>

            {/* Message Preview */}
            <div className="p-4 bg-slate-800/30">
              <p className="text-xs text-slate-500 uppercase font-bold mb-2">Message Preview</p>
              <div className="bg-slate-800 rounded-xl p-4 text-sm text-slate-200 whitespace-pre-wrap">
                {renderPreview(messageContent)}
              </div>
              {ctaText && (
                <div className="mt-3">
                  <button className="px-6 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg">{ctaText}</button>
                </div>
              )}
            </div>

            <div className="p-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-slate-500">Schedule</span>
                <p className="text-white font-medium">{sendNow ? 'Send Now' : `${scheduledDate} at ${scheduledTime}`}</p>
              </div>
              <div>
                <span className="text-slate-500">Audience</span>
                <p className="text-white font-medium">{AUDIENCE_TYPES.find(a => a.id === audienceType)?.label}</p>
              </div>
            </div>
          </div>

          <button onClick={handleSend} disabled={sending}
            className="w-full py-4 bg-green-600 hover:bg-green-500 disabled:bg-slate-700 text-white font-black rounded-xl transition-colors flex items-center justify-center gap-2 text-lg">
            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            {sending ? 'Sending...' : sendNow ? `Send to ${audiencePreview?.count || 0} Recipients` : 'Schedule Campaign'}
          </button>
        </div>
      )}

      {/* Step 8: Success */}
      {step === 8 && sentResult && (
        <div className="text-center py-10">
          <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10 text-green-400" />
          </div>
          <h2 className="text-2xl font-black text-white mb-2">
            {sendNow ? 'Campaign Sent!' : 'Campaign Scheduled!'}
          </h2>
          <p className="text-slate-400 mb-8">
            {sendNow
              ? `Your campaign has been sent to ${sentResult.recipientCount} recipients.`
              : `Your campaign will be sent to ${sentResult.recipientCount} recipients on ${scheduledDate} at ${scheduledTime}.`
            }
          </p>
          <div className="flex gap-3 justify-center">
            <button onClick={onBack} className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700">
              Back to Dashboard
            </button>
            <button onClick={() => { setStep(1); setCampaignType(''); setMessageContent(''); setSentResult(null); }}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl">
              Create Another
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
