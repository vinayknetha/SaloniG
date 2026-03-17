import React, { useState } from 'react';
import { Calendar, CreditCard, Globe, Zap, Smartphone, Users, MessageSquare, Package, FileText, Gift, RefreshCw, Megaphone, Tag, Clock, ShoppingBag, UserCog, BarChart3, Building2, DollarSign, Scissors, ArrowLeft, CheckCircle2, type LucideIcon } from 'lucide-react';

interface FeaturesPageProps {
  onBack: () => void;
}

interface FeatureDetail {
  id: string;
  label: string;
  icon: LucideIcon;
  category: string;
  headline: string;
  description: string;
  highlights: string[];
  shortDesc: string;
}

const categoryColors: Record<string, { bg: string; border: string; text: string; iconBg: string }> = {
  'Scheduling & Payments': { bg: 'bg-indigo-500/10', border: 'border-indigo-500/30', text: 'text-indigo-400', iconBg: 'bg-indigo-600/20' },
  'Client Relationships': { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', iconBg: 'bg-emerald-600/20' },
  'Marketing & Automation': { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', iconBg: 'bg-amber-600/20' },
  'Management': { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', iconBg: 'bg-rose-600/20' },
};

const features: FeatureDetail[] = [
  // Scheduling & Payments
  {
    id: 'calendar-scheduling',
    label: 'Calendar & Scheduling',
    icon: Calendar,
    category: 'Scheduling & Payments',
    shortDesc: 'Single-screen calendar & checkout',
    headline: 'Your Entire Day, One Beautiful Screen',
    description: 'Manage your entire appointment book from a single, intuitive calendar view. Drag-and-drop scheduling, automated confirmations, reminders, and cancellation notifications via email and text keep your day running smoothly.',
    highlights: [
      'Drag-and-drop appointment scheduling',
      'Automated email & SMS confirmations',
      'Smart reminders reduce no-shows by up to 40%',
      'Cancellation notifications sent instantly',
      'Color-coded by service type and stylist',
      'Real-time availability updates across all channels',
    ],
  },
  {
    id: 'payments-pos',
    label: 'Payments & POS',
    icon: CreditCard,
    category: 'Scheduling & Payments',
    shortDesc: 'Contactless checkout & card-on-file',
    headline: 'Faster Checkout, Happier Clients',
    description: 'Accept payments seamlessly with card-on-file, contactless checkout, and self-checkout via text. Clients tip, sign, and pay from their own device — no more waiting at the front desk.',
    highlights: [
      'Card-on-file for instant repeat payments',
      'Contactless tap-to-pay support',
      'Self-checkout via text message link',
      'Clients tip and sign on their own device',
      'Automatic receipt generation and emailing',
      'Support for split payments and gift cards',
    ],
  },
  {
    id: 'online-booking',
    label: 'Online Booking',
    icon: Globe,
    category: 'Scheduling & Payments',
    shortDesc: 'No-account booking from your website',
    headline: 'Book 24/7, No Account Required',
    description: 'Let clients book directly from your website without creating an account. Auto-collect deposits or full payments at booking. Sell gift cards and memberships online to drive revenue around the clock.',
    highlights: [
      'No-account-needed booking experience',
      'Embed directly on your website',
      'Auto-collect deposits or full payments',
      'Sell gift cards & memberships online',
      'Real-time availability sync',
      'Custom booking rules per service',
    ],
  },
  {
    id: 'express-booking',
    label: 'Express Booking',
    icon: Zap,
    category: 'Scheduling & Payments',
    shortDesc: 'Pre-arrival client onboarding via text',
    headline: 'New Clients Ready Before They Arrive',
    description: 'Text a link to new clients to complete their details, add a credit card, accept policies, and upload photos before they walk in. Save time at check-in and start the appointment on time.',
    highlights: [
      'One-tap text link to onboard new clients',
      'Collect credit card before arrival',
      'Digital policy acceptance and signatures',
      'Photo uploads for consultation prep',
      'Pre-filled profiles save front-desk time',
    ],
  },
  {
    id: 'mobile-apps',
    label: 'Mobile Apps',
    icon: Smartphone,
    category: 'Scheduling & Payments',
    shortDesc: 'Run your salon from your phone',
    headline: 'Your Salon in Your Pocket',
    description: 'Manage schedules, update staff availability, complete checkouts, and run reports — all from your phone. Stay connected to your business whether you\'re on the floor or on the go.',
    highlights: [
      'Full schedule management on mobile',
      'Complete checkouts from anywhere',
      'Push notifications for new bookings',
      'Staff schedule updates in real-time',
      'Run reports and view dashboards',
    ],
  },
  // Client Relationships
  {
    id: 'client-management',
    label: 'Client Management',
    icon: Users,
    category: 'Client Relationships',
    shortDesc: 'Complete client profiles & history',
    headline: 'Know Every Client Like a Regular',
    description: 'Securely store client details, sales history, payment methods, birthdays, allergies, color formulas, and purchase history. Build lasting relationships with personalized service powered by detailed profiles.',
    highlights: [
      'Detailed client profiles with photos',
      'Complete service and purchase history',
      'Color formulas and treatment notes',
      'Birthday and anniversary tracking',
      'Allergy and sensitivity alerts',
      'Secure payment method storage',
    ],
  },
  {
    id: 'call-text-chat',
    label: 'Call / Text / Chat',
    icon: MessageSquare,
    category: 'Client Relationships',
    shortDesc: 'Real-time SMS & in-app messaging',
    headline: 'Stay Connected, Build Loyalty',
    description: 'Real-time SMS messaging, appointment reminders, media sharing, and desktop-to-mobile chat keep you engaged with clients. Send photos of finished looks, confirm appointments, and answer questions instantly.',
    highlights: [
      'Two-way SMS messaging with clients',
      'Share photos and media in-chat',
      'Desktop and mobile chat sync',
      'Automated appointment reminders',
      'Quick-reply templates for common questions',
    ],
  },
  {
    id: 'memberships-packages',
    label: 'Memberships & Packages',
    icon: Package,
    category: 'Client Relationships',
    shortDesc: 'Recurring revenue with flexible plans',
    headline: 'Predictable Revenue, Loyal Clients',
    description: 'Build recurring revenue with flexible memberships. Offer exclusive member discounts that apply automatically at checkout. Create service packages that encourage repeat visits and long-term loyalty.',
    highlights: [
      'Flexible membership tiers and pricing',
      'Auto-applied member discounts at checkout',
      'Recurring billing with smart retry',
      'Service packages with visit tracking',
      'Member-only booking perks',
      'Churn analytics and retention tools',
    ],
  },
  {
    id: 'forms-charting',
    label: 'Forms & Charting',
    icon: FileText,
    category: 'Client Relationships',
    shortDesc: 'Custom intake forms & visual charting',
    headline: 'Capture Every Detail, Every Visit',
    description: 'Create customizable intake forms, track client responses over time, use visual templates for charting, upload photos, annotate images, and collect digital signatures — all paperless.',
    highlights: [
      'Customizable digital intake forms',
      'Visual charting with body templates',
      'Photo uploads and image annotations',
      'Digital signature collection',
      'Form responses linked to client profiles',
      'Automatic form reminders before visits',
    ],
  },
  {
    id: 'gift-cards',
    label: 'Gift Cards',
    icon: Gift,
    category: 'Client Relationships',
    shortDesc: 'Branded digital gift cards',
    headline: 'Turn Clients Into Gift-Givers',
    description: 'Sell branded digital gift cards with custom amounts directly on your website. Track sales, usage, and balances in one place. Gift cards drive new client acquisition and boost revenue during holidays.',
    highlights: [
      'Branded digital gift cards',
      'Custom amounts and designs',
      'Sell directly from your website',
      'Automatic balance tracking',
      'Email delivery with custom messages',
    ],
  },
  // Marketing & Automation
  {
    id: 'automated-flows',
    label: 'Automated Flows',
    icon: RefreshCw,
    category: 'Marketing & Automation',
    shortDesc: 'Trigger-based email & text sequences',
    headline: 'Set It and Forget It Marketing',
    description: 'Trigger curated emails and texts on bookings, form submissions, sales, and key events. Add filters, conditions, timing delays, and goals to create sophisticated marketing automations that run themselves.',
    highlights: [
      'Event-triggered email and SMS sequences',
      'Conditional logic and branching',
      'Timing delays and scheduling',
      'Goal tracking and conversion metrics',
      'Pre-built templates for common flows',
      'A/B testing for message optimization',
    ],
  },
  {
    id: 'campaigns',
    label: 'Campaigns',
    icon: Megaphone,
    category: 'Marketing & Automation',
    shortDesc: 'Drag-and-drop email builder',
    headline: 'Beautiful Emails in Minutes',
    description: 'Build stunning announcement emails and newsletters with a drag-and-drop builder. Target custom audiences based on services booked, membership status, tags, and more to maximize engagement.',
    highlights: [
      'Drag-and-drop email builder',
      'Custom audience segmentation',
      'Pre-designed templates for salons',
      'Open and click tracking analytics',
      'Schedule campaigns in advance',
    ],
  },
  {
    id: 'offers-discounts',
    label: 'Offers & Discounts',
    icon: Tag,
    category: 'Marketing & Automation',
    shortDesc: 'Smart discounts & promotions',
    headline: 'The Right Offer at the Right Time',
    description: 'Auto-apply exclusive discounts for members at checkout. Create targeted promotional offers for slow days, new services, or client win-back campaigns. Drive bookings with smart, time-limited deals.',
    highlights: [
      'Auto-applied member-exclusive discounts',
      'Time-limited promotional offers',
      'Targeted win-back campaigns',
      'Slow-day booking incentives',
      'Discount usage tracking and ROI',
    ],
  },
  {
    id: 'virtual-waiting-room',
    label: 'Virtual Waiting Room',
    icon: Clock,
    category: 'Marketing & Automation',
    shortDesc: 'Digital check-in & wait time updates',
    headline: 'No More Crowded Lobbies',
    description: 'Digital check-in with real-time wait time updates. Manage walk-ins efficiently, reduce crowding in your lobby, and notify clients via text when their stylist is ready.',
    highlights: [
      'Digital check-in via phone or tablet',
      'Real-time wait time estimates',
      'Walk-in queue management',
      'Text notification when ready',
      'Reduce lobby crowding',
    ],
  },
  // Management
  {
    id: 'retail-inventory',
    label: 'Retail & Inventory',
    icon: ShoppingBag,
    category: 'Management',
    shortDesc: 'Real-time inventory tracking',
    headline: 'Never Miss a Sale',
    description: 'Real-time inventory tracking with easy reorder points to maximize retail sales. Know exactly what\'s in stock, what\'s running low, and what\'s flying off the shelves.',
    highlights: [
      'Real-time stock level tracking',
      'Low-stock alerts and auto-reorder points',
      'Product performance analytics',
      'Barcode scanning for quick checkout',
      'Supplier management and purchase orders',
    ],
  },
  {
    id: 'staff-management',
    label: 'Staff Management',
    icon: UserCog,
    category: 'Management',
    shortDesc: 'Schedules, permissions & performance',
    headline: 'Empower Your Team',
    description: 'Manage staff schedules, set granular permissions, track performance, and configure commission structures. Give your team the tools they need while keeping control of your business.',
    highlights: [
      'Flexible staff scheduling',
      'Role-based permissions and access control',
      'Performance tracking and goals',
      'Commission and tip management',
      'Time clock with attendance tracking',
      'Staff profile pages for online booking',
    ],
  },
  {
    id: 'reporting',
    label: 'Reporting',
    icon: BarChart3,
    category: 'Management',
    shortDesc: 'Comprehensive business analytics',
    headline: 'Data-Driven Decisions',
    description: 'Detailed reports on staff performance, sales, payments, and inventory. Track productivity, pre-booking rates, average ticket values, and revenue forecasts to grow your business strategically.',
    highlights: [
      'Staff performance and productivity reports',
      'Sales and revenue analytics',
      'Payment and tip breakdowns',
      'Pre-booking and retention rates',
      'Average ticket value tracking',
      'Revenue forecasting and trends',
    ],
  },
  {
    id: 'multi-location',
    label: 'Multi-Location',
    icon: Building2,
    category: 'Management',
    shortDesc: 'Manage all locations from one dashboard',
    headline: 'Scale Without the Chaos',
    description: 'Manage multiple salon locations from a single dashboard with consolidated reporting. Standardize services, pricing, and policies across locations while allowing local flexibility where needed.',
    highlights: [
      'Unified dashboard for all locations',
      'Consolidated reporting and analytics',
      'Standardized services and pricing',
      'Per-location staff and schedule management',
      'Cross-location client profiles',
    ],
  },
  {
    id: 'payroll-processing',
    label: 'Payroll Processing',
    icon: DollarSign,
    category: 'Management',
    shortDesc: 'Integrated full-service payroll',
    headline: 'Payroll in Minutes, Not Hours',
    description: 'Integrated full-service payroll that pulls directly from your commission and time tracking data. Pay your staff on time, every time, and run payroll in just a few minutes.',
    highlights: [
      'Full-service payroll processing',
      'Auto-calculated commissions and tips',
      'Direct deposit support',
      'Tax filing and compliance',
      'Payroll reports and history',
    ],
  },
];

const categories = ['Scheduling & Payments', 'Client Relationships', 'Marketing & Automation', 'Management'];

export const FeaturesPage: React.FC<FeaturesPageProps> = ({ onBack }) => {
  const [selectedFeature, setSelectedFeature] = useState<string | null>(null);

  const activeFeature = selectedFeature ? features.find(f => f.id === selectedFeature) : null;

  const handleBack = () => {
    if (selectedFeature) {
      setSelectedFeature(null);
    } else {
      onBack();
    }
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
            onClick={handleBack}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500"
          >
            <ArrowLeft className="w-4 h-4" />
            {selectedFeature ? 'Back to Features' : 'Back'}
          </button>
        </div>
      </header>

      {activeFeature ? (
        <FeatureDetailView feature={activeFeature} onBackToFeatures={() => setSelectedFeature(null)} />
      ) : (
        <FeaturesIndexView onSelectFeature={setSelectedFeature} />
      )}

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

function FeaturesIndexView({ onSelectFeature }: { onSelectFeature: (id: string) => void }) {
  return (
    <>
      {/* Hero */}
      <div className="text-center py-16 px-4">
        <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-4 py-1.5 mb-4">
          <Zap className="w-4 h-4 text-indigo-400" />
          <span className="text-sm font-bold text-indigo-300">All-in-One Platform</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black text-white mb-3">
          Everything You Need to{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
            Run Your Salon
          </span>
        </h1>
        <p className="text-slate-400 text-lg max-w-2xl mx-auto">
          Powerful tools designed specifically for salons, spas, and barbershops. Click any feature to learn more.
        </p>
      </div>

      {/* Feature Cards by Category */}
      <div className="max-w-6xl mx-auto px-4 pb-20 space-y-12">
        {categories.map(category => {
          const colors = categoryColors[category];
          const categoryFeatures = features.filter(f => f.category === category);
          const CategoryIcon = categoryFeatures[0].icon;
          return (
            <div key={category}>
              <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
                <div className={`w-10 h-10 ${colors.iconBg} rounded-xl flex items-center justify-center border ${colors.border}`}>
                  <CategoryIcon className={`w-5 h-5 ${colors.text}`} />
                </div>
                {category}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryFeatures.map(feature => {
                  const Icon = feature.icon;
                  return (
                    <button
                      key={feature.id}
                      onClick={() => onSelectFeature(feature.id)}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-left transition-all hover:border-indigo-500/50 hover:bg-slate-900/80 hover:shadow-lg hover:shadow-indigo-500/5 group"
                    >
                      <div className={`w-14 h-14 ${colors.iconBg} rounded-2xl flex items-center justify-center border ${colors.border} mb-4 transition-transform group-hover:scale-110`}>
                        <Icon className={`w-7 h-7 ${colors.text}`} />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-1">{feature.label}</h3>
                      <p className="text-sm text-slate-400">{feature.shortDesc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function FeatureDetailView({ feature, onBackToFeatures }: { feature: FeatureDetail; onBackToFeatures: () => void }) {
  const Icon = feature.icon;
  const colors = categoryColors[feature.category];

  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      {/* Category badge */}
      <div className="mb-6">
        <span className={`inline-flex items-center gap-2 ${colors.bg} border ${colors.border} rounded-full px-4 py-1.5`}>
          <Icon className={`w-4 h-4 ${colors.text}`} />
          <span className={`text-sm font-bold ${colors.text}`}>{feature.category}</span>
        </span>
      </div>

      {/* Icon + Headline */}
      <div className="flex items-start gap-5 mb-8">
        <div className={`w-16 h-16 ${colors.iconBg} rounded-2xl flex items-center justify-center border ${colors.border} shrink-0`}>
          <Icon className={`w-8 h-8 ${colors.text}`} />
        </div>
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-white mb-2">{feature.headline}</h1>
          <p className="text-lg text-slate-400">{feature.label}</p>
        </div>
      </div>

      {/* Description */}
      <p className="text-slate-300 text-lg leading-relaxed mb-10">
        {feature.description}
      </p>

      {/* Highlights */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 mb-10">
        <h2 className="text-xl font-bold text-white mb-6">Key Highlights</h2>
        <ul className="space-y-4">
          {feature.highlights.map((highlight, i) => (
            <li key={i} className="flex items-start gap-3">
              <CheckCircle2 className={`w-5 h-5 ${colors.text} shrink-0 mt-0.5`} />
              <span className="text-slate-300">{highlight}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Back button */}
      <button
        onClick={onBackToFeatures}
        className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-6 py-3 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Features
      </button>
    </div>
  );
}

export default FeaturesPage;
