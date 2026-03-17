import React, { useState, useEffect } from 'react';
import { Check, ArrowLeft, Loader2, Crown, Zap, Building2, ChevronUp, Star } from 'lucide-react';

interface SubscriptionPageProps {
  businessId: string;
  userId: string;
  onBack: () => void;
}

interface PlanInfo {
  name: string;
  slug: string;
  monthlyPrice: number;
  staffLimit: string;
  description: string;
  features: string[];
  isHighlighted: boolean;
}

interface SubscriptionData {
  plan: string;
  subscriptionType: string;
  customPrice: number | null;
  customPriceReason: string | null;
  customPriceExpiresAt: string | null;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  planChangedAt: string | null;
  planDetails: PlanInfo | null;
  allPlans: PlanInfo[];
  effectivePrice: number | null;
}

const planOrder: Record<string, number> = { start: 1, starter: 1, grow: 2, professional: 2, expand: 3, enterprise: 4 };
const planIcons: Record<string, React.ReactNode> = {
  start: <Zap className="w-6 h-6" />,
  starter: <Zap className="w-6 h-6" />,
  grow: <Star className="w-6 h-6" />,
  professional: <Star className="w-6 h-6" />,
  expand: <Building2 className="w-6 h-6" />,
  enterprise: <Crown className="w-6 h-6" />,
};

const FALLBACK_PLANS: PlanInfo[] = [
  { name: 'Start', slug: 'start', monthlyPrice: 749, staffLimit: 'Unlimited Users', description: 'Individuals and small teams', features: ['1 Branch', 'Unlimited Users', 'Inventory Management', 'Sales Management', 'Customer Management', 'Reports and Dashboards', 'GST Reports', 'Pocket Mobile App'], isHighlighted: false },
  { name: 'Grow', slug: 'grow', monthlyPrice: 1499, staffLimit: 'Unlimited Users', description: 'Growing businesses', features: ['Everything in Start', 'Appointments & Scheduling', 'Membership Management', 'Offer Management', 'WhatsApp Marketing', 'Feedback Management', 'Priority Support'], isHighlighted: true },
  { name: 'Expand', slug: 'expand', monthlyPrice: 2499, staffLimit: 'Unlimited Users', description: 'Advanced companies', features: ['Everything in Start and Grow', 'Loyalty Program', 'Online Booking', 'Multi-Store Inventory', 'Gift Card Management', 'Dedicated Account Manager'], isHighlighted: false },
  { name: 'Enterprise', slug: 'enterprise', monthlyPrice: 0, staffLimit: 'Unlimited Users', description: 'For large volume and growing business', features: ['Everything in Start, Grow, and Expand', 'Customized Solution', 'White Label', 'ERP Integrations'], isHighlighted: false },
];

const formatPrice = (price: number) => '₹' + price.toLocaleString('en-IN');

export const SubscriptionPage: React.FC<SubscriptionPageProps> = ({ businessId, userId, onBack }) => {
  const [loading, setLoading] = useState(true);
  const [sub, setSub] = useState<SubscriptionData | null>(null);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<string | null>(null);
  const [upgradeSuccess, setUpgradeSuccess] = useState(false);

  const fetchSubscription = async () => {
    if (!businessId) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/account/subscription?businessId=${businessId}`);
      if (res.ok) {
        const data = await res.json();
        setSub(data);
      } else {
        const errData = await res.json().catch(() => null);
        console.error('Subscription API error:', res.status, errData);
        // Provide fallback data so page still renders
        setSub({
          plan: 'starter',
          subscriptionType: 'free_trial',
          customPrice: null,
          customPriceReason: null,
          customPriceExpiresAt: null,
          trialStartedAt: null,
          trialEndsAt: null,
          planChangedAt: null,
          planDetails: FALLBACK_PLANS[0],
          allPlans: FALLBACK_PLANS,
          effectivePrice: 749,
        });
      }
    } catch (error) {
      console.error('Failed to fetch subscription:', error);
      // Provide fallback on network error too
      setSub({
        plan: 'starter',
        subscriptionType: 'free_trial',
        customPrice: null,
        customPriceReason: null,
        customPriceExpiresAt: null,
        trialStartedAt: null,
        trialEndsAt: null,
        planChangedAt: null,
        planDetails: { name: 'Starter', slug: 'starter', monthlyPrice: 2999, staffLimit: 'Up to 4 staff', description: 'Everything you need to get your salon online', features: ['Calendar & scheduling', 'Point of sale', 'Client profiles', 'Basic reporting', 'Email support', 'Automated reminders'], isHighlighted: false },
        allPlans: [
          { name: 'Starter', slug: 'starter', monthlyPrice: 2999, staffLimit: 'Up to 4 staff', description: 'Everything you need to get your salon online', features: ['Calendar & scheduling', 'Point of sale', 'Client profiles', 'Basic reporting', 'Email support', 'Automated reminders'], isHighlighted: false },
          { name: 'Professional', slug: 'professional', monthlyPrice: 5999, staffLimit: 'Up to 10 staff', description: 'Advanced tools to grow your business', features: ['Everything in Starter', 'Online booking', 'Memberships & packages', 'Marketing campaigns', 'Forms & charting', 'Gift cards', 'Priority support'], isHighlighted: true },
          { name: 'Enterprise', slug: 'enterprise', monthlyPrice: 7999, staffLimit: 'Unlimited staff per store', description: 'Full power for multi-location businesses', features: ['Everything in Professional', 'Multi-location management', 'Payroll processing', 'API access', 'Dedicated account manager', 'Custom integrations', 'Advanced analytics'], isHighlighted: false },
        ],
        effectivePrice: 2999,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSubscription(); }, [businessId]);

  const handleUpgrade = async (newPlan: string) => {
    setUpgrading(newPlan);
    try {
      const res = await fetch('/api/account/upgrade', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, newPlan, userId }),
      });
      if (res.ok) {
        setUpgradeSuccess(true);
        setShowConfirm(null);
        await fetchSubscription();
        setTimeout(() => setUpgradeSuccess(false), 3000);
      }
    } catch (error) {
      console.error('Failed to upgrade:', error);
    } finally {
      setUpgrading(null);
    }
  };

  const currentPlanLevel = planOrder[sub?.plan || 'starter'] || 1;

  const getTrialDaysLeft = () => {
    if (!sub?.trialEndsAt) return null;
    const days = Math.ceil((new Date(sub.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return days;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (!sub) {
    return (
      <div className="text-center py-20 text-slate-400">
        <p>Unable to load subscription information.</p>
        <button onClick={onBack} className="mt-4 text-indigo-400 hover:text-indigo-300">Go Back</button>
      </div>
    );
  }

  const trialDays = getTrialDaysLeft();

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white">Subscription</h1>
          <p className="text-slate-400 text-sm">Manage your plan and billing</p>
        </div>
        <button
          onClick={onBack}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {/* Success Banner */}
      {upgradeSuccess && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-4 flex items-center gap-3 animate-in fade-in">
          <Check className="w-6 h-6 text-green-400" />
          <p className="text-green-400 font-bold">Plan upgraded successfully!</p>
        </div>
      )}

      {/* Trial Banner */}
      {sub.subscriptionType === 'free_trial' && trialDays !== null && (
        <div className={`rounded-2xl p-4 flex items-center gap-4 border ${
          trialDays <= 3
            ? 'bg-red-500/10 border-red-500/30'
            : trialDays <= 7
            ? 'bg-amber-500/10 border-amber-500/30'
            : 'bg-green-500/10 border-green-500/30'
        }`}>
          <div className={`p-3 rounded-xl ${trialDays <= 3 ? 'bg-red-500/20' : trialDays <= 7 ? 'bg-amber-500/20' : 'bg-green-500/20'}`}>
            <Zap className={`w-6 h-6 ${trialDays <= 3 ? 'text-red-400' : trialDays <= 7 ? 'text-amber-400' : 'text-green-400'}`} />
          </div>
          <div>
            <p className={`font-bold ${trialDays <= 3 ? 'text-red-400' : trialDays <= 7 ? 'text-amber-400' : 'text-green-400'}`}>
              {trialDays <= 0 ? 'Your free trial has expired' : `${trialDays} day${trialDays !== 1 ? 's' : ''} left in your free trial`}
            </p>
            <p className="text-slate-400 text-sm">
              {trialDays <= 0 ? 'Upgrade now to keep using all features.' : 'Upgrade anytime to lock in your plan.'}
            </p>
          </div>
        </div>
      )}

      {/* Current Plan Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">Current Plan</h2>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-2xl ${
              sub.plan === 'enterprise' ? 'bg-purple-500/20' : sub.plan === 'professional' ? 'bg-indigo-500/20' : 'bg-slate-700'
            }`}>
              <div className={sub.plan === 'enterprise' ? 'text-purple-400' : sub.plan === 'professional' ? 'text-indigo-400' : 'text-slate-400'}>
                {planIcons[sub.plan || 'starter']}
              </div>
            </div>
            <div>
              <h3 className="text-2xl font-black text-white capitalize">{sub.planDetails?.name || sub.plan || 'Starter'}</h3>
              <p className="text-slate-400 text-sm">{sub.planDetails?.staffLimit || ''}</p>
            </div>
          </div>
          <div className="text-right">
            {sub.customPrice ? (
              <div>
                <p className="text-2xl font-black text-green-400">{formatPrice(sub.customPrice)}<span className="text-sm font-normal text-slate-500">/mo</span></p>
                <p className="text-slate-600 line-through text-sm">{formatPrice(sub.planDetails?.monthlyPrice || 0)}/mo</p>
                <p className="text-green-400/70 text-xs mt-0.5">{sub.customPriceReason || 'Special offer'}</p>
                {sub.customPriceExpiresAt && (
                  <p className="text-amber-400 text-xs">Offer ends {new Date(sub.customPriceExpiresAt).toLocaleDateString()}</p>
                )}
              </div>
            ) : (
              <p className="text-2xl font-black text-white">{formatPrice(sub.effectivePrice || 0)}<span className="text-sm font-normal text-slate-500">/mo</span></p>
            )}
          </div>
        </div>

        {/* Current Plan Features */}
        {sub.planDetails?.features && (
          <div className="mt-6 pt-4 border-t border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Included Features</p>
            <div className="grid grid-cols-2 gap-2">
              {(sub.planDetails.features || []).map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-slate-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  {f}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Available Plans */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">
          {currentPlanLevel < 3 ? 'Upgrade Your Plan' : 'All Plans'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(sub.allPlans || []).map(plan => {
            const level = planOrder[plan.slug] || 0;
            const isCurrent = plan.slug === sub.plan;
            const isUpgrade = level > currentPlanLevel;
            const isDowngrade = level < currentPlanLevel;

            return (
              <div
                key={plan.slug}
                className={`relative rounded-2xl p-6 border transition-all ${
                  isCurrent
                    ? 'bg-indigo-600/10 border-indigo-500/50 ring-2 ring-indigo-500/20'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                {isCurrent && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] font-bold px-3 py-0.5 rounded-full">
                    Current Plan
                  </div>
                )}
                {plan.isHighlighted && !isCurrent && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-[10px] font-bold px-3 py-0.5 rounded-full">
                    Most Popular
                  </div>
                )}

                <div className="flex items-center gap-3 mb-3">
                  <div className={`p-2 rounded-xl ${
                    plan.slug === 'enterprise' ? 'bg-purple-500/20 text-purple-400' :
                    plan.slug === 'professional' ? 'bg-indigo-500/20 text-indigo-400' :
                    'bg-slate-700 text-slate-400'
                  }`}>
                    {planIcons[plan.slug] || <Zap className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{plan.name}</h3>
                    <p className="text-slate-500 text-xs">{plan.staffLimit}</p>
                  </div>
                </div>

                <p className="text-2xl font-black text-white mb-1">
                  {plan.monthlyPrice > 0 ? (<>{formatPrice(plan.monthlyPrice)}<span className="text-sm font-normal text-slate-500">/mo</span></>) : 'Custom Pricing'}
                </p>
                <p className="text-slate-400 text-sm mb-4">{plan.description}</p>

                {isCurrent ? (
                  <div className="w-full py-2.5 rounded-xl font-bold text-sm text-center bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                    Your Current Plan
                  </div>
                ) : isUpgrade ? (
                  <button
                    onClick={() => setShowConfirm(plan.slug)}
                    className="w-full py-2.5 rounded-xl font-bold text-sm bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-lg shadow-indigo-600/20"
                  >
                    <ChevronUp className="w-4 h-4 inline mr-1" />
                    Upgrade
                  </button>
                ) : isDowngrade ? (
                  <div className="w-full py-2.5 rounded-xl font-bold text-sm text-center bg-slate-800 text-slate-500 border border-slate-700">
                    Contact Support to Downgrade
                  </div>
                ) : null}

                <ul className="mt-4 space-y-2">
                  {(plan.features || []).slice(0, 5).map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-400">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upgrade Confirmation Modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-white mb-2">Confirm Upgrade</h3>
            {(() => {
              const targetPlan = sub.allPlans.find(p => p.slug === showConfirm);
              if (!targetPlan) return null;
              return (
                <>
                  <p className="text-slate-400 mb-4">
                    Upgrade to <span className="text-white font-bold">{targetPlan.name}</span> at{' '}
                    <span className="text-white font-bold">{formatPrice(targetPlan.monthlyPrice)}/mo</span>?
                  </p>
                  <div className="bg-slate-800/50 rounded-xl p-4 mb-4 border border-slate-700">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-slate-400">Current plan</span>
                      <span className="text-white">{sub.planDetails?.name || 'Starter'} — {formatPrice(sub.effectivePrice || 0)}/mo</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">New plan</span>
                      <span className="text-indigo-400 font-bold">{targetPlan.name} — {formatPrice(targetPlan.monthlyPrice)}/mo</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mb-4">Your plan will be upgraded immediately. You'll have access to all {targetPlan.name} features right away.</p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowConfirm(null)}
                      className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleUpgrade(showConfirm)}
                      disabled={!!upgrading}
                      className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white flex items-center justify-center gap-2"
                    >
                      {upgrading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChevronUp className="w-4 h-4" />}
                      Confirm Upgrade
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
