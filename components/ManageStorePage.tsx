import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, Loader2, Plus, Trash2, Eye, EyeOff, Upload, Copy, Image, Users, Tag, Globe, Settings, FileText, Star, ChevronDown } from 'lucide-react';

type Tab = 'general' | 'gallery' | 'highlights' | 'team' | 'offers' | 'social' | 'sections';

const HIGHLIGHT_ICONS = ['Sparkles', 'Car', 'Scissors', 'Heart', 'Users', 'Home', 'Baby', 'Shield', 'Clock', 'Leaf', 'Crown', 'CheckCircle'];
const SOCIAL_PLATFORMS = ['instagram', 'facebook', 'youtube', 'website', 'whatsapp'];
const SECTION_KEYS = [
  { key: 'hero', label: 'Hero / Header' },
  { key: 'gallery', label: 'Gallery' },
  { key: 'about', label: 'About Us' },
  { key: 'highlights', label: 'Highlights' },
  { key: 'team', label: 'Team' },
  { key: 'services', label: 'Services Preview' },
  { key: 'offers', label: 'Offers' },
  { key: 'contact', label: 'Contact' },
  { key: 'social', label: 'Social Links' },
];

interface ManageStorePageProps {
  stores: Array<{ storeId: string; name: string }>;
  onBack: () => void;
}

export const ManageStorePage: React.FC<ManageStorePageProps> = ({ stores, onBack }) => {
  const [selectedStoreId, setSelectedStoreId] = useState(stores[0]?.storeId || '');
  const [tab, setTab] = useState<Tab>('general');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  // Data states
  const [page, setPage] = useState<any>({ tagline: '', aboutText: '', brandStory: '', yearsInBusiness: '', coverImage: '', logoImage: '', themeColor: '#6366f1', isPublished: false });
  const [gallery, setGallery] = useState<any[]>([]);
  const [highlights, setHighlights] = useState<any[]>([]);
  const [teamFeatures, setTeamFeatures] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [socialLinks, setSocialLinks] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>(SECTION_KEYS.map((s, i) => ({ key: s.key, isVisible: true, sortOrder: i })));
  const [availableStaff, setAvailableStaff] = useState<any[]>([]);

  const loadData = async () => {
    if (!selectedStoreId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/store-page/${selectedStoreId}/manage`);
      if (res.ok) {
        const data = await res.json();
        if (data.page) setPage(data.page);
        else setPage({ tagline: '', aboutText: '', brandStory: '', yearsInBusiness: '', coverImage: '', logoImage: '', themeColor: '#6366f1', isPublished: false });
        setGallery(data.gallery || []);
        setHighlights(data.highlights || []);
        setTeamFeatures(data.teamFeatures || []);
        setOffers(data.offers || []);
        setSocialLinks(data.socialLinks || []);
        if (data.sections?.length) setSections(data.sections);
        else setSections(SECTION_KEYS.map((s, i) => ({ key: s.key, isVisible: true, sortOrder: i })));
        setAvailableStaff(data.availableStaff || []);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, [selectedStoreId]);

  const saveGeneral = async () => {
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...page, sections }),
      });
      setMsg('Saved!');
      setTimeout(() => setMsg(''), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const saveHighlights = async () => {
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}/highlights`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: highlights }),
      });
      setMsg('Highlights saved!');
      setTimeout(() => setMsg(''), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const saveTeamFeatures = async () => {
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}/team-features`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: teamFeatures }),
      });
      setMsg('Team features saved!');
      setTimeout(() => setMsg(''), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const saveSocialLinks = async () => {
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}/social-links`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: socialLinks }),
      });
      setMsg('Social links saved!');
      setTimeout(() => setMsg(''), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const addGalleryItem = async (mediaData: string) => {
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}/gallery`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaData, sortOrder: gallery.length }),
      });
      await loadData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const deleteGalleryItem = async (id: string) => {
    await fetch(`/api/store-page/${selectedStoreId}/gallery/${id}`, { method: 'DELETE' });
    await loadData();
  };

  const addOffer = async () => {
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}/offers`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New Offer', sortOrder: offers.length }),
      });
      await loadData();
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const saveOffer = async (id: string, data: any) => {
    await fetch(`/api/store-page/${selectedStoreId}/offers/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    setMsg('Offer saved!');
    setTimeout(() => setMsg(''), 2000);
  };

  const deleteOffer = async (id: string) => {
    await fetch(`/api/store-page/${selectedStoreId}/offers/${id}`, { method: 'DELETE' });
    await loadData();
  };

  const copyFromStore = async (sourceStoreId: string) => {
    if (!confirm('Copy all store page content from the selected store? This will overwrite current content.')) return;
    setSaving(true);
    try {
      await fetch(`/api/store-page/${selectedStoreId}/copy-from/${sourceStoreId}`, { method: 'POST' });
      await loadData();
      setMsg('Content copied!');
      setTimeout(() => setMsg(''), 2000);
    } catch (e) { console.error(e); }
    finally { setSaving(false); }
  };

  const handleImageUpload = (callback: (base64: string) => void) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) { alert('Max 2MB per image'); return; }
      const reader = new FileReader();
      reader.onload = () => callback(reader.result as string);
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const inputClass = 'w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all';
  const btnClass = 'px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold flex items-center gap-2 transition-colors';

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'general', label: 'General', icon: <FileText className="w-4 h-4" /> },
    { key: 'gallery', label: 'Gallery', icon: <Image className="w-4 h-4" /> },
    { key: 'highlights', label: 'Highlights', icon: <Star className="w-4 h-4" /> },
    { key: 'team', label: 'Team', icon: <Users className="w-4 h-4" /> },
    { key: 'offers', label: 'Offers', icon: <Tag className="w-4 h-4" /> },
    { key: 'social', label: 'Social', icon: <Globe className="w-4 h-4" /> },
    { key: 'sections', label: 'Sections', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button onClick={onBack} className="p-2 hover:bg-slate-800 rounded-xl"><ArrowLeft className="w-5 h-5 text-slate-400" /></button>
          <h1 className="text-xl font-black text-white flex-1">Manage Store Page</h1>
          {msg && <span className="text-green-400 text-sm font-bold">{msg}</span>}
        </div>

        {/* Store Selector */}
        {stores.length > 1 && (
          <div className="mb-4">
            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 block mb-1">Select Store</label>
            <select value={selectedStoreId} onChange={e => setSelectedStoreId(e.target.value)} className={inputClass}>
              {stores.map(s => <option key={s.storeId} value={s.storeId}>{s.name}</option>)}
            </select>
          </div>
        )}

        {/* Copy from another store */}
        {stores.length > 1 && (
          <div className="mb-4 flex items-center gap-2">
            <Copy className="w-4 h-4 text-slate-500" />
            <span className="text-xs text-slate-500">Copy from:</span>
            {stores.filter(s => s.storeId !== selectedStoreId).map(s => (
              <button key={s.storeId} onClick={() => copyFromStore(s.storeId)} className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs rounded-lg border border-slate-700">
                {s.name}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-indigo-500" /></div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex gap-1 mb-6 overflow-x-auto pb-1">
              {tabs.map(t => (
                <button key={t.key} onClick={() => setTab(t.key)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${tab === t.key ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                  {t.icon} {t.label}
                </button>
              ))}
            </div>

            {/* General Tab */}
            {tab === 'general' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-4">
                  <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
                    <input type="checkbox" checked={page.isPublished} onChange={e => setPage({ ...page, isPublished: e.target.checked })} className="rounded" />
                    Published (visible to public)
                  </label>
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Tagline</label>
                  <input value={page.tagline || ''} onChange={e => setPage({ ...page, tagline: e.target.value })} className={inputClass} placeholder="e.g., Premium salon experience" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">About Text</label>
                  <textarea value={page.aboutText || ''} onChange={e => setPage({ ...page, aboutText: e.target.value })} className={`${inputClass} h-28`} placeholder="Tell customers about your salon..." />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Brand Story</label>
                  <textarea value={page.brandStory || ''} onChange={e => setPage({ ...page, brandStory: e.target.value })} className={`${inputClass} h-20`} placeholder="Your story..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Years in Business</label>
                    <input type="number" value={page.yearsInBusiness || ''} onChange={e => setPage({ ...page, yearsInBusiness: parseInt(e.target.value) || '' })} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Theme Color</label>
                    <input type="color" value={page.themeColor || '#6366f1'} onChange={e => setPage({ ...page, themeColor: e.target.value })} className="w-full h-10 rounded-xl cursor-pointer" />
                  </div>
                </div>
                {/* Cover & Logo */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Cover Image</label>
                    <div className="relative h-32 bg-slate-800 rounded-xl overflow-hidden border border-slate-700">
                      {page.coverImage ? (
                        <img src={page.coverImage} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-600"><Image className="w-8 h-8" /></div>
                      )}
                      <button onClick={() => handleImageUpload(img => setPage({ ...page, coverImage: img }))} className="absolute bottom-2 right-2 p-1.5 bg-slate-900/80 rounded-lg text-slate-400 hover:text-white">
                        <Upload className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Logo</label>
                    <div className="relative h-32 bg-slate-800 rounded-xl overflow-hidden border border-slate-700 flex items-center justify-center">
                      {page.logoImage ? (
                        <img src={page.logoImage} alt="" className="max-h-full max-w-full object-contain" />
                      ) : (
                        <div className="text-slate-600"><Image className="w-8 h-8" /></div>
                      )}
                      <button onClick={() => handleImageUpload(img => setPage({ ...page, logoImage: img }))} className="absolute bottom-2 right-2 p-1.5 bg-slate-900/80 rounded-lg text-slate-400 hover:text-white">
                        <Upload className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                <button onClick={saveGeneral} disabled={saving} className={btnClass}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save General
                </button>
              </div>
            )}

            {/* Gallery Tab */}
            {tab === 'gallery' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {gallery.map(item => (
                    <div key={item.id} className="relative aspect-square rounded-xl overflow-hidden bg-slate-800 group">
                      <img src={item.mediaData} alt="" className="w-full h-full object-cover" />
                      <button onClick={() => deleteGalleryItem(item.id)} className="absolute top-1 right-1 p-1 bg-red-600/80 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 className="w-3 h-3 text-white" />
                      </button>
                    </div>
                  ))}
                  <button onClick={() => handleImageUpload(addGalleryItem)} className="aspect-square rounded-xl border-2 border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500 hover:text-indigo-400 hover:border-indigo-500 transition-colors">
                    <Plus className="w-6 h-6" />
                    <span className="text-[10px] mt-1">Add Image</span>
                  </button>
                </div>
                <p className="text-xs text-slate-500">{gallery.length}/20 images</p>
              </div>
            )}

            {/* Highlights Tab */}
            {tab === 'highlights' && (
              <div className="space-y-3">
                {highlights.map((h, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <select value={h.icon} onChange={e => setHighlights(prev => prev.map((item, idx) => idx === i ? { ...item, icon: e.target.value } : item))} className={`${inputClass} w-32`}>
                      {HIGHLIGHT_ICONS.map(ic => <option key={ic} value={ic}>{ic}</option>)}
                    </select>
                    <input value={h.title} onChange={e => setHighlights(prev => prev.map((item, idx) => idx === i ? { ...item, title: e.target.value } : item))} className={`${inputClass} flex-1`} placeholder="Title" />
                    <input value={h.description || ''} onChange={e => setHighlights(prev => prev.map((item, idx) => idx === i ? { ...item, description: e.target.value } : item))} className={`${inputClass} flex-1`} placeholder="Description (optional)" />
                    <button onClick={() => setHighlights(prev => prev.filter((_, idx) => idx !== i))} className="p-2 text-red-400 hover:bg-red-600/20 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
                <button onClick={() => setHighlights(prev => [...prev, { icon: 'CheckCircle', title: '', description: '', sortOrder: prev.length }])} className="w-full py-2 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-indigo-400 hover:border-indigo-500 text-sm flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Highlight
                </button>
                <button onClick={saveHighlights} disabled={saving} className={btnClass}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Highlights
                </button>
              </div>
            )}

            {/* Team Tab */}
            {tab === 'team' && (
              <div className="space-y-3">
                {teamFeatures.map((tf, i) => (
                  <div key={i} className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <select value={tf.staffId} onChange={e => setTeamFeatures(prev => prev.map((item, idx) => idx === i ? { ...item, staffId: e.target.value } : item))} className={`${inputClass} flex-1`}>
                        <option value="">Select Staff</option>
                        {availableStaff.map(s => <option key={s.staffId} value={s.staffId}>{s.name} - {s.designation || 'Staff'}</option>)}
                      </select>
                      <button onClick={() => setTeamFeatures(prev => prev.filter((_, idx) => idx !== i))} className="p-2 text-red-400 hover:bg-red-600/20 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <input value={tf.badge || ''} onChange={e => setTeamFeatures(prev => prev.map((item, idx) => idx === i ? { ...item, badge: e.target.value } : item))} className={inputClass} placeholder="Badge (e.g., Star Stylist, Bridal Expert)" />
                    <textarea value={tf.bio || ''} onChange={e => setTeamFeatures(prev => prev.map((item, idx) => idx === i ? { ...item, bio: e.target.value } : item))} className={`${inputClass} h-16`} placeholder="Short bio..." />
                    <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                      <input type="checkbox" checked={tf.isFeatured !== false} onChange={e => setTeamFeatures(prev => prev.map((item, idx) => idx === i ? { ...item, isFeatured: e.target.checked } : item))} className="rounded" />
                      Featured / Star Employee
                    </label>
                  </div>
                ))}
                <button onClick={() => setTeamFeatures(prev => [...prev, { staffId: '', bio: '', badge: '', isFeatured: false, sortOrder: prev.length }])} className="w-full py-2 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-indigo-400 hover:border-indigo-500 text-sm flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Team Member
                </button>
                <button onClick={saveTeamFeatures} disabled={saving} className={btnClass}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Team
                </button>
              </div>
            )}

            {/* Offers Tab */}
            {tab === 'offers' && (
              <div className="space-y-3">
                {offers.map(offer => (
                  <div key={offer.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-3 space-y-2">
                    <div className="flex gap-2">
                      <input value={offer.title} onChange={e => { const updated = offers.map(o => o.id === offer.id ? { ...o, title: e.target.value } : o); setOffers(updated); }} className={`${inputClass} flex-1`} placeholder="Offer title" />
                      <input value={offer.discountText || ''} onChange={e => { const updated = offers.map(o => o.id === offer.id ? { ...o, discountText: e.target.value } : o); setOffers(updated); }} className={`${inputClass} w-28`} placeholder="e.g., 20% OFF" />
                    </div>
                    <textarea value={offer.description || ''} onChange={e => { const updated = offers.map(o => o.id === offer.id ? { ...o, description: e.target.value } : o); setOffers(updated); }} className={`${inputClass} h-14`} placeholder="Description" />
                    <div className="flex gap-2">
                      <input type="date" value={offer.validFrom || ''} onChange={e => { const updated = offers.map(o => o.id === offer.id ? { ...o, validFrom: e.target.value } : o); setOffers(updated); }} className={inputClass} />
                      <input type="date" value={offer.validUntil || ''} onChange={e => { const updated = offers.map(o => o.id === offer.id ? { ...o, validUntil: e.target.value } : o); setOffers(updated); }} className={inputClass} />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => saveOffer(offer.id, offer)} className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg flex items-center gap-1"><Save className="w-3 h-3" /> Save</button>
                      <button onClick={() => deleteOffer(offer.id)} className="px-3 py-1.5 bg-red-600/20 text-red-400 text-xs font-bold rounded-lg flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
                    </div>
                  </div>
                ))}
                <button onClick={addOffer} className="w-full py-2 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-indigo-400 hover:border-indigo-500 text-sm flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Offer
                </button>
              </div>
            )}

            {/* Social Tab */}
            {tab === 'social' && (
              <div className="space-y-3">
                {socialLinks.map((link, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <select value={link.platform} onChange={e => setSocialLinks(prev => prev.map((item, idx) => idx === i ? { ...item, platform: e.target.value } : item))} className={`${inputClass} w-36`}>
                      {SOCIAL_PLATFORMS.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                    </select>
                    <input value={link.url} onChange={e => setSocialLinks(prev => prev.map((item, idx) => idx === i ? { ...item, url: e.target.value } : item))} className={`${inputClass} flex-1`} placeholder="URL" />
                    <button onClick={() => setSocialLinks(prev => prev.filter((_, idx) => idx !== i))} className="p-2 text-red-400 hover:bg-red-600/20 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
                <button onClick={() => setSocialLinks(prev => [...prev, { platform: 'instagram', url: '', sortOrder: prev.length }])} className="w-full py-2 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-indigo-400 hover:border-indigo-500 text-sm flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Link
                </button>
                <button onClick={saveSocialLinks} disabled={saving} className={btnClass}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Social Links
                </button>
              </div>
            )}

            {/* Sections Tab */}
            {tab === 'sections' && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 mb-3">Toggle which sections appear on your public store page.</p>
                {sections.map((s, i) => {
                  const label = SECTION_KEYS.find(sk => sk.key === s.key)?.label || s.key;
                  return (
                    <div key={s.key} className="flex items-center justify-between bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3">
                      <span className="text-sm text-white font-medium">{label}</span>
                      <button onClick={() => setSections(prev => prev.map((item, idx) => idx === i ? { ...item, isVisible: !item.isVisible } : item))}
                        className={`p-2 rounded-lg transition-colors ${s.isVisible ? 'text-green-400 bg-green-500/10' : 'text-slate-600 bg-slate-800'}`}>
                        {s.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  );
                })}
                <button onClick={saveGeneral} disabled={saving} className={btnClass}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Sections
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
