import React, { useState } from 'react';
import { Scissors, ArrowLeft, Check, X, ChevronDown, ChevronUp, Plus } from 'lucide-react';

interface PricingPageProps {
  onBack: () => void;
}

const plans = [
  {
    name: 'Starter',
    monthlyPrice: 2999,
    staffLimit: 'Up to 5 staff',
    description: 'Everything you need to get your salon online',
    features: [
      'Calendar & scheduling',
      'Point of sale',
      'Client profiles',
      'Basic reporting',
      'Email support',
      'Automated reminders',
    ],
    highlighted: false,
  },
  {
    name: 'Professional',
    monthlyPrice: 5999,
    staffLimit: 'Up to 15 staff',
    description: 'Advanced tools to grow your business',
    features: [
      'Everything in Starter',
      'Online booking',
      'Memberships & packages',
      'Marketing campaigns',
      'Forms & charting',
      'Gift cards',
      'Priority support',
    ],
    highlighted: true,
  },
  {
    name: 'Enterprise',
    monthlyPrice: 9999,
    staffLimit: 'Unlimited staff',
    description: 'Full power for multi-location businesses',
    features: [
      'Everything in Professional',
      'Multi-location management',
      'Payroll processing',
      'API access',
      'Dedicated account manager',
      'Custom integrations',
      'Advanced analytics',
    ],
    highlighted: false,
  },
];

interface ComparisonCategory {
  name: string;
  features: { name: string; starter: boolean | string; professional: boolean | string; enterprise: boolean | string }[];
}

const comparisonData: ComparisonCategory[] = [
  {
    name: 'Scheduling',
    features: [
      { name: 'Calendar & Scheduling', starter: true, professional: true, enterprise: true },
      { name: 'Online Booking', starter: false, professional: true, enterprise: true },
      { name: 'Express Booking', starter: false, professional: true, enterprise: true },
      { name: 'Automated Reminders', starter: true, professional: true, enterprise: true },
      { name: 'Mobile App Access', starter: true, professional: true, enterprise: true },
    ],
  },
  {
    name: 'Payments',
    features: [
      { name: 'Point of Sale', starter: true, professional: true, enterprise: true },
      { name: 'Card-on-File', starter: false, professional: true, enterprise: true },
      { name: 'Self-Checkout', starter: false, professional: true, enterprise: true },
      { name: 'Gift Cards', starter: false, professional: true, enterprise: true },
    ],
  },
  {
    name: 'Client Management',
    features: [
      { name: 'Client Profiles', starter: true, professional: true, enterprise: true },
      { name: 'Forms & Charting', starter: false, professional: true, enterprise: true },
      { name: 'Memberships & Packages', starter: false, professional: true, enterprise: true },
      { name: 'Loyalty Program', starter: false, professional: true, enterprise: true },
    ],
  },
  {
    name: 'Marketing',
    features: [
      { name: 'Campaigns', starter: false, professional: true, enterprise: true },
      { name: 'Automated Flows', starter: false, professional: true, enterprise: true },
      { name: 'Offers & Discounts', starter: true, professional: true, enterprise: true },
      { name: 'Virtual Waiting Room', starter: false, professional: true, enterprise: true },
    ],
  },
  {
    name: 'Management',
    features: [
      { name: 'Staff Management', starter: 'Up to 5', professional: 'Up to 15', enterprise: 'Unlimited' },
      { name: 'Reporting', starter: 'Basic', professional: 'Advanced', enterprise: 'Advanced' },
      { name: 'Inventory Management', starter: false, professional: true, enterprise: true },
      { name: 'Multi-Location', starter: false, professional: false, enterprise: true },
      { name: 'Payroll Processing', starter: false, professional: false, enterprise: true },
    ],
  },
  {
    name: 'Support',
    features: [
      { name: 'Email Support', starter: true, professional: true, enterprise: true },
      { name: 'Priority Support', starter: false, professional: true, enterprise: true },
      { name: 'Dedicated Account Manager', starter: false, professional: false, enterprise: true },
    ],
  },
];

const addons = [
  { name: 'SMS Pack (5,000 credits)', price: '₹999/mo', description: 'Additional SMS credits for reminders and campaigns' },
  { name: 'Extra Location', price: '₹1,999/mo', description: 'Add another salon location to your account' },
  { name: 'WhatsApp Integration', price: '₹1,499/mo', description: 'Send booking confirmations and reminders via WhatsApp' },
  { name: 'Advanced Analytics', price: '₹799/mo', description: 'Deep insights with custom dashboards and export' },
];

const faqItems = [
  { question: 'Can I change plans later?', answer: 'Yes! You can upgrade or downgrade your plan at any time. When upgrading, you\'ll get immediate access to new features. When downgrading, the change takes effect at the start of your next billing cycle.' },
  { question: 'Is there a free trial?', answer: 'Yes, all plans come with a 14-day free trial. No credit card required to start. You\'ll have full access to all features in your chosen plan during the trial period.' },
  { question: 'What payment methods do you accept?', answer: 'We accept all major credit and debit cards, UPI, net banking, and wallet payments. For annual plans, we also support bank transfers.' },
  { question: 'Are there any setup fees?', answer: 'No, there are no setup fees or hidden charges. You only pay for your chosen plan and any optional add-ons.' },
  { question: 'Can I cancel anytime?', answer: 'Absolutely. There are no long-term contracts. You can cancel your subscription at any time, and you\'ll continue to have access until the end of your current billing period.' },
  { question: 'Do you offer discounts for annual billing?', answer: 'Yes! When you choose annual billing, you save 20% compared to monthly billing. That\'s like getting over 2 months free.' },
];

const formatPrice = (price: number) => {
  return '₹' + price.toLocaleString('en-IN');
};

export const PricingPage: React.FC<PricingPageProps> = ({ onBack }) => {
  const [isAnnual, setIsAnnual] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedFaq, setExpandedFaq] = useState<Set<number>>(new Set());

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
    if (isAnnual) return Math.round(monthly * 0.8);
    return monthly;
  };

  const renderCellValue = (value: boolean | string) => {
    if (value === true) return <Check className="w-5 h-5 text-emerald-400 mx-auto" />;
    if (value === false) return <X className="w-5 h-5 text-slate-600 mx-auto" />;
    return <span className="text-slate-300 text-sm">{value}</span>;
  };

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
        <h1 className="text-4xl sm:text-5xl font-black text-white mb-4">Simple, Transparent Pricing</h1>
        <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-10">
          Choose the plan that fits your salon. No hidden fees, no surprises. Start free for 14 days.
        </p>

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
            Annual <span className="text-emerald-400 text-xs font-bold ml-1">Save 20%</span>
          </span>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map(plan => (
            <div
              key={plan.name}
              className={`relative bg-slate-900 rounded-2xl p-8 border ${
                plan.highlighted
                  ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                  : 'border-slate-800'
              }`}
            >
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-bold px-4 py-1 rounded-full">
                  Most Popular
                </div>
              )}
              <h3 className="text-xl font-bold text-white mb-1">{plan.name}</h3>
              <p className="text-slate-500 text-sm mb-4">{plan.staffLimit}</p>
              <div className="mb-4">
                <span className="text-4xl font-black text-white">{formatPrice(getPrice(plan.monthlyPrice))}</span>
                <span className="text-slate-500 text-sm">/mo</span>
              </div>
              {isAnnual && (
                <p className="text-emerald-400 text-xs mb-4">
                  Billed {formatPrice(getPrice(plan.monthlyPrice) * 12)}/year
                </p>
              )}
              <p className="text-slate-400 text-sm mb-6">{plan.description}</p>
              <button
                className={`w-full py-3 rounded-xl font-bold text-sm transition-all mb-8 ${
                  plan.highlighted
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 hover:border-indigo-500'
                }`}
              >
                Start Free Trial
              </button>
              <ul className="space-y-3">
                {plan.features.map(f => (
                  <li key={f} className="flex items-start gap-3 text-sm text-slate-300">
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
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <h2 className="text-3xl font-black text-white text-center mb-10">Compare Plans</h2>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {/* Table Header */}
          <div className="grid grid-cols-4 gap-4 px-6 py-4 border-b border-slate-800 bg-slate-900/80">
            <div className="text-slate-500 text-sm font-semibold">Feature</div>
            <div className="text-center text-slate-400 text-sm font-semibold">Starter</div>
            <div className="text-center text-indigo-400 text-sm font-semibold">Professional</div>
            <div className="text-center text-slate-400 text-sm font-semibold">Enterprise</div>
          </div>

          {comparisonData.map(category => (
            <div key={category.name}>
              <button
                onClick={() => toggleCategory(category.name)}
                className="w-full grid grid-cols-4 gap-4 px-6 py-3 bg-slate-800/50 hover:bg-slate-800/80 transition-colors border-b border-slate-800"
              >
                <div className="flex items-center gap-2 text-white font-semibold text-sm">
                  {expandedCategories.has(category.name) ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                  {category.name}
                </div>
                <div />
                <div />
                <div />
              </button>
              {expandedCategories.has(category.name) &&
                category.features.map((feature, idx) => (
                  <div
                    key={feature.name}
                    className={`grid grid-cols-4 gap-4 px-6 py-3 border-b border-slate-800/50 ${
                      idx % 2 === 0 ? 'bg-slate-900/30' : 'bg-slate-900/60'
                    }`}
                  >
                    <div className="text-slate-400 text-sm pl-6">{feature.name}</div>
                    <div className="text-center">{renderCellValue(feature.starter)}</div>
                    <div className="text-center">{renderCellValue(feature.professional)}</div>
                    <div className="text-center">{renderCellValue(feature.enterprise)}</div>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </section>

      {/* Add-ons */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <h2 className="text-3xl font-black text-white text-center mb-4">Add-ons</h2>
        <p className="text-slate-400 text-center mb-10">Enhance your plan with optional extras</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {addons.map(addon => (
            <div key={addon.name} className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-3">
                <Plus className="w-4 h-4 text-indigo-400" />
                <h3 className="text-white font-bold text-sm">{addon.name}</h3>
              </div>
              <p className="text-indigo-400 font-bold text-lg mb-2">{addon.price}</p>
              <p className="text-slate-500 text-sm">{addon.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 pb-20">
        <h2 className="text-3xl font-black text-white text-center mb-10">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {faqItems.map((item, idx) => (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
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

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="bg-gradient-to-r from-indigo-600 to-indigo-500 rounded-2xl p-10 text-center">
          <h2 className="text-3xl font-black text-white mb-3">Start Your Free Trial</h2>
          <p className="text-indigo-100 mb-6">14 days free. No credit card required. Cancel anytime.</p>
          <button className="bg-white text-indigo-600 font-bold px-8 py-3 rounded-xl hover:bg-indigo-50 transition-colors">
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
