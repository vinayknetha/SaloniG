import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, ChevronDown, ChevronRight, Save, X, Tag, Loader2 } from 'lucide-react';
import { ExpenseCategory, ExpenseSubCategory } from '../types';

interface ExpenseCategorySettingsProps {
  businessId?: string;
}

export const ExpenseCategorySettings: React.FC<ExpenseCategorySettingsProps> = ({ businessId }) => {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Add category form
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('Tag');
  const [savingCat, setSavingCat] = useState(false);

  // Edit category
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');

  // Add sub-category form
  const [addingSubTo, setAddingSubTo] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  // Edit sub-category
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState('');

  const fetchCategories = async () => {
    try {
      const params = new URLSearchParams();
      if (businessId) params.set('businessId', businessId);
      const res = await fetch(`/api/expense-categories?${params}`);
      if (res.ok) setCategories(await res.json());
    } catch (err) {
      console.error('Error fetching categories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategories(); }, [businessId]);

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    setSavingCat(true);
    try {
      const res = await fetch('/api/expense-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, name: newCatName.trim(), icon: newCatIcon })
      });
      if (res.ok) {
        const cat = await res.json();
        setCategories(prev => [...prev, cat]);
        setNewCatName('');
        setShowAddCategory(false);
      }
    } catch (err) {
      console.error('Error creating category:', err);
    } finally {
      setSavingCat(false);
    }
  };

  const handleUpdateCategory = async (catId: string) => {
    if (!editCatName.trim()) return;
    try {
      const res = await fetch(`/api/expense-categories/${catId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editCatName.trim() })
      });
      if (res.ok) {
        const updated = await res.json();
        setCategories(prev => prev.map(c => c.id === catId ? { ...c, name: updated.name } : c));
        setEditingCatId(null);
      }
    } catch (err) {
      console.error('Error updating category:', err);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    try {
      const res = await fetch(`/api/expense-categories/${catId}`, { method: 'DELETE' });
      if (res.ok) {
        setCategories(prev => prev.filter(c => c.id !== catId));
      }
    } catch (err) {
      console.error('Error deleting category:', err);
    }
  };

  const handleAddSubCategory = async (catId: string) => {
    if (!newSubName.trim()) return;
    setSavingSub(true);
    try {
      const res = await fetch(`/api/expense-categories/${catId}/sub-categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, name: newSubName.trim() })
      });
      if (res.ok) {
        const sub = await res.json();
        setCategories(prev => prev.map(c =>
          c.id === catId ? { ...c, subCategories: [...(c.subCategories || []), sub] } : c
        ));
        setNewSubName('');
        setAddingSubTo(null);
      }
    } catch (err) {
      console.error('Error creating sub-category:', err);
    } finally {
      setSavingSub(false);
    }
  };

  const handleUpdateSubCategory = async (catId: string, subId: string) => {
    if (!editSubName.trim()) return;
    try {
      const res = await fetch(`/api/expense-categories/${catId}/sub-categories/${subId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editSubName.trim() })
      });
      if (res.ok) {
        const updated = await res.json();
        setCategories(prev => prev.map(c =>
          c.id === catId ? {
            ...c,
            subCategories: (c.subCategories || []).map(s => s.id === subId ? { ...s, name: updated.name } : s)
          } : c
        ));
        setEditingSubId(null);
      }
    } catch (err) {
      console.error('Error updating sub-category:', err);
    }
  };

  const handleDeleteSubCategory = async (catId: string, subId: string) => {
    try {
      const res = await fetch(`/api/expense-categories/${catId}/sub-categories/${subId}`, { method: 'DELETE' });
      if (res.ok) {
        setCategories(prev => prev.map(c =>
          c.id === catId ? {
            ...c,
            subCategories: (c.subCategories || []).filter(s => s.id !== subId)
          } : c
        ));
      }
    } catch (err) {
      console.error('Error deleting sub-category:', err);
    }
  };

  const isGlobal = (item: { businessId?: string | null }) => !item.businessId;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-white">Expense Categories</h2>
          <p className="text-sm text-slate-400 mt-1">Manage categories and sub-categories for store expenses</p>
        </div>
        <button
          onClick={() => { setShowAddCategory(true); setNewCatName(''); }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-medium text-sm transition-all"
        >
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </div>

      {/* Add Category Form */}
      {showAddCategory && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Category Name</label>
            <input
              autoFocus
              type="text"
              value={newCatName}
              onChange={e => setNewCatName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddCategory()}
              className="w-full bg-slate-900 border border-slate-600 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none"
              placeholder="e.g. Marketing"
            />
          </div>
          <button onClick={handleAddCategory} disabled={savingCat || !newCatName.trim()} className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl font-medium text-sm flex items-center gap-2">
            {savingCat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
          </button>
          <button onClick={() => setShowAddCategory(false)} className="text-slate-500 hover:text-white px-3 py-2.5">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Categories List */}
      <div className="space-y-3">
        {categories.length === 0 ? (
          <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-8 text-center">
            <Tag className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No expense categories found</p>
          </div>
        ) : (
          categories.map(cat => {
            const subs = cat.subCategories || [];
            const isExpanded = expandedId === cat.id;
            const global = isGlobal(cat);

            return (
              <div key={cat.id} className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                {/* Category Row */}
                <div className="flex items-center gap-3 p-4">
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : cat.id)}
                    className="text-slate-500 hover:text-white transition-colors"
                  >
                    {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </button>

                  {editingCatId === cat.id ? (
                    <div className="flex-1 flex gap-2 items-center">
                      <input
                        autoFocus
                        type="text"
                        value={editCatName}
                        onChange={e => setEditCatName(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleUpdateCategory(cat.id)}
                        className="flex-1 bg-slate-900 border border-slate-600 rounded-lg py-1.5 px-3 text-white text-sm focus:border-indigo-500 outline-none"
                      />
                      <button onClick={() => handleUpdateCategory(cat.id)} className="text-green-400 hover:text-green-300"><Save className="w-4 h-4" /></button>
                      <button onClick={() => setEditingCatId(null)} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-white">{cat.name}</span>
                          {global && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400 uppercase font-bold">Default</span>}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{subs.length} sub-categor{subs.length === 1 ? 'y' : 'ies'}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { setEditingCatId(cat.id); setEditCatName(cat.name); }}
                          className="p-2 text-slate-500 hover:text-indigo-400 transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Expanded Sub-Categories */}
                {isExpanded && (
                  <div className="border-t border-slate-700 bg-slate-850">
                    {subs.length > 0 && (
                      <div className="divide-y divide-slate-700/50">
                        {subs.map(sub => (
                          <div key={sub.id} className="flex items-center gap-3 px-4 py-3 pl-14">
                            {editingSubId === sub.id ? (
                              <div className="flex-1 flex gap-2 items-center">
                                <input
                                  autoFocus
                                  type="text"
                                  value={editSubName}
                                  onChange={e => setEditSubName(e.target.value)}
                                  onKeyDown={e => e.key === 'Enter' && handleUpdateSubCategory(cat.id, sub.id)}
                                  className="flex-1 bg-slate-900 border border-slate-600 rounded-lg py-1.5 px-3 text-white text-sm focus:border-indigo-500 outline-none"
                                />
                                <button onClick={() => handleUpdateSubCategory(cat.id, sub.id)} className="text-green-400 hover:text-green-300"><Save className="w-4 h-4" /></button>
                                <button onClick={() => setEditingSubId(null)} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
                              </div>
                            ) : (
                              <>
                                <span className="flex-1 text-sm text-slate-300">{sub.name}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => { setEditingSubId(sub.id); setEditSubName(sub.name); }}
                                    className="p-1.5 text-slate-500 hover:text-indigo-400 transition-colors"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSubCategory(cat.id, sub.id)}
                                    className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add Sub-Category */}
                    {addingSubTo === cat.id ? (
                      <div className="flex gap-2 items-center px-4 py-3 pl-14 border-t border-slate-700/50">
                        <input
                          autoFocus
                          type="text"
                          value={newSubName}
                          onChange={e => setNewSubName(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleAddSubCategory(cat.id)}
                          className="flex-1 bg-slate-900 border border-slate-600 rounded-lg py-1.5 px-3 text-white text-sm focus:border-indigo-500 outline-none"
                          placeholder="Sub-category name"
                        />
                        <button onClick={() => handleAddSubCategory(cat.id)} disabled={savingSub || !newSubName.trim()} className="text-green-400 hover:text-green-300 disabled:opacity-50">
                          {savingSub ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        </button>
                        <button onClick={() => { setAddingSubTo(null); setNewSubName(''); }} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setAddingSubTo(cat.id); setNewSubName(''); }}
                        className="flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 px-4 py-3 pl-14 w-full text-left transition-colors border-t border-slate-700/50"
                      >
                        <Plus className="w-4 h-4" /> Add sub-category
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
