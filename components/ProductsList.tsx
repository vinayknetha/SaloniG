import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Package, Search, X, Loader2, IndianRupee, AlertTriangle, BarChart3, ChevronDown, ChevronRight, SortAsc, SortDesc, LayoutGrid, List, Tag, Filter, RotateCcw } from 'lucide-react';
import { useToast } from '../src/contexts';

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  sku: string;
  unit: string;
  mrp: number;
  sellingPrice: number;
  isActive: boolean;
  currentStock?: number;
  reorderLevel?: number;
  vendorName?: string;
}

interface ProductsListProps {
  storeId?: string;
  storeName?: string;
  businessId?: string;
}

type SortField = 'name' | 'price' | 'stock';
type SortDir = 'asc' | 'desc';
type CatalogViewMode = 'grouped' | 'flat';

/* ─── ProductRow ─── */
const ProductRow: React.FC<{ product: Product; onReturn?: (product: Product) => void }> = ({ product, onReturn }) => {
  const stock = parseFloat(String(product.currentStock)) || 0;
  const reorder = parseFloat(String(product.reorderLevel)) || 5;
  const lowStock = stock <= reorder;

  return (
    <div className="px-5 py-3.5 hover:bg-slate-800/30 transition-colors">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h4 className="text-sm font-bold text-white truncate">{product.name}</h4>
            {product.brand && (
              <span className="text-[10px] text-violet-400 bg-violet-500/10 px-1.5 py-0.5 rounded">{product.brand}</span>
            )}
            {product.sku && (
              <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">{product.sku}</span>
            )}
          </div>
          {product.description && <p className="text-slate-500 text-xs line-clamp-1">{product.description}</p>}
          <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
            <span className={`flex items-center gap-1 ${lowStock ? 'text-amber-400' : 'text-slate-500'}`}>
              <BarChart3 className="w-3 h-3" />
              Stock: {stock} {product.unit || 'piece'}
            </span>
            {lowStock && <AlertTriangle className="w-3 h-3 text-amber-400" />}
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {onReturn && stock > 0 && (
            <button onClick={() => onReturn(product)} className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors" title="Return to vendor">
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <div className="text-right">
            <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
              <IndianRupee className="w-3.5 h-3.5" />
              {product.sellingPrice.toLocaleString('en-IN')}
            </div>
            {product.mrp > product.sellingPrice && (
              <div className="text-[10px] text-slate-500 line-through">MRP: ₹{product.mrp.toLocaleString('en-IN')}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProductsList: React.FC<ProductsListProps> = ({ storeId, storeName, businessId }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [viewMode, setViewMode] = useState<CatalogViewMode>('grouped');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [returningProduct, setReturningProduct] = useState<Product | null>(null);
  const [returnQty, setReturnQty] = useState<string>('');
  const [returnReason, setReturnReason] = useState('Expired - vendor return');
  const [returning, setReturning] = useState(false);
  const toast = useToast();

  const fetchProducts = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      let url = `/api/products?businessId=${businessId}&active=true`;
      if (storeId) url += `&storeId=${storeId}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        const mappedProducts = (data.products || []).map((p: any) => ({
          ...p,
          id: p.productId || p.id
        }));
        // For store-scoped view, only show active products
        const activeProducts = mappedProducts.filter((p: Product) => p.isActive);

        // If we have inventory data and a storeId, merge stock info
        if (data.inventory && storeId) {
          activeProducts.forEach((p: Product) => {
            const storeInv = (data.inventory[p.id] || []).find((inv: any) => inv.storeId === storeId);
            if (storeInv) {
              p.currentStock = storeInv.currentStock;
              p.reorderLevel = storeInv.reorderLevel;
            }
          });
        } else if (data.inventory) {
          // Sum total stock across stores
          activeProducts.forEach((p: Product) => {
            const items = data.inventory[p.id] || [];
            p.currentStock = items.reduce((sum: number, item: any) => sum + (parseFloat(String(item.currentStock)) || 0), 0);
            p.reorderLevel = items.length > 0 ? Math.min(...items.map((item: any) => parseFloat(String(item.reorderLevel)) || 5)) : 5;
          });
        }

        setProducts(activeProducts);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  }, [businessId, storeId]);

  useEffect(() => {
    if (!businessId) {
      setProducts([]);
      setLoading(false);
      return;
    }
    fetchProducts();
  }, [businessId, fetchProducts]);

  const handleReturn = async () => {
    if (!returningProduct || !storeId || !businessId) return;
    const qty = parseFloat(returnQty);
    const stock = parseFloat(String(returningProduct.currentStock)) || 0;
    if (!qty || qty <= 0 || qty > stock) {
      toast.error('Invalid quantity', `Enter a value between 1 and ${stock}`);
      return;
    }
    setReturning(true);
    try {
      const res = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: returningProduct.id,
          storeId,
          businessId,
          adjustment: -qty,
          reason: returnReason || 'Vendor return',
          movementType: 'return',
        }),
      });
      if (res.ok) {
        const result = await res.json();
        toast.success('Items returned', `${returningProduct.name}: ${qty} ${returningProduct.unit || 'piece'}(s) returned. Stock: ${result.newStock}`);
        setReturningProduct(null);
        setReturnQty('');
        setReturnReason('Expired - vendor return');
        fetchProducts();
      } else {
        toast.error('Failed to process return');
      }
    } catch {
      toast.error('Failed to process return');
    } finally {
      setReturning(false);
    }
  };

  // Derive categories from products
  const categories = useMemo(() => {
    return [...new Set(products.map(p => p.category).filter(Boolean))].sort();
  }, [products]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    products.forEach(p => {
      counts.all = (counts.all || 0) + 1;
      const cat = p.category || 'Uncategorized';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [products]);

  // Expand all categories by default
  useEffect(() => {
    if (categories.length > 0 && expandedCategories.size === 0) {
      setExpandedCategories(new Set(categories));
    }
  }, [categories]);

  // Filtered categories for sidebar
  const filteredCategories = useMemo(() => {
    const withProducts = categories.filter(c => (categoryCounts[c] || 0) > 0);
    if (!categorySearch) return withProducts;
    return withProducts.filter(c => c.toLowerCase().includes(categorySearch.toLowerCase()));
  }, [categories, categorySearch, categoryCounts]);

  // Filter
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery ||
        product.name.toLowerCase().includes(q) ||
        product.brand?.toLowerCase().includes(q) ||
        product.sku?.toLowerCase().includes(q) ||
        product.description?.toLowerCase().includes(q) ||
        product.sellingPrice?.toString().includes(searchQuery.trim());
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // Sort
  const sortedProducts = useMemo(() => {
    const sorted = [...filteredProducts];
    sorted.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'price') cmp = a.sellingPrice - b.sellingPrice;
      else if (sortField === 'stock') cmp = (parseFloat(String(a.currentStock)) || 0) - (parseFloat(String(b.currentStock)) || 0);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredProducts, sortField, sortDir]);

  // Group by category
  const groupedProducts = useMemo(() => {
    return sortedProducts.reduce<Record<string, Product[]>>((acc, product) => {
      const category = product.category || 'Uncategorized';
      if (!acc[category]) acc[category] = [];
      acc[category].push(product);
      return acc;
    }, {});
  }, [sortedProducts]);

  // Toggle category expansion
  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-500">
      {/* ─── Layout: Sidebar + Content ─── */}
      <div className="flex gap-4">
        {/* ─── Category Sidebar (desktop) ─── */}
        <div className="hidden lg:block w-64 flex-shrink-0">
          <div className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden sticky top-4">
            <div className="p-3 border-b border-slate-800">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search categories..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
            <div className="max-h-[calc(100vh-14rem)] overflow-y-auto">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold transition-colors ${
                  selectedCategory === 'all' ? 'bg-violet-600/20 text-violet-300 border-l-2 border-violet-500' : 'text-slate-400 hover:bg-slate-800/60 hover:text-white border-l-2 border-transparent'
                }`}
              >
                <span>All Categories</span>
                <span className="bg-slate-800 text-slate-400 text-xs px-2 py-0.5 rounded-full">{categoryCounts.all || 0}</span>
              </button>
              {filteredCategories.map(cat => {
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(isSelected ? 'all' : cat)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors ${
                      isSelected ? 'bg-violet-600/20 text-violet-300 border-l-2 border-violet-500' : 'text-slate-400 hover:bg-slate-800/60 hover:text-white border-l-2 border-transparent'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="bg-slate-800 text-slate-400 text-xs px-2 py-0.5 rounded-full flex-shrink-0">{categoryCounts[cat] || 0}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ─── Right Content Panel ─── */}
        <div className="flex-1 min-w-0">
          {/* Mobile Category Selector */}
          <div className="lg:hidden mb-4">
            <button
              onClick={() => setMobileCatOpen(!mobileCatOpen)}
              className="w-full flex items-center justify-between bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-3 text-white font-semibold"
            >
              <span className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-violet-400" />
                {selectedCategory === 'all' ? 'All Categories' : selectedCategory}
              </span>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${mobileCatOpen ? 'rotate-180' : ''}`} />
            </button>
            {mobileCatOpen && (
              <div className="mt-2 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden max-h-64 overflow-y-auto animate-in slide-in-from-top-2 duration-200">
                <div className="p-2">
                  <div className="relative mb-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search categories..."
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
                <button onClick={() => { setSelectedCategory('all'); setMobileCatOpen(false); }} className={`w-full text-left px-4 py-2.5 text-sm ${selectedCategory === 'all' ? 'bg-violet-600/20 text-violet-300 font-semibold' : 'text-slate-400 hover:bg-slate-800'}`}>
                  All Categories <span className="text-xs ml-1 text-slate-500">({categoryCounts.all || 0})</span>
                </button>
                {filteredCategories.map(cat => (
                  <button key={cat} onClick={() => { setSelectedCategory(cat); setMobileCatOpen(false); }} className={`w-full text-left px-4 py-2.5 text-sm ${selectedCategory === cat ? 'bg-violet-600/20 text-violet-300 font-semibold' : 'text-slate-400 hover:bg-slate-800'}`}>
                    {cat} <span className="text-xs ml-1 text-slate-500">({categoryCounts[cat] || 0})</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ─── Filter Bar ─── */}
          <div className="bg-slate-900/50 border border-slate-700 rounded-2xl p-4 mb-4">
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search products by name, brand, SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filters toggle */}
              <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${showFilters ? 'bg-violet-600/20 text-violet-300' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                <Filter className="w-3.5 h-3.5" /> Filters
              </button>
            </div>

            {/* ─── Expanded Filters Panel ─── */}
            {showFilters && (
              <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-200">
                {/* Sort */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Sort By</label>
                  <div className="flex gap-2">
                    <select
                      value={sortField}
                      onChange={(e) => setSortField(e.target.value as SortField)}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-violet-500 outline-none"
                    >
                      <option value="name">Name</option>
                      <option value="price">Price</option>
                      <option value="stock">Stock</option>
                    </select>
                    <button
                      onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')}
                      className="bg-slate-800 border border-slate-700 rounded-lg px-3 text-slate-400 hover:text-white"
                      title={sortDir === 'asc' ? 'Ascending' : 'Descending'}
                    >
                      {sortDir === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* View mode */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">View</label>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setViewMode('grouped')}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors ${viewMode === 'grouped' ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" /> Grouped
                    </button>
                    <button
                      onClick={() => setViewMode('flat')}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors ${viewMode === 'flat' ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                    >
                      <List className="w-3.5 h-3.5" /> List
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ─── Active filter chips ─── */}
            {(searchQuery || selectedCategory !== 'all') && (
              <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Active filters:</span>
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 bg-violet-600/20 text-violet-300 text-xs px-2.5 py-1 rounded-full">
                    &quot;{searchQuery}&quot;
                    <button onClick={() => setSearchQuery('')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedCategory !== 'all' && (
                  <span className="inline-flex items-center gap-1 bg-violet-600/20 text-violet-300 text-xs px-2.5 py-1 rounded-full">
                    {selectedCategory}
                    <button onClick={() => setSelectedCategory('all')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                <button
                  onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
                  className="text-xs text-slate-500 hover:text-white underline ml-1"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Result count */}
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-xs text-slate-500">{sortedProducts.length} product{sortedProducts.length !== 1 ? 's' : ''} found</p>
          </div>

          {/* ─── Products List ─── */}
          {sortedProducts.length === 0 ? (
            <div className="bg-slate-900/50 border border-slate-700 rounded-3xl p-12 text-center">
              <Package className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">No Products Found</h3>
              <p className="text-slate-400">
                {searchQuery ? 'Try a different search term or clear filters' : 'No products available'}
              </p>
            </div>
          ) : viewMode === 'flat' ? (
            /* ── Flat list view ── */
            <div className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden divide-y divide-slate-800">
              {sortedProducts.map(product => (
                <ProductRow key={product.id} product={product} onReturn={p => { setReturningProduct(p); setReturnQty(''); setReturnReason('Expired - vendor return'); }} />
              ))}
            </div>
          ) : (
            /* ── Grouped view ── */
            <div className="space-y-4">
              {(Object.entries(groupedProducts) as [string, Product[]][]).map(([category, categoryProducts]) => {
                const isExpanded = expandedCategories.has(category);

                return (
                  <div key={category} className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden">
                    {/* Category Header */}
                    <button
                      onClick={() => toggleCategory(category)}
                      className="w-full flex items-center justify-between px-5 py-3.5 bg-slate-800/50 hover:bg-slate-800/80 transition-colors border-b border-slate-700"
                    >
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-violet-400" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                        <h3 className="text-base font-bold text-white">{category}</h3>
                      </div>
                      <span className="text-xs text-slate-500 bg-slate-800 px-2.5 py-1 rounded-full">{categoryProducts.length} product{categoryProducts.length !== 1 ? 's' : ''}</span>
                    </button>

                    {/* Products in category */}
                    {isExpanded && (
                      <div className="divide-y divide-slate-800/60">
                        {categoryProducts.map(product => (
                          <ProductRow key={product.id} product={product} onReturn={p => { setReturningProduct(p); setReturnQty(''); setReturnReason('Expired - vendor return'); }} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Return to Vendor Modal */}
      {returningProduct && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-red-500/10">
                <RotateCcw className="w-6 h-6 text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Return to Vendor</h3>
                <p className="text-sm text-slate-400">{returningProduct.name}</p>
              </div>
            </div>

            <div className="bg-slate-800/50 rounded-xl p-3 space-y-1 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Current Stock</span>
                <span className="text-white font-bold">{parseFloat(String(returningProduct.currentStock)) || 0} {returningProduct.unit || 'piece'}</span>
              </div>
              {returningProduct.vendorName && (
                <div className="flex justify-between text-slate-400">
                  <span>Vendor</span>
                  <span className="text-orange-400 font-bold">{returningProduct.vendorName}</span>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Return Quantity</label>
              <input type="number" autoFocus value={returnQty} onChange={e => setReturnQty(e.target.value)}
                min="1" max={parseFloat(String(returningProduct.currentStock)) || 0}
                placeholder="Enter quantity"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none" />
            </div>

            <div>
              <label className="text-xs text-slate-400 block mb-1">Reason</label>
              <input type="text" value={returnReason} onChange={e => setReturnReason(e.target.value)}
                placeholder="e.g. Expired, Damaged"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none" />
            </div>

            <div className="flex gap-3">
              <button onClick={() => setReturningProduct(null)}
                className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700">
                Cancel
              </button>
              <button onClick={handleReturn} disabled={returning || !returnQty}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-500 disabled:opacity-50 flex items-center justify-center gap-2">
                {returning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                {returning ? 'Returning...' : 'Return Items'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
