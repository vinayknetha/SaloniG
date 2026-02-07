import React, { useState, useEffect } from 'react';
import { Plus, Edit3, Trash2, Save, X, Loader2, Eye, ThumbsUp, ThumbsDown, FileText, FolderOpen, ChevronDown, Search, ArrowLeft } from 'lucide-react';

interface KBCategory {
  category_id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sort_order: number;
  is_visible: boolean;
  folder_count: number;
  article_count: number;
  folders: KBFolder[];
}

interface KBFolder {
  folder_id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  is_visible: boolean;
  article_count: number;
}

interface KBArticle {
  article_id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: string;
  view_count: number;
  helpful_yes: number;
  helpful_no: number;
  tags: string[];
  created_at: string;
  updated_at: string;
  published_at: string | null;
  folder_name: string;
  category_name: string;
}

type AdminView = 'list' | 'create' | 'edit' | 'categories';

export const KnowledgeBaseAdmin: React.FC = () => {
  const [view, setView] = useState<AdminView>('list');
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [categories, setCategories] = useState<KBCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState('');

  // Article form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formExcerpt, setFormExcerpt] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formFolderId, setFormFolderId] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formStatus, setFormStatus] = useState<'draft' | 'published'>('draft');

  // Category/folder form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catFormName, setCatFormName] = useState('');
  const [catFormDesc, setCatFormDesc] = useState('');
  const [catFormIcon, setCatFormIcon] = useState('HelpCircle');
  const [catFormOrder, setCatFormOrder] = useState(0);
  const [showCatForm, setShowCatForm] = useState(false);

  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderFormName, setFolderFormName] = useState('');
  const [folderFormDesc, setFolderFormDesc] = useState('');
  const [folderFormCatId, setFolderFormCatId] = useState('');
  const [folderFormOrder, setFolderFormOrder] = useState(0);
  const [showFolderForm, setShowFolderForm] = useState(false);

  useEffect(() => {
    if (view === 'list') fetchArticles();
    if (view === 'categories' || view === 'create' || view === 'edit') fetchCategories();
  }, [view]);

  const fetchArticles = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (searchFilter) params.set('search', searchFilter);
      params.set('limit', '100');
      const res = await fetch(`/api/superadmin/kb/articles?${params}`);
      const data = await res.json();
      if (data.success) setArticles(data.data);
    } catch (err) {
      console.error('Failed to fetch articles:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/superadmin/kb/categories');
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch (err) {
      console.error('Failed to fetch categories:', err);
    }
  };

  const resetArticleForm = () => {
    setEditingId(null);
    setFormTitle('');
    setFormContent('');
    setFormExcerpt('');
    setFormCategoryId('');
    setFormFolderId('');
    setFormTags('');
    setFormVideoUrl('');
    setFormStatus('draft');
  };

  const openCreateArticle = () => {
    resetArticleForm();
    setView('create');
  };

  const openEditArticle = async (article: KBArticle) => {
    setLoading(true);
    try {
      // Fetch full article content
      const res = await fetch(`/api/kb/articles/${article.slug}`);
      const data = await res.json();
      if (data.success) {
        const a = data.data;
        setEditingId(a.article_id);
        setFormTitle(a.title);
        setFormContent(a.content || '');
        setFormExcerpt(a.excerpt || '');
        setFormTags((a.tags || []).join(', '));
        setFormVideoUrl(a.video_url || '');
        setFormStatus(article.status as 'draft' | 'published');
        // Need to find category/folder IDs
        await fetchCategories();
        // Find the folder and category
        for (const cat of categories) {
          const folder = cat.folders.find(f => f.folder_id === a.folder_id);
          if (folder) {
            setFormCategoryId(cat.category_id);
            setFormFolderId(folder.folder_id);
            break;
          }
        }
        setView('edit');
      }
    } catch (err) {
      console.error('Failed to fetch article:', err);
    } finally {
      setLoading(false);
    }
  };

  const saveArticle = async () => {
    if (!formTitle.trim() || !formFolderId) return;
    setSaving(true);
    try {
      const body = {
        title: formTitle,
        folderId: formFolderId,
        content: formContent,
        excerpt: formExcerpt || undefined,
        tags: formTags.split(',').map(t => t.trim()).filter(Boolean),
        videoUrl: formVideoUrl || undefined,
        status: formStatus,
      };

      const url = editingId
        ? `/api/superadmin/kb/articles/${editingId}`
        : '/api/superadmin/kb/articles';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setView('list');
        resetArticleForm();
      }
    } catch (err) {
      console.error('Failed to save article:', err);
    } finally {
      setSaving(false);
    }
  };

  const deleteArticle = async (articleId: string) => {
    if (!confirm('Delete this article? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/superadmin/kb/articles/${articleId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setArticles(prev => prev.filter(a => a.article_id !== articleId));
      }
    } catch (err) {
      console.error('Failed to delete article:', err);
    }
  };

  // Category CRUD
  const saveCategory = async () => {
    if (!catFormName.trim()) return;
    setSaving(true);
    try {
      const body = { name: catFormName, description: catFormDesc, icon: catFormIcon, sortOrder: catFormOrder };
      const url = editingCatId
        ? `/api/superadmin/kb/categories/${editingCatId}`
        : '/api/superadmin/kb/categories';
      const method = editingCatId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        fetchCategories();
        resetCatForm();
      }
    } catch (err) {
      console.error('Failed to save category:', err);
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (categoryId: string) => {
    if (!confirm('Delete this category and all its folders/articles? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/superadmin/kb/categories/${categoryId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) fetchCategories();
    } catch (err) {
      console.error('Failed to delete category:', err);
    }
  };

  const resetCatForm = () => {
    setShowCatForm(false);
    setEditingCatId(null);
    setCatFormName('');
    setCatFormDesc('');
    setCatFormIcon('HelpCircle');
    setCatFormOrder(0);
  };

  const editCategory = (cat: KBCategory) => {
    setEditingCatId(cat.category_id);
    setCatFormName(cat.name);
    setCatFormDesc(cat.description || '');
    setCatFormIcon(cat.icon || 'HelpCircle');
    setCatFormOrder(cat.sort_order);
    setShowCatForm(true);
  };

  // Folder CRUD
  const saveFolder = async () => {
    if (!folderFormName.trim() || !folderFormCatId) return;
    setSaving(true);
    try {
      const body = { categoryId: folderFormCatId, name: folderFormName, description: folderFormDesc, sortOrder: folderFormOrder };
      const url = editingFolderId
        ? `/api/superadmin/kb/folders/${editingFolderId}`
        : '/api/superadmin/kb/folders';
      const method = editingFolderId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        fetchCategories();
        resetFolderForm();
      }
    } catch (err) {
      console.error('Failed to save folder:', err);
    } finally {
      setSaving(false);
    }
  };

  const deleteFolder = async (folderId: string) => {
    if (!confirm('Delete this folder and all its articles? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/superadmin/kb/folders/${folderId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) fetchCategories();
    } catch (err) {
      console.error('Failed to delete folder:', err);
    }
  };

  const resetFolderForm = () => {
    setShowFolderForm(false);
    setEditingFolderId(null);
    setFolderFormName('');
    setFolderFormDesc('');
    setFolderFormCatId('');
    setFolderFormOrder(0);
  };

  const editFolder = (folder: KBFolder, categoryId: string) => {
    setEditingFolderId(folder.folder_id);
    setFolderFormName(folder.name);
    setFolderFormDesc(folder.description || '');
    setFolderFormCatId(categoryId);
    setFolderFormOrder(folder.sort_order);
    setShowFolderForm(true);
  };

  const availableFolders = categories.find(c => c.category_id === formCategoryId)?.folders || [];

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {(view === 'create' || view === 'edit' || view === 'categories') && (
            <button onClick={() => { setView('list'); resetArticleForm(); }} className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-all">
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h2 className="text-xl font-bold text-white">
            {view === 'list' ? 'Knowledge Base Articles' : view === 'create' ? 'Create Article' : view === 'edit' ? 'Edit Article' : 'Categories & Folders'}
          </h2>
        </div>
        {view === 'list' && (
          <div className="flex gap-2">
            <button onClick={() => setView('categories')} className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl font-bold text-sm text-slate-300 hover:text-white hover:bg-slate-700 transition-all flex items-center gap-2">
              <FolderOpen className="w-4 h-4" /> Categories
            </button>
            <button onClick={openCreateArticle} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> New Article
            </button>
          </div>
        )}
      </div>

      {/* LIST VIEW */}
      {view === 'list' && (
        <>
          {/* Filters */}
          <div className="flex gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchArticles()}
                placeholder="Search articles..."
                className="w-full pl-10 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); }}
              className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
            >
              <option value="">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
            <button onClick={fetchArticles} className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white hover:bg-slate-700 transition-colors">
              Apply
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-indigo-400 animate-spin" /></div>
          ) : articles.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No articles found.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {articles.map((a) => (
                <div key={a.article_id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-4 group hover:border-slate-700 transition-all">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white truncate">{a.title}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${a.status === 'published' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
                        {a.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{a.category_name} / {a.folder_name} — Updated {formatDate(a.updated_at)}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-500 flex-shrink-0">
                    <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{a.view_count}</span>
                    <span className="flex items-center gap-1"><ThumbsUp className="w-3 h-3" />{a.helpful_yes}</span>
                    <span className="flex items-center gap-1"><ThumbsDown className="w-3 h-3" />{a.helpful_no}</span>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => openEditArticle(a)} className="p-2 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-800 transition-all">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button onClick={() => deleteArticle(a.article_id)} className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-all">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* CREATE / EDIT VIEW */}
      {(view === 'create' || view === 'edit') && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Title *</label>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500 transition-all"
              placeholder="Article title..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Category *</label>
              <select
                value={formCategoryId}
                onChange={(e) => { setFormCategoryId(e.target.value); setFormFolderId(''); }}
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">Select category...</option>
                {categories.map(c => (
                  <option key={c.category_id} value={c.category_id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Folder *</label>
              <select
                value={formFolderId}
                onChange={(e) => setFormFolderId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                disabled={!formCategoryId}
              >
                <option value="">Select folder...</option>
                {availableFolders.map(f => (
                  <option key={f.folder_id} value={f.folder_id}>{f.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Content (Markdown) *</label>
            <textarea
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              rows={16}
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-indigo-500 transition-all resize-y"
              placeholder="Write your article in Markdown..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Excerpt (optional)</label>
            <textarea
              value={formExcerpt}
              onChange={(e) => setFormExcerpt(e.target.value)}
              rows={2}
              className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 transition-all resize-y"
              placeholder="Short summary (auto-generated from content if empty)..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Tags (comma-separated)</label>
              <input
                type="text"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                placeholder="e.g. billing, payments, getting-started"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Video URL (optional)</label>
              <input
                type="text"
                value={formVideoUrl}
                onChange={(e) => setFormVideoUrl(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                placeholder="https://youtube.com/embed/..."
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-slate-300">Status:</label>
              <button
                onClick={() => setFormStatus(formStatus === 'draft' ? 'published' : 'draft')}
                className={`px-4 py-1.5 rounded-lg font-bold text-sm transition-all ${
                  formStatus === 'published'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}
              >
                {formStatus === 'published' ? 'Published' : 'Draft'}
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => { setView('list'); resetArticleForm(); }}
                className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-300 hover:text-white text-sm font-bold transition-all"
              >
                Cancel
              </button>
              <button
                onClick={saveArticle}
                disabled={saving || !formTitle.trim() || !formFolderId}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold text-sm rounded-xl transition-colors flex items-center gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {editingId ? 'Update' : 'Create'} Article
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORIES VIEW */}
      {view === 'categories' && (
        <div className="space-y-6">
          {/* Add Category button */}
          <div className="flex gap-2">
            <button
              onClick={() => { resetCatForm(); setShowCatForm(true); }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> New Category
            </button>
            <button
              onClick={() => { resetFolderForm(); setShowFolderForm(true); }}
              className="px-4 py-2 bg-slate-800 border border-slate-700 text-white font-bold text-sm rounded-xl hover:bg-slate-700 transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> New Folder
            </button>
          </div>

          {/* Category form */}
          {showCatForm && (
            <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">{editingCatId ? 'Edit' : 'New'} Category</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Name *</label>
                  <input
                    value={catFormName} onChange={(e) => setCatFormName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Icon (Lucide name)</label>
                  <input
                    value={catFormIcon} onChange={(e) => setCatFormIcon(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                    placeholder="e.g. Rocket, Calendar, Star"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Description</label>
                <input
                  value={catFormDesc} onChange={(e) => setCatFormDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Sort Order</label>
                  <input
                    type="number" value={catFormOrder} onChange={(e) => setCatFormOrder(parseInt(e.target.value) || 0)}
                    className="w-24 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex-1" />
                <button onClick={resetCatForm} className="px-3 py-2 text-slate-400 hover:text-white text-sm transition-colors">Cancel</button>
                <button
                  onClick={saveCategory}
                  disabled={saving || !catFormName.trim()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold text-sm rounded-lg transition-colors flex items-center gap-2"
                >
                  {saving && <Loader2 className="w-3 h-3 animate-spin" />}
                  {editingCatId ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          )}

          {/* Folder form */}
          {showFolderForm && (
            <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">{editingFolderId ? 'Edit' : 'New'} Folder</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Name *</label>
                  <input
                    value={folderFormName} onChange={(e) => setFolderFormName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Category *</label>
                  <select
                    value={folderFormCatId} onChange={(e) => setFolderFormCatId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select category...</option>
                    {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Description</label>
                <input
                  value={folderFormDesc} onChange={(e) => setFolderFormDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Sort Order</label>
                  <input
                    type="number" value={folderFormOrder} onChange={(e) => setFolderFormOrder(parseInt(e.target.value) || 0)}
                    className="w-24 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex-1" />
                <button onClick={resetFolderForm} className="px-3 py-2 text-slate-400 hover:text-white text-sm transition-colors">Cancel</button>
                <button
                  onClick={saveFolder}
                  disabled={saving || !folderFormName.trim() || !folderFormCatId}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold text-sm rounded-lg transition-colors flex items-center gap-2"
                >
                  {saving && <Loader2 className="w-3 h-3 animate-spin" />}
                  {editingFolderId ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          )}

          {/* Category list with nested folders */}
          {categories.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <FolderOpen className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No categories yet. Create one to get started.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {categories.map((cat) => (
                <div key={cat.category_id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <div className="flex items-center gap-3 p-4 border-b border-slate-800">
                    <FolderOpen className="w-5 h-5 text-indigo-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white">{cat.name}</h3>
                      <p className="text-xs text-slate-500">{cat.description} — {cat.article_count} articles, {cat.folder_count} folders — Order: {cat.sort_order}</p>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => editCategory(cat)} className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-800 transition-all">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deleteCategory(cat.category_id)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-all">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {cat.folders.length > 0 && (
                    <div className="divide-y divide-slate-800/50">
                      {cat.folders.map((folder) => (
                        <div key={folder.folder_id} className="flex items-center gap-3 px-4 py-3 pl-10">
                          <FileText className="w-4 h-4 text-amber-400/70 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-medium text-slate-300">{folder.name}</span>
                            <span className="text-xs text-slate-500 ml-2">({folder.article_count} articles)</span>
                          </div>
                          <div className="flex gap-1">
                            <button onClick={() => editFolder(folder, cat.category_id)} className="p-1 rounded text-slate-500 hover:text-indigo-400 transition-all">
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button onClick={() => deleteFolder(folder.folder_id)} className="p-1 rounded text-slate-500 hover:text-red-400 transition-all">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
