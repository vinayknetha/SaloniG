import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Search, BookOpen, ChevronRight, ArrowLeft, ThumbsUp, ThumbsDown, Eye, Loader2, Tag, Play, Rocket, Calendar, CreditCard, Users, Star, HelpCircle, FolderOpen, FileText } from 'lucide-react';

interface Category {
  category_id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  folder_count: number;
  article_count: number;
}

interface Folder {
  folder_id: string;
  name: string;
  slug: string;
  description: string;
  article_count: number;
  sort_order: number;
}

interface CategoryWithFolders extends Category {
  folders: Folder[];
}

interface ArticleSummary {
  article_id: string;
  title: string;
  slug: string;
  excerpt: string;
  view_count: number;
  published_at: string;
  tags: string[];
  folder_name?: string;
  folder_slug?: string;
  category_name?: string;
  category_slug?: string;
}

interface FullArticle {
  article_id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  author_name: string;
  view_count: number;
  helpful_yes: number;
  helpful_no: number;
  tags: string[];
  video_url: string | null;
  published_at: string;
  folder_id: string;
  folder_name: string;
  folder_slug: string;
  category_name: string;
  category_slug: string;
}

interface SearchResult extends ArticleSummary {
  snippet: string;
  rank: number;
}

type ViewMode = 'home' | 'category' | 'folder' | 'article' | 'search';

const iconMap: Record<string, React.ReactNode> = {
  Rocket: <Rocket className="w-6 h-6" />,
  Calendar: <Calendar className="w-6 h-6" />,
  CreditCard: <CreditCard className="w-6 h-6" />,
  Users: <Users className="w-6 h-6" />,
  Star: <Star className="w-6 h-6" />,
  HelpCircle: <HelpCircle className="w-6 h-6" />,
};

export const HelpCenter: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('home');
  const [categories, setCategories] = useState<Category[]>([]);
  const [currentCategory, setCurrentCategory] = useState<CategoryWithFolders | null>(null);
  const [currentFolder, setCurrentFolder] = useState<(Folder & { category_id: string; category_name: string; category_slug: string; articles: ArticleSummary[] }) | null>(null);
  const [currentArticle, setCurrentArticle] = useState<FullArticle | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [popularArticles, setPopularArticles] = useState<ArticleSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedbackGiven, setFeedbackGiven] = useState<string | null>(null);

  useEffect(() => {
    fetchCategories();
    fetchPopular();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/kb/categories');
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch (err) {
      console.error('Failed to fetch KB categories:', err);
    }
  };

  const fetchPopular = async () => {
    try {
      const res = await fetch('/api/kb/popular');
      const data = await res.json();
      if (data.success) setPopularArticles(data.data);
    } catch (err) {
      console.error('Failed to fetch popular articles:', err);
    }
  };

  const openCategory = async (slug: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/kb/categories/${slug}`);
      const data = await res.json();
      if (data.success) {
        setCurrentCategory(data.data);
        setViewMode('category');
      }
    } catch (err) {
      console.error('Failed to fetch category:', err);
    } finally {
      setLoading(false);
    }
  };

  const openFolder = async (slug: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/kb/folders/${slug}`);
      const data = await res.json();
      if (data.success) {
        setCurrentFolder(data.data);
        setViewMode('folder');
      }
    } catch (err) {
      console.error('Failed to fetch folder:', err);
    } finally {
      setLoading(false);
    }
  };

  const openArticle = async (slug: string) => {
    setLoading(true);
    setFeedbackGiven(null);
    try {
      const res = await fetch(`/api/kb/articles/${slug}`);
      const data = await res.json();
      if (data.success) {
        setCurrentArticle(data.data);
        setViewMode('article');
      }
    } catch (err) {
      console.error('Failed to fetch article:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/kb/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (data.success) {
        setSearchResults(data.data);
        setViewMode('search');
      }
    } catch (err) {
      console.error('Failed to search KB:', err);
    } finally {
      setLoading(false);
    }
  };

  const submitFeedback = async (vote: 'yes' | 'no') => {
    if (!currentArticle || feedbackGiven) return;
    try {
      const res = await fetch(`/api/kb/articles/${currentArticle.article_id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedbackGiven(vote);
        setCurrentArticle(prev => prev ? { ...prev, ...data.data } : prev);
      }
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    }
  };

  const goHome = () => {
    setViewMode('home');
    setCurrentCategory(null);
    setCurrentFolder(null);
    setCurrentArticle(null);
    setSearchResults([]);
    setSearchQuery('');
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="bg-gradient-to-br from-indigo-600/20 to-purple-600/20 border border-indigo-500/20 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-4">
          {viewMode !== 'home' && (
            <button onClick={goHome} className="p-2 rounded-xl bg-slate-800/50 text-slate-300 hover:text-white hover:bg-slate-700 transition-all">
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="bg-indigo-500/20 p-3 rounded-xl">
            <BookOpen className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">Help Center</h1>
            <p className="text-sm text-slate-400">Find answers, guides, and support resources</p>
          </div>
        </div>

        {/* Search bar */}
        <form onSubmit={handleSearch} className="relative max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help articles..."
            className="w-full pl-12 pr-4 py-3 bg-slate-900/80 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
          />
          {searchQuery.trim().length >= 2 && (
            <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-lg transition-colors">
              Search
            </button>
          )}
        </form>
      </div>

      {/* Breadcrumb */}
      {viewMode !== 'home' && viewMode !== 'search' && (
        <div className="flex items-center gap-2 text-sm text-slate-400 flex-wrap">
          <button onClick={goHome} className="hover:text-indigo-400 transition-colors">Help</button>
          {(viewMode === 'category' || viewMode === 'folder' || viewMode === 'article') && currentCategory && (
            <>
              <ChevronRight className="w-3 h-3" />
              <button onClick={() => openCategory(currentCategory.slug)} className="hover:text-indigo-400 transition-colors">{currentCategory.name}</button>
            </>
          )}
          {viewMode === 'article' && currentArticle && !currentCategory && (
            <>
              <ChevronRight className="w-3 h-3" />
              <button onClick={() => openCategory(currentArticle.category_slug)} className="hover:text-indigo-400 transition-colors">{currentArticle.category_name}</button>
            </>
          )}
          {(viewMode === 'folder' || viewMode === 'article') && currentFolder && (
            <>
              <ChevronRight className="w-3 h-3" />
              <button onClick={() => openFolder(currentFolder.slug)} className="hover:text-indigo-400 transition-colors">{currentFolder.name}</button>
            </>
          )}
          {viewMode === 'article' && currentArticle && !currentFolder && (
            <>
              <ChevronRight className="w-3 h-3" />
              <button onClick={() => openFolder(currentArticle.folder_slug)} className="hover:text-indigo-400 transition-colors">{currentArticle.folder_name}</button>
            </>
          )}
          {viewMode === 'article' && currentArticle && (
            <>
              <ChevronRight className="w-3 h-3" />
              <span className="text-white font-medium truncate max-w-[200px]">{currentArticle.title}</span>
            </>
          )}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
        </div>
      )}

      {/* HOME VIEW */}
      {!loading && viewMode === 'home' && (
        <>
          {/* Categories grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                onClick={() => openCategory(cat.slug)}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-left hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className="bg-indigo-500/10 p-2.5 rounded-xl text-indigo-400 group-hover:bg-indigo-500/20 transition-colors">
                    {iconMap[cat.icon] || <HelpCircle className="w-6 h-6" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-white group-hover:text-indigo-300 transition-colors">{cat.name}</h3>
                    <p className="text-sm text-slate-400 mt-1 line-clamp-2">{cat.description}</p>
                    <p className="text-xs text-slate-500 mt-2">{cat.article_count} article{Number(cat.article_count) !== 1 ? 's' : ''}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition-colors mt-1" />
                </div>
              </button>
            ))}
          </div>

          {/* Popular articles */}
          {popularArticles.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-white mb-3">Popular Articles</h2>
              <div className="space-y-2">
                {popularArticles.map((article) => (
                  <button
                    key={article.article_id}
                    onClick={() => openArticle(article.slug)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-left hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-slate-500 group-hover:text-indigo-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-white group-hover:text-indigo-300 truncate">{article.title}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">{article.category_name} / {article.folder_name}</p>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-slate-500 flex-shrink-0">
                        <Eye className="w-3 h-3" />
                        {article.view_count}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* CATEGORY VIEW */}
      {!loading && viewMode === 'category' && currentCategory && (
        <div>
          <h2 className="text-xl font-bold text-white mb-1">{currentCategory.name}</h2>
          <p className="text-sm text-slate-400 mb-4">{currentCategory.description}</p>

          {currentCategory.folders.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <FolderOpen className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No folders in this category yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {currentCategory.folders.map((folder) => (
                <button
                  key={folder.folder_id}
                  onClick={() => openFolder(folder.slug)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-left hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <FolderOpen className="w-5 h-5 text-amber-400/70 group-hover:text-amber-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white group-hover:text-indigo-300">{folder.name}</h3>
                      {folder.description && <p className="text-sm text-slate-400 mt-0.5">{folder.description}</p>}
                    </div>
                    <span className="text-xs text-slate-500">{folder.article_count} article{Number(folder.article_count) !== 1 ? 's' : ''}</span>
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FOLDER VIEW */}
      {!loading && viewMode === 'folder' && currentFolder && (
        <div>
          <h2 className="text-xl font-bold text-white mb-1">{currentFolder.name}</h2>
          {currentFolder.description && <p className="text-sm text-slate-400 mb-4">{currentFolder.description}</p>}

          {currentFolder.articles.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No articles in this folder yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {currentFolder.articles.map((article) => (
                <button
                  key={article.article_id}
                  onClick={() => openArticle(article.slug)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-left hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <FileText className="w-5 h-5 text-indigo-400/70 group-hover:text-indigo-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white group-hover:text-indigo-300">{article.title}</h3>
                      {article.excerpt && <p className="text-sm text-slate-400 mt-1 line-clamp-2">{article.excerpt}</p>}
                      <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                        <span>{formatDate(article.published_at)}</span>
                        <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{article.view_count}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 mt-1" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ARTICLE VIEW */}
      {!loading && viewMode === 'article' && currentArticle && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-8">
          <h1 className="text-xl sm:text-2xl font-black text-white mb-2">{currentArticle.title}</h1>
          <div className="flex items-center gap-4 text-xs text-slate-500 mb-6">
            <span>By {currentArticle.author_name}</span>
            <span>{formatDate(currentArticle.published_at)}</span>
            <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{currentArticle.view_count} views</span>
          </div>

          {/* Video embed */}
          {currentArticle.video_url && (
            <div className="mb-6 rounded-xl overflow-hidden bg-black aspect-video">
              <iframe
                src={currentArticle.video_url}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title="Video"
              />
            </div>
          )}

          {/* Markdown content */}
          <div className="prose prose-invert prose-sm max-w-none
            prose-headings:text-white prose-headings:font-bold
            prose-p:text-slate-300 prose-p:leading-relaxed
            prose-a:text-indigo-400 prose-a:no-underline hover:prose-a:underline
            prose-strong:text-white
            prose-code:text-indigo-300 prose-code:bg-slate-800 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
            prose-pre:bg-slate-800 prose-pre:border prose-pre:border-slate-700 prose-pre:rounded-xl
            prose-table:border-collapse
            prose-th:bg-slate-800 prose-th:border prose-th:border-slate-700 prose-th:px-3 prose-th:py-2 prose-th:text-white
            prose-td:border prose-td:border-slate-700 prose-td:px-3 prose-td:py-2 prose-td:text-slate-300
            prose-li:text-slate-300
            prose-hr:border-slate-700
            prose-blockquote:border-indigo-500 prose-blockquote:text-slate-400
          ">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{currentArticle.content}</ReactMarkdown>
          </div>

          {/* Tags */}
          {currentArticle.tags && currentArticle.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-slate-800">
              <Tag className="w-3.5 h-3.5 text-slate-500 mt-0.5" />
              {currentArticle.tags.map((tag) => (
                <span key={tag} className="px-2 py-0.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-400">{tag}</span>
              ))}
            </div>
          )}

          {/* Feedback widget */}
          <div className="mt-8 pt-6 border-t border-slate-800">
            <p className="text-sm font-medium text-slate-300 mb-3">Was this article helpful?</p>
            {feedbackGiven ? (
              <p className="text-sm text-emerald-400">Thanks for your feedback!</p>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={() => submitFeedback('yes')}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-300 hover:border-emerald-500 hover:text-emerald-400 transition-all"
                >
                  <ThumbsUp className="w-4 h-4" /> Yes
                </button>
                <button
                  onClick={() => submitFeedback('no')}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-300 hover:border-red-500 hover:text-red-400 transition-all"
                >
                  <ThumbsDown className="w-4 h-4" /> No
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEARCH VIEW */}
      {!loading && viewMode === 'search' && (
        <div>
          <h2 className="text-lg font-bold text-white mb-1">Search Results</h2>
          <p className="text-sm text-slate-400 mb-4">{searchResults.length} result{searchResults.length !== 1 ? 's' : ''} for "{searchQuery}"</p>

          {searchResults.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Search className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No articles found matching your search.</p>
              <p className="text-sm mt-1">Try different keywords or browse categories above.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {searchResults.map((result) => (
                <button
                  key={result.article_id}
                  onClick={() => openArticle(result.slug)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-left hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all group"
                >
                  <h3 className="font-bold text-white group-hover:text-indigo-300">{result.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{result.category_name} / {result.folder_name}</p>
                  {result.snippet && (
                    <p
                      className="text-sm text-slate-400 mt-2 line-clamp-3 [&_mark]:bg-indigo-500/30 [&_mark]:text-indigo-300 [&_mark]:px-0.5 [&_mark]:rounded"
                      dangerouslySetInnerHTML={{ __html: result.snippet }}
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
