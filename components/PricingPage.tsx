import React, { useState, useEffect } from 'react';
import { Scissors, ArrowLeft, Check, X, ChevronDown, ChevronUp, Plus, Loader2 } from 'lucide-react';

interface PricingPageProps {
  onBack: () => void;
  onRegister: () => void;
}

interface PlanData {
  id: string;
  name: string;
  slug: string;
  monthlyPrice: number;
  staffLimit: string;
  description: string;
  features: string[];
  isHighlighted: boolean;
  sortOrder: number;
}

interface ComparisonRow {
  id: string;
  category: string;
  featureName: string;
  starterValue: string;
  professionalValue: string;
  enterpriseValue: string;
}

interface AddonData {
  id: string;
  name: string;
  priceLabel: string;
  description: string;
}

interface FaqData {
  id: string;
  question: string;
  answer: string;
}

// Fallback data used when API is unavailable
const defaultPlans: PlanData[] = [
  { id: '1', name: 'Start', slug: 'start', monthlyPrice: 749, staffLimit: 'Unlimited Users', description: 'Individuals and small teams', features: ['1 Branch', 'Unlimited Users', 'Unlimited POS Transactions', 'Inventory Management', 'Sales Management', 'Customer Management', 'Reports and Dashboards', 'GST Reports and Filing', 'Pocket Mobile App'], isHighlighted: false, sortOrder: 1 },
  { id: '2', name: 'Grow', slug: 'grow', monthlyPrice: 1499, staffLimit: 'Unlimited Users', description: 'Growing businesses', features: ['Everything in Start', 'Appointments & Scheduling', 'Membership Management', 'Offer Management', 'Attendance Management', 'WhatsApp Marketing', 'Feedback Management', 'Priority Support'], isHighlighted: true, sortOrder: 2 },
  { id: '3', name: 'Expand', slug: 'expand', monthlyPrice: 2499, staffLimit: 'Unlimited Users', description: 'Advanced companies', features: ['Everything in Start and Grow', 'Loyalty Program', 'Online Booking', 'Multi-Store Inventory', 'Gift Card Management', 'Lead Management', 'Dedicated Account Manager'], isHighlighted: false, sortOrder: 3 },
  { id: '4', name: 'Enterprise', slug: 'enterprise', monthlyPrice: 0, staffLimit: 'Unlimited Users', description: 'For large volume and growing business', features: ['Everything in Start, Grow, and Expand', 'Customized Solution', 'White Label', 'ERP Integrations', 'Order Management'], isHighlighted: false, sortOrder: 4 },
];

const defaultFaqs: FaqData[] = [
  { id: '1', question: 'Can I change plans later?', answer: 'Yes! You can upgrade or downgrade your plan at any time. When upgrading, you\'ll get immediate access to new features. When downgrading, the change takes effect at the start of your next billing cycle.' },
  { id: '2', question: 'Is there a free trial?', answer: 'Yes, all plans come with a 14-day free trial. No credit card required to start. You\'ll have full access to all features in your chosen plan during the trial period.' },
  { id: '3', question: 'What payment methods do you accept?', answer: 'We accept all major credit and debit cards, UPI, net banking, and wallet payments. For annual plans, we also support bank transfers.' },
  { id: '4', question: 'Are there any setup fees?', answer: 'No, there are no setup fees or hidden charges. You only pay for your chosen plan and any optional add-ons.' },
  { id: '5', question: 'Can I cancel anytime?', answer: 'Absolutely. There are no long-term contracts. You can cancel your subscription at any time, and you\'ll continue to have access until the end of your current billing period.' },
  { id: '6', question: 'Do you offer discounts for annual billing?', answer: 'Yes! When you choose annual billing, you save 20% compared to monthly billing. That\'s like getting over 2 months free.' },
];

const formatPrice = (price: number) => {
  return '₹' + price.toLocaleString('en-IN');
};

export const PricingPage: React.FC<PricingPageProps> = ({ onBack, onRegister }) => {
  const [isAnnual, setIsAnnual] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedFaq, setExpandedFaq] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  // Dynamic data from API
  const [plans, setPlans] = useState<PlanData[]>(defaultPlans);
  const [comparison, setComparison] = useState<ComparisonRow[]>([]);
  const [addons, setAddons] = useState<AddonData[]>([]);
  const [faqs, setFaqs] = useState<FaqData[]>(defaultFaqs);
  const [settings, setSettings] = useState<Record<string, any>>({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/website/pricing');
        if (res.ok) {
          const data = await res.json();
          if (data.plans?.length) setPlans(data.plans);
          if (data.comparison?.length) setComparison(data.comparison);
          if (data.addons?.length) setAddons(data.addons);
          if (data.faqs?.length) setFaqs(data.faqs);
          if (data.settings) setSettings(data.settings);
        }
      } catch (error) {
        console.error('Failed to fetch pricing data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const annualDiscount = settings.annual_discount_percent ? parseInt(settings.annual_discount_percent) : 20;
  const heroTitle = settings.pricing_hero_title ? String(settings.pricing_hero_title).replace(/^"|"$/g, '') : 'Simple, Transparent Pricing';
  const heroSubtitle = settings.pricing_hero_subtitle ? String(settings.pricing_hero_subtitle).replace(/^"|"$/g, '') : 'Choose the plan that fits your salon. No hidden fees, no surprises. Start free for 14 days.';
  const ctaTitle = settings.pricing_cta_title ? String(settings.pricing_cta_title).replace(/^"|"$/g, '') : 'Start Your Free Trial';
  const ctaSubtitle = settings.pricing_cta_subtitle ? String(settings.pricing_cta_subtitle).replace(/^"|"$/g, '') : '14 days free. No credit card required. Cancel anytime.';

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const toggleFaq = (idx: number) => {
    setExpandedFaq(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const getPrice = (monthly: number) => {
    if (isAnnual) return Math.round(monthly * (1 - annualDiscount / 100));
    return monthly;
  };

  const renderCellValue = (value: string) => {
    if (value === 'true') return <Check className="w-5 h-5 text-emerald-400 mx-auto" />;
    if (value === 'false') return <X className="w-5 h-5 text-slate-600 mx-auto" />;
    return <span className="text-slate-300 text-sm">{value}</span>;
  };

  // Group comparison by category
  const comparisonCategories = comparison.reduce<Record<string, ComparisonRow[]>>((acc, row) => {
    if (!acc[row.category]) acc[row.category] = [];
    acc[row.category].push(row);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Scissors className="text-white w-5 h-5" />
            </div>
            <span className="text-xl font-black tracking-tighter text-white">SalonMate</span>
          </div>
          <button
            onClick={onBack}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-16 pb-8 text-center">
        <h1 className="text-4xl sm:text-5xl font-black text-white mb-4">{heroTitle}</h1>
        <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-10">{heroSubtitle}</p>

        {/* Billing Toggle */}
        <div className="flex items-center justify-center gap-4 mb-12">
          <span className={`text-sm font-semibold ${!isAnnual ? 'text-white' : 'text-slate-500'}`}>Monthly</span>
          <button
            onClick={() => setIsAnnual(!isAnnual)}
            className={`relative w-14 h-7 rounded-full transition-colors ${isAnnual ? 'bg-indigo-600' : 'bg-slate-700'}`}
          >
            <div className={`absolute top-0.5 w-6 h-6 rounded-full bg-white transition-transform ${isAnnual ? 'translate-x-7' : 'translate-x-0.5'}`} />
          </button>
          <span className={`text-sm font-semibold ${isAnnual ? 'text-white' : 'text-slate-500'}`}>
            Annual <span className="text-emerald-400 text-xs font-bold ml-1">Save {annualDiscount}%</span>
          </span>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map(plan => (
            <div
              key={plan.id}
              className={`relative bg-slate-900 rounded-2xl p-8 border ${
                plan.isHighlighted
                  ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                  : 'border-slate-800'
              }`}
            >
              {plan.isHighlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-bold px-4 py-1 rounded-full">
                  Most Popular
                </div>
              )}
              <h3 className="text-xl font-bold text-white mb-1">{plan.name}</h3>
              <p className="text-slate-500 text-sm mb-4">{plan.staffLimit}</p>
              <div className="mb-4">
                {plan.monthlyPrice > 0 ? (
                  <>
                    <span className="text-4xl font-black text-white">{formatPrice(getPrice(plan.monthlyPrice))}</span>
                    <span className="text-slate-500 text-sm">/mo</span>
                  </>
                ) : (
                  <span className="text-2xl font-black text-white">Custom Pricing</span>
                )}
              </div>
              {isAnnual && plan.monthlyPrice > 0 && (
                <p className="text-emerald-400 text-xs mb-4">
                  Billed {formatPrice(getPrice(plan.monthlyPrice) * 12)}/year
                </p>
              )}
              <p className="text-slate-400 text-sm mb-6">{plan.description}</p>
              <button
                onClick={onRegister}
                className={`w-full py-3 rounded-xl font-bold text-sm transition-all mb-8 ${
                  plan.isHighlighted
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 hover:border-indigo-500'
                }`}
              >
                {plan.monthlyPrice > 0 ? 'Start Free Trial' : 'Request Quote'}
              </button>
              <ul className="space-y-3">
                {(plan.features || []).map((f, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Comparison Table */}
      {Object.keys(comparisonCategories).length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pb-20">
          <h2 className="text-3xl font-black text-white text-center mb-10">Compare Plans</h2>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-4 gap-4 px-6 py-4 border-b border-slate-800 bg-slate-900/80">
              <div className="text-slate-500 text-sm font-semibold">Feature</div>
              <div className="text-center text-slate-400 text-sm font-semibold">{plans[0]?.name || 'Starter'}</div>
              <div className="text-center text-indigo-400 text-sm font-semibold">{plans[1]?.name || 'Professional'}</div>
              <div className="text-center text-slate-400 text-sm font-semibold">{plans[2]?.name || 'Enterprise'}</div>
            </div>

            {Object.entries(comparisonCategories).map(([category, rows]) => (
              <div key={category}>
                <button
                  onClick={() => toggleCategory(category)}
                  className="w-full grid grid-cols-4 gap-4 px-6 py-3 bg-slate-800/50 hover:bg-slate-800/80 transition-colors border-b border-slate-800"
                >
                  <div className="flex items-center gap-2 text-white font-semibold text-sm">
                    {expandedCategories.has(category) ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                    {category}
                  </div>
                  <div />
                  <div />
                  <div />
                </button>
                {expandedCategories.has(category) &&
                  rows.map((row, idx) => (
                    <div
                      key={row.id}
                      className={`grid grid-cols-4 gap-4 px-6 py-3 border-b border-slate-800/50 ${
                        idx % 2 === 0 ? 'bg-slate-900/30' : 'bg-slate-900/60'
                      }`}
                    >
                      <div className="text-slate-400 text-sm pl-6">{row.featureName}</div>
                      <div className="text-center">{renderCellValue(row.starterValue)}</div>
                      <div className="text-center">{renderCellValue(row.professionalValue)}</div>
                      <div className="text-center">{renderCellValue(row.enterpriseValue)}</div>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add-ons */}
      {addons.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pb-20">
          <h2 className="text-3xl font-black text-white text-center mb-4">Add-ons</h2>
          <p className="text-slate-400 text-center mb-10">Enhance your plan with optional extras</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {addons.map(addon => (
              <div key={addon.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Plus className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-white font-bold text-sm">{addon.name}</h3>
                </div>
                <p className="text-indigo-400 font-bold text-lg mb-2">{addon.priceLabel}</p>
                <p className="text-slate-500 text-sm">{addon.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      {faqs.length > 0 && (
        <section className="max-w-3xl mx-auto px-4 pb-20">
          <h2 className="text-3xl font-black text-white text-center mb-10">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((item, idx) => (
              <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full flex items-center justify-between px-6 py-4 text-left"
                >
                  <span className="text-white font-semibold text-sm">{item.question}</span>
                  {expandedFaq.has(idx) ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>
                {expandedFaq.has(idx) && (
                  <div className="px-6 pb-4">
                    <p className="text-slate-400 text-sm leading-relaxed">{item.answer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="bg-gradient-to-r from-indigo-600 to-indigo-500 rounded-2xl p-10 text-center">
          <h2 className="text-3xl font-black text-white mb-3">{ctaTitle}</h2>
          <p className="text-indigo-100 mb-6">{ctaSubtitle}</p>
          <button onClick={onRegister} className="bg-white text-indigo-600 font-bold px-8 py-3 rounded-xl hover:bg-indigo-50 transition-colors">
            Get Started Free
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/50">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Scissors className="w-5 h-5 text-indigo-500" />
              <span className="font-bold text-white">SalonMate</span>
            </div>
            <p className="text-slate-500 text-sm text-center sm:text-right">
              Powered by SalonMate. Find your perfect salon experience.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
