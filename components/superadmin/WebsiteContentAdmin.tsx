import React, { useState, useEffect } from 'react';
import { Save, Loader2, Plus, Trash2, ChevronDown, ChevronUp, Eye, EyeOff } from 'lucide-react';

type SubTab = 'plans' | 'features' | 'comparison' | 'addons' | 'faqs' | 'settings';

interface Plan {
  id: string;
  name: string;
  slug: string;
  monthlyPrice: number;
  staffLimit: string;
  description: string;
  features: string[];
  isHighlighted: boolean;
  sortOrder: number;
  isActive: boolean;
}

interface ComparisonRow {
  id: string;
  category: string;
  featureName: string;
  starterValue: string;
  professionalValue: string;
  enterpriseValue: string;
  sortOrder: number;
  isActive: boolean;
}

interface Addon {
  id: string;
  name: string;
  priceLabel: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

interface Faq {
  id: string;
  page: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

interface Feature {
  id: string;
  featureId: string;
  label: string;
  icon: string;
  category: string;
  shortDesc: string;
  headline: string;
  description: string;
  highlights: string[];
  sortOrder: number;
  isActive: boolean;
}

interface Setting {
  id: string;
  key: string;
  value: any;
  description: string;
}

const ICON_OPTIONS = [
  'Calendar', 'CreditCard', 'Globe', 'Zap', 'Smartphone', 'Users', 'MessageSquare',
  'Package', 'FileText', 'Gift', 'RefreshCw', 'Megaphone', 'Tag', 'Clock',
  'ShoppingBag', 'UserCog', 'BarChart3', 'Building2', 'DollarSign',
];

const CATEGORY_OPTIONS = ['Scheduling & Payments', 'Client Relationships', 'Marketing & Automation', 'Management'];

export const WebsiteContentAdmin: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('plans');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  // Data states
  const [plans, setPlans] = useState<Plan[]>([]);
  const [comparison, setComparison] = useState<ComparisonRow[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [settings, setSettings] = useState<Setting[]>([]);

  // Edit states
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [editingFeature, setEditingFeature] = useState<Feature | null>(null);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);

  useEffect(() => { loadData(); }, [subTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const endpoint = subTab === 'settings' ? '/api/superadmin/website/settings' : `/api/superadmin/website/${subTab}`;
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        switch (subTab) {
          case 'plans': setPlans(data); break;
          case 'comparison': setComparison(data); break;
          case 'addons': setAddons(data); break;
          case 'faqs': setFaqs(data); break;
          case 'features': setFeatures(data); break;
          case 'settings': setSettings(data); break;
        }
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveItem = async (type: string, id: string, data: any) => {
    setSaving(id);
    try {
      const res = await fetch(`/api/superadmin/website/${type}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) await loadData();
    } catch (error) {
      console.error('Failed to save:', error);
    } finally {
      setSaving(null);
    }
  };

  const createItem = async (type: string, data: any) => {
    setSaving('new');
    try {
      const res = await fetch(`/api/superadmin/website/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) await loadData();
    } catch (error) {
      console.error('Failed to create:', error);
    } finally {
      setSaving(null);
    }
  };

  const deleteItem = async (type: string, id: string) => {
    if (!confirm('Deactivate this item?')) return;
    setSaving(id);
    try {
      await fetch(`/api/superadmin/website/${type}/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (error) {
      console.error('Failed to delete:', error);
    } finally {
      setSaving(null);
    }
  };

  const saveSetting = async (key: string, value: any) => {
    setSaving(key);
    try {
      await fetch(`/api/superadmin/website/settings/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      });
      await loadData();
    } catch (error) {
      console.error('Failed to save setting:', error);
    } finally {
      setSaving(null);
    }
  };

  const inputClass = 'w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all';
  const btnClass = 'p-2 rounded-lg transition-colors';

  const renderPlans = () => (
    <div className="space-y-4">
      {plans.map(plan => (
        <div key={plan.id} className={`bg-slate-800/50 border rounded-xl p-4 ${plan.isActive ? 'border-slate-700' : 'border-red-800/30 opacity-60'}`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <h3 className="text-white font-bold">{plan.name}</h3>
              {plan.isHighlighted && <span className="text-xs bg-indigo-600 text-white px-2 py-0.5 rounded-full">Highlighted</span>}
              {!plan.isActive && <span className="text-xs bg-red-600/20 text-red-400 px-2 py-0.5 rounded-full">Inactive</span>}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setExpandedPlan(expandedPlan === plan.id ? null : plan.id)} className={`${btnClass} text-slate-400 hover:text-white hover:bg-slate-700`}>
                {expandedPlan === plan.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <button onClick={() => saveItem('plans', plan.id, { isActive: !plan.isActive })} className={`${btnClass} text-slate-400 hover:text-white hover:bg-slate-700`}>
                {plan.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div><span className="text-slate-500">Price:</span> <span className="text-white">₹{plan.monthlyPrice}/mo</span></div>
            <div><span className="text-slate-500">Staff:</span> <span className="text-white">{plan.staffLimit}</span></div>
            <div><span className="text-slate-500">Order:</span> <span className="text-white">{plan.sortOrder}</span></div>
          </div>
          {expandedPlan === plan.id && (
            <PlanEditor plan={plan} onSave={(data) => saveItem('plans', plan.id, data)} saving={saving === plan.id} />
          )}
        </div>
      ))}
      <button
        onClick={() => createItem('plans', { name: 'New Plan', slug: 'new-plan-' + Date.now(), monthlyPrice: 0, staffLimit: '', description: '', features: [], sortOrder: plans.length + 1 })}
        className="w-full py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-indigo-500 transition-colors flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" /> Add Plan
      </button>
    </div>
  );

  const renderComparison = () => {
    const categories = [...new Set(comparison.map(c => c.category))];
    return (
      <div className="space-y-4">
        {categories.map(cat => (
          <div key={cat} className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-800/80 font-bold text-white text-sm">{cat}</div>
            {comparison.filter(c => c.category === cat).map(row => (
              <div key={row.id} className="px-4 py-2 border-t border-slate-700/50 grid grid-cols-5 gap-2 items-center text-sm">
                <input value={row.featureName} onChange={e => setComparison(prev => prev.map(c => c.id === row.id ? { ...c, featureName: e.target.value } : c))} className={`${inputClass} col-span-1`} />
                <input value={row.starterValue} onChange={e => setComparison(prev => prev.map(c => c.id === row.id ? { ...c, starterValue: e.target.value } : c))} className={inputClass} placeholder="Starter" />
                <input value={row.professionalValue} onChange={e => setComparison(prev => prev.map(c => c.id === row.id ? { ...c, professionalValue: e.target.value } : c))} className={inputClass} placeholder="Professional" />
                <input value={row.enterpriseValue} onChange={e => setComparison(prev => prev.map(c => c.id === row.id ? { ...c, enterpriseValue: e.target.value } : c))} className={inputClass} placeholder="Enterprise" />
                <div className="flex gap-1">
                  <button onClick={() => saveItem('comparison', row.id, { featureName: row.featureName, starterValue: row.starterValue, professionalValue: row.professionalValue, enterpriseValue: row.enterpriseValue })} className={`${btnClass} bg-indigo-600 hover:bg-indigo-500 text-white`}>
                    {saving === row.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                  </button>
                  <button onClick={() => deleteItem('comparison', row.id)} className={`${btnClass} text-red-400 hover:bg-red-600/20`}>
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}
        <div className="flex gap-2">
          <input id="newCompCat" placeholder="Category" className={`${inputClass} w-40`} />
          <input id="newCompName" placeholder="Feature name" className={`${inputClass} flex-1`} />
          <button
            onClick={() => {
              const cat = (document.getElementById('newCompCat') as HTMLInputElement).value;
              const name = (document.getElementById('newCompName') as HTMLInputElement).value;
              if (cat && name) createItem('comparison', { category: cat, featureName: name, starterValue: 'false', professionalValue: 'false', enterpriseValue: 'false', sortOrder: comparison.length + 1 });
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
      </div>
    );
  };

  const renderAddons = () => (
    <div className="space-y-3">
      {addons.map(addon => (
        <div key={addon.id} className={`bg-slate-800/50 border rounded-xl p-4 grid grid-cols-4 gap-3 items-center ${addon.isActive ? 'border-slate-700' : 'border-red-800/30 opacity-60'}`}>
          <input value={addon.name} onChange={e => setAddons(prev => prev.map(a => a.id === addon.id ? { ...a, name: e.target.value } : a))} className={inputClass} placeholder="Name" />
          <input value={addon.priceLabel} onChange={e => setAddons(prev => prev.map(a => a.id === addon.id ? { ...a, priceLabel: e.target.value } : a))} className={inputClass} placeholder="Price label" />
          <input value={addon.description} onChange={e => setAddons(prev => prev.map(a => a.id === addon.id ? { ...a, description: e.target.value } : a))} className={inputClass} placeholder="Description" />
          <div className="flex gap-1">
            <button onClick={() => saveItem('addons', addon.id, { name: addon.name, priceLabel: addon.priceLabel, description: addon.description })} className={`${btnClass} bg-indigo-600 hover:bg-indigo-500 text-white`}>
              {saving === addon.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            </button>
            <button onClick={() => deleteItem('addons', addon.id)} className={`${btnClass} text-red-400 hover:bg-red-600/20`}>
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      ))}
      <button
        onClick={() => createItem('addons', { name: 'New Add-on', priceLabel: '₹0/mo', description: '', sortOrder: addons.length + 1 })}
        className="w-full py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-indigo-500 transition-colors flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" /> Add Add-on
      </button>
    </div>
  );

  const renderFaqs = () => (
    <div className="space-y-3">
      {faqs.map(faq => (
        <div key={faq.id} className={`bg-slate-800/50 border rounded-xl p-4 ${faq.isActive ? 'border-slate-700' : 'border-red-800/30 opacity-60'}`}>
          <div className="grid grid-cols-6 gap-3 items-start">
            <select value={faq.page} onChange={e => setFaqs(prev => prev.map(f => f.id === faq.id ? { ...f, page: e.target.value } : f))} className={`${inputClass} col-span-1`}>
              <option value="pricing">Pricing</option>
              <option value="features">Features</option>
              <option value="general">General</option>
            </select>
            <input value={faq.question} onChange={e => setFaqs(prev => prev.map(f => f.id === faq.id ? { ...f, question: e.target.value } : f))} className={`${inputClass} col-span-2`} placeholder="Question" />
            <textarea value={faq.answer} onChange={e => setFaqs(prev => prev.map(f => f.id === faq.id ? { ...f, answer: e.target.value } : f))} className={`${inputClass} col-span-2`} placeholder="Answer" rows={2} />
            <div className="flex gap-1 pt-1">
              <button onClick={() => saveItem('faqs', faq.id, { page: faq.page, question: faq.question, answer: faq.answer })} className={`${btnClass} bg-indigo-600 hover:bg-indigo-500 text-white`}>
                {saving === faq.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
              </button>
              <button onClick={() => deleteItem('faqs', faq.id)} className={`${btnClass} text-red-400 hover:bg-red-600/20`}>
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ))}
      <button
        onClick={() => createItem('faqs', { page: 'pricing', question: 'New question?', answer: 'Answer here.', sortOrder: faqs.length + 1 })}
        className="w-full py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-indigo-500 transition-colors flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" /> Add FAQ
      </button>
    </div>
  );

  const renderFeatures = () => (
    <div className="space-y-3">
      {features.map(feat => (
        <div key={feat.id} className={`bg-slate-800/50 border rounded-xl p-4 ${feat.isActive ? 'border-slate-700' : 'border-red-800/30 opacity-60'}`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <span className="text-white font-bold">{feat.label}</span>
              <span className="text-slate-500 text-xs">{feat.category}</span>
              <span className="text-slate-600 text-xs">icon: {feat.icon}</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setExpandedFeature(expandedFeature === feat.id ? null : feat.id)} className={`${btnClass} text-slate-400 hover:text-white hover:bg-slate-700`}>
                {expandedFeature === feat.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <button onClick={() => saveItem('features', feat.id, { isActive: !feat.isActive })} className={`${btnClass} text-slate-400 hover:text-white hover:bg-slate-700`}>
                {feat.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <p className="text-slate-400 text-sm">{feat.shortDesc}</p>
          {expandedFeature === feat.id && (
            <FeatureEditor feature={feat} onSave={(data) => saveItem('features', feat.id, data)} saving={saving === feat.id} />
          )}
        </div>
      ))}
      <button
        onClick={() => createItem('features', { featureId: 'new-feature-' + Date.now(), label: 'New Feature', icon: 'Zap', category: 'Management', shortDesc: '', headline: '', description: '', highlights: [], sortOrder: features.length + 1 })}
        className="w-full py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-indigo-500 transition-colors flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" /> Add Feature
      </button>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-3">
      {settings.map(s => (
        <div key={s.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <label className="block text-white font-medium text-sm mb-1">{s.key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</label>
              {s.description && <p className="text-slate-500 text-xs">{s.description}</p>}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={typeof s.value === 'string' ? s.value.replace(/^"|"$/g, '') : JSON.stringify(s.value)}
                onChange={e => setSettings(prev => prev.map(item => item.id === s.id ? { ...item, value: e.target.value } : item))}
                className="w-64 bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm"
              />
              <button
                onClick={() => saveSetting(s.key, settings.find(item => item.id === s.id)?.value)}
                className={`${btnClass} bg-indigo-600 hover:bg-indigo-500 text-white`}
              >
                {saving === s.key ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
        <h2 className="text-xl font-bold text-white mb-4">Website Content Management</h2>
        <p className="text-slate-400 text-sm mb-6">Manage the content displayed on the public Pricing and Features pages.</p>

        {/* Sub-tabs */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {(['plans', 'features', 'comparison', 'addons', 'faqs', 'settings'] as SubTab[]).map(tab => (
            <button
              key={tab}
              onClick={() => setSubTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                subTab === tab ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            Loading...
          </div>
        ) : (
          <>
            {subTab === 'plans' && renderPlans()}
            {subTab === 'comparison' && renderComparison()}
            {subTab === 'addons' && renderAddons()}
            {subTab === 'faqs' && renderFaqs()}
            {subTab === 'features' && renderFeatures()}
            {subTab === 'settings' && renderSettings()}
          </>
        )}
      </div>
    </div>
  );
};

// Inline plan editor
function PlanEditor({ plan, onSave, saving }: { plan: Plan; onSave: (data: any) => void; saving: boolean }) {
  const [name, setName] = useState(plan.name);
  const [slug, setSlug] = useState(plan.slug);
  const [monthlyPrice, setMonthlyPrice] = useState(plan.monthlyPrice.toString());
  const [staffLimit, setStaffLimit] = useState(plan.staffLimit);
  const [description, setDescription] = useState(plan.description);
  const [features, setFeatures] = useState<string[]>(plan.features || []);
  const [isHighlighted, setIsHighlighted] = useState(plan.isHighlighted);
  const [sortOrder, setSortOrder] = useState(plan.sortOrder.toString());
  const [newFeature, setNewFeature] = useState('');

  const inputClass = 'w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all';

  return (
    <div className="mt-4 space-y-3 border-t border-slate-700 pt-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Name</label>
          <input value={name} onChange={e => setName(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Slug</label>
          <input value={slug} onChange={e => setSlug(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Monthly Price (₹)</label>
          <input type="number" value={monthlyPrice} onChange={e => setMonthlyPrice(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Staff Limit</label>
          <input value={staffLimit} onChange={e => setStaffLimit(e.target.value)} className={inputClass} />
        </div>
        <div className="col-span-2">
          <label className="text-slate-500 text-xs mb-1 block">Description</label>
          <input value={description} onChange={e => setDescription(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Sort Order</label>
          <input type="number" value={sortOrder} onChange={e => setSortOrder(e.target.value)} className={inputClass} />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
            <input type="checkbox" checked={isHighlighted} onChange={e => setIsHighlighted(e.target.checked)} className="rounded" />
            Highlighted (Most Popular)
          </label>
        </div>
      </div>
      <div>
        <label className="text-slate-500 text-xs mb-1 block">Features List</label>
        <div className="space-y-1">
          {features.map((f, i) => (
            <div key={i} className="flex gap-2">
              <input value={f} onChange={e => setFeatures(prev => prev.map((item, idx) => idx === i ? e.target.value : item))} className={`${inputClass} flex-1`} />
              <button onClick={() => setFeatures(prev => prev.filter((_, idx) => idx !== i))} className="p-2 text-red-400 hover:bg-red-600/20 rounded-lg"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
          <div className="flex gap-2">
            <input value={newFeature} onChange={e => setNewFeature(e.target.value)} placeholder="Add feature..." className={`${inputClass} flex-1`} onKeyDown={e => { if (e.key === 'Enter' && newFeature) { setFeatures(prev => [...prev, newFeature]); setNewFeature(''); }}} />
            <button onClick={() => { if (newFeature) { setFeatures(prev => [...prev, newFeature]); setNewFeature(''); }}} className="p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"><Plus className="w-3 h-3" /></button>
          </div>
        </div>
      </div>
      <button
        onClick={() => onSave({ name, slug, monthlyPrice: parseInt(monthlyPrice), staffLimit, description, features, isHighlighted, sortOrder: parseInt(sortOrder) })}
        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold flex items-center gap-2"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Plan
      </button>
    </div>
  );
}

// Inline feature editor
function FeatureEditor({ feature, onSave, saving }: { feature: Feature; onSave: (data: any) => void; saving: boolean }) {
  const [label, setLabel] = useState(feature.label);
  const [featureId, setFeatureId] = useState(feature.featureId);
  const [icon, setIcon] = useState(feature.icon);
  const [category, setCategory] = useState(feature.category);
  const [shortDesc, setShortDesc] = useState(feature.shortDesc);
  const [headline, setHeadline] = useState(feature.headline);
  const [description, setDescription] = useState(feature.description);
  const [highlights, setHighlights] = useState<string[]>(feature.highlights || []);
  const [sortOrder, setSortOrder] = useState(feature.sortOrder.toString());
  const [newHighlight, setNewHighlight] = useState('');

  const inputClass = 'w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all';

  return (
    <div className="mt-4 space-y-3 border-t border-slate-700 pt-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Label</label>
          <input value={label} onChange={e => setLabel(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Feature ID</label>
          <input value={featureId} onChange={e => setFeatureId(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Icon</label>
          <select value={icon} onChange={e => setIcon(e.target.value)} className={inputClass}>
            {ICON_OPTIONS.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Category</label>
          <select value={category} onChange={e => setCategory(e.target.value)} className={inputClass}>
            {CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className="text-slate-500 text-xs mb-1 block">Short Description</label>
          <input value={shortDesc} onChange={e => setShortDesc(e.target.value)} className={inputClass} />
        </div>
        <div className="col-span-2">
          <label className="text-slate-500 text-xs mb-1 block">Headline</label>
          <input value={headline} onChange={e => setHeadline(e.target.value)} className={inputClass} />
        </div>
        <div className="col-span-2">
          <label className="text-slate-500 text-xs mb-1 block">Description</label>
          <textarea value={description} onChange={e => setDescription(e.target.value)} className={inputClass} rows={3} />
        </div>
        <div>
          <label className="text-slate-500 text-xs mb-1 block">Sort Order</label>
          <input type="number" value={sortOrder} onChange={e => setSortOrder(e.target.value)} className={inputClass} />
        </div>
      </div>
      <div>
        <label className="text-slate-500 text-xs mb-1 block">Highlights</label>
        <div className="space-y-1">
          {highlights.map((h, i) => (
            <div key={i} className="flex gap-2">
              <input value={h} onChange={e => setHighlights(prev => prev.map((item, idx) => idx === i ? e.target.value : item))} className={`${inputClass} flex-1`} />
              <button onClick={() => setHighlights(prev => prev.filter((_, idx) => idx !== i))} className="p-2 text-red-400 hover:bg-red-600/20 rounded-lg"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
          <div className="flex gap-2">
            <input value={newHighlight} onChange={e => setNewHighlight(e.target.value)} placeholder="Add highlight..." className={`${inputClass} flex-1`} onKeyDown={e => { if (e.key === 'Enter' && newHighlight) { setHighlights(prev => [...prev, newHighlight]); setNewHighlight(''); }}} />
            <button onClick={() => { if (newHighlight) { setHighlights(prev => [...prev, newHighlight]); setNewHighlight(''); }}} className="p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg"><Plus className="w-3 h-3" /></button>
          </div>
        </div>
      </div>
      <button
        onClick={() => onSave({ featureId, label, icon, category, shortDesc, headline, description, highlights, sortOrder: parseInt(sortOrder) })}
        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold flex items-center gap-2"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Feature
      </button>
    </div>
  );
}
