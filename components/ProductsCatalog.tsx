import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Package, Search, Plus, Edit2, X, Save, Loader2, IndianRupee, AlertTriangle, Trash2, BarChart3, ChevronDown, ChevronRight, Store, Minus, PlusCircle, SortAsc, SortDesc, LayoutGrid, List, Tag, Filter } from 'lucide-react';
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
  costPrice: number;
  hsnCode: string;
  gstRate: number;
  barcode: string;
  imageUrl: string;
  isActive: boolean;
  displayOrder: number;
}

interface InventoryItem {
  productId: string;
  storeId: string;
  storeName: string;
  currentStock: number;
  reorderLevel: number;
  maxStockLevel: number;
  lastRestockedAt: string | null;
  lastSoldAt: string | null;
}

interface ProductsCatalogProps {
  businessId?: string;
}

type SortField = 'name' | 'price' | 'stock';
type SortDir = 'asc' | 'desc';
type CatalogViewMode = 'grouped' | 'flat';

export const ProductsCatalog: React.FC<ProductsCatalogProps> = ({ businessId }) => {
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<Record<string, InventoryItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [viewMode, setViewMode] = useState<CatalogViewMode>('grouped');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);

  // CRUD state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [deletingProductName, setDeletingProductName] = useState<string>('');
  const [deleting, setDeleting] = useState(false);

  // Stock adjustment state
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustingStock, setAdjustingStock] = useState<{
    productId: string;
    productName: string;
    storeId: string;
    storeName: string;
    currentStock: number;
    unit: string;
  } | null>(null);
  const [adjustmentValue, setAdjustmentValue] = useState<number>(0);
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [adjustingSaving, setAdjustingSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '',
    brand: '',
    sku: '',
    unit: 'piece',
    mrp: 0,
    sellingPrice: 0,
    costPrice: 0,
    hsnCode: '',
    gstRate: 18,
    barcode: '',
    isActive: true
  });

  const fetchProducts = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/products?businessId=${businessId}`);
      if (response.ok) {
        const data = await response.json();
        const mappedProducts = (data.products || []).map((p: any) => ({
          ...p,
          id: p.productId || p.id
        }));
        setProducts(mappedProducts);
        if (data.inventory) {
          setInventory(data.inventory);
        }
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    if (!businessId) {
      setProducts([]);
      setLoading(false);
      return;
    }
    fetchProducts();
  }, [businessId, fetchProducts]);

  // Derive categories from products
  const categories = useMemo(() => {
    const cats = [...new Set(products.map(p => p.category).filter(Boolean))].sort();
    return cats;
  }, [products]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    products.forEach(p => {
      if (!showInactive && !p.isActive) return;
      counts.all = (counts.all || 0) + 1;
      const cat = p.category || 'Uncategorized';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [products, showInactive]);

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

  // Brands derived from products
  const brands = useMemo(() => {
    return [...new Set(products.map(p => p.brand).filter(Boolean))].sort();
  }, [products]);

  // Helper functions
  const getTotalStock = (productId: string) => {
    const items = inventory[productId] || [];
    return items.reduce((sum, item) => sum + (parseFloat(String(item.currentStock)) || 0), 0);
  };

  const isLowStock = (productId: string) => {
    const items = inventory[productId] || [];
    return items.some(item => (parseFloat(String(item.currentStock)) || 0) <= (parseFloat(String(item.reorderLevel)) || 5));
  };

  const getStoreInventory = (productId: string) => {
    return inventory[productId] || [];
  };

  // Filter
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      if (!showInactive && !product.isActive) return false;
      const q = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery ||
        product.name.toLowerCase().includes(q) ||
        product.brand?.toLowerCase().includes(q) ||
        product.sku?.toLowerCase().includes(q) ||
        product.barcode?.toLowerCase().includes(q) ||
        product.description?.toLowerCase().includes(q) ||
        product.sellingPrice?.toString().includes(searchQuery.trim());
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      const matchesBrand = selectedBrand === 'all' || product.brand === selectedBrand;
      const matchesLowStock = !showLowStock || isLowStock(product.id);
      return matchesSearch && matchesCategory && matchesBrand && matchesLowStock;
    });
  }, [products, searchQuery, selectedCategory, selectedBrand, showLowStock, showInactive, inventory]);

  // Sort
  const sortedProducts = useMemo(() => {
    const sorted = [...filteredProducts];
    sorted.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'price') cmp = a.sellingPrice - b.sellingPrice;
      else if (sortField === 'stock') cmp = getTotalStock(a.id) - getTotalStock(b.id);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredProducts, sortField, sortDir, inventory]);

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

  // Toggle product expansion (for per-store stock)
  const toggleProduct = (productId: string) => {
    setExpandedProducts(prev => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  // CRUD handlers
  const handleOpenModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        description: product.description || '',
        category: product.category || '',
        brand: product.brand || '',
        sku: product.sku || '',
        unit: product.unit || 'piece',
        mrp: product.mrp,
        sellingPrice: product.sellingPrice,
        costPrice: product.costPrice || 0,
        hsnCode: product.hsnCode || '',
        gstRate: product.gstRate || 18,
        barcode: product.barcode || '',
        isActive: product.isActive
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        description: '',
        category: '',
        brand: '',
        sku: '',
        unit: 'piece',
        mrp: 0,
        sellingPrice: 0,
        costPrice: 0,
        hsnCode: '',
        gstRate: 18,
        barcode: '',
        isActive: true
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.mrp || !formData.sellingPrice) {
      toast.error('Please fill in required fields');
      return;
    }

    setSaving(true);
    try {
      const url = editingProduct
        ? `/api/products/${editingProduct.id}`
        : '/api/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, businessId })
      });

      if (response.ok) {
        toast.success(
          editingProduct ? 'Product updated successfully' : 'Product added successfully'
        );
        setIsModalOpen(false);
        fetchProducts();
      } else {
        const error = await response.json();
        toast.error(error.message || 'Failed to save product');
      }
    } catch (error) {
      toast.error('Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const openDeleteConfirm = (productId: string, productName: string) => {
    setDeletingProductId(productId);
    setDeletingProductName(productName);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!deletingProductId) return;

    setDeleting(true);
    try {
      const response = await fetch(`/api/products/${deletingProductId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        toast.success('Product deleted successfully');
        setDeleteConfirmOpen(false);
        setDeletingProductId(null);
        fetchProducts();
      } else {
        toast.error('Failed to delete product');
      }
    } catch (error) {
      toast.error('Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  const openAdjustModal = (productId: string, productName: string, storeId: string, storeName: string, currentStock: number, unit: string) => {
    setAdjustingStock({ productId, productName, storeId, storeName, currentStock, unit });
    setAdjustmentValue(0);
    setAdjustmentReason('');
    setIsAdjustModalOpen(true);
  };

  const handleAdjustStock = async () => {
    if (!adjustingStock || adjustmentValue === 0) {
      toast.error('Please enter an adjustment value');
      return;
    }

    setAdjustingSaving(true);
    try {
      const response = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: adjustingStock.productId,
          storeId: adjustingStock.storeId,
          businessId,
          adjustment: adjustmentValue,
          reason: adjustmentReason || (adjustmentValue > 0 ? 'Stock added' : 'Stock removed'),
          adjustedBy: 'user'
        })
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(
          `Stock ${adjustmentValue > 0 ? 'added' : 'removed'} successfully. New stock: ${result.newStock}`
        );
        setIsAdjustModalOpen(false);
        setAdjustingStock(null);
        fetchProducts();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to adjust stock');
      }
    } catch (error) {
      console.error('Error adjusting stock:', error);
      toast.error('Failed to adjust stock');
    } finally {
      setAdjustingSaving(false);
    }
  };

  const activeCount = products.filter(p => p.isActive).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      </div>
    );
  }

  /* ─── Product Row Component ─── */
  const ProductRow: React.FC<{ product: Product }> = ({ product }) => {
    const totalStock = getTotalStock(product.id);
    const lowStock = isLowStock(product.id);
    const storeItems = getStoreInventory(product.id);
    const isExpanded = expandedProducts.has(product.id);

    return (
      <div className={`px-5 py-3.5 hover:bg-slate-800/30 transition-colors ${!product.isActive ? 'opacity-50' : ''}`}>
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
              {!product.isActive && (
                <span className="text-[10px] text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">Inactive</span>
              )}
            </div>
            {product.description && <p className="text-slate-500 text-xs line-clamp-1">{product.description}</p>}
            <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
              <button
                onClick={() => storeItems.length > 0 && toggleProduct(product.id)}
                className={`flex items-center gap-1 ${lowStock ? 'text-amber-400' : 'text-slate-500'} ${storeItems.length > 0 ? 'hover:text-white cursor-pointer' : ''}`}
              >
                <BarChart3 className="w-3 h-3" />
                Stock: {totalStock} {product.unit}
                {storeItems.length > 0 && (
                  isExpanded ? <ChevronDown className="w-3 h-3 ml-0.5" /> : <ChevronRight className="w-3 h-3 ml-0.5" />
                )}
              </button>
              {lowStock && <AlertTriangle className="w-3 h-3 text-amber-400" />}
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="text-right">
              <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
                <IndianRupee className="w-3.5 h-3.5" />
                {product.sellingPrice.toLocaleString('en-IN')}
              </div>
              {product.mrp > product.sellingPrice && (
                <div className="text-[10px] text-slate-500 line-through">MRP: ₹{product.mrp.toLocaleString('en-IN')}</div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleOpenModal(product)}
                className="p-1.5 text-slate-400 hover:text-violet-400 hover:bg-slate-700 rounded-lg transition-all"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => openDeleteConfirm(product.id, product.name)}
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-lg transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Per-store stock breakdown */}
        {isExpanded && storeItems.length > 0 && (
          <div className="mt-2 bg-slate-900/30 rounded-lg p-2 space-y-1.5 border border-slate-700/50 animate-in slide-in-from-top-2 duration-200">
            <div className="text-xs text-slate-500 font-medium px-1">Stock by Store (click +/- to adjust):</div>
            {storeItems.map(item => (
              <div key={item.storeId} className="flex items-center justify-between px-2 py-1.5 bg-slate-800/50 rounded">
                <div className="flex items-center gap-2">
                  <Store className="w-3 h-3 text-slate-500" />
                  <span className="text-sm text-slate-300">{item.storeName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openAdjustModal(product.id, product.name, item.storeId, item.storeName, parseFloat(String(item.currentStock)) || 0, product.unit)}
                    className="p-1 text-red-400 hover:text-red-300 hover:bg-red-900/30 rounded transition-all"
                    title="Remove stock"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className={`font-medium min-w-[40px] text-center ${
                    (parseFloat(String(item.currentStock)) || 0) <= (parseFloat(String(item.reorderLevel)) || 5) ? 'text-amber-400' : 'text-white'
                  }`}>
                    {parseFloat(String(item.currentStock)) || 0}
                  </span>
                  <button
                    onClick={() => openAdjustModal(product.id, product.name, item.storeId, item.storeName, parseFloat(String(item.currentStock)) || 0, product.unit)}
                    className="p-1 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/30 rounded transition-all"
                    title="Add stock"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs text-slate-500 ml-1">{product.unit}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="animate-in fade-in duration-500">
      {/* ─── Header ─── */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-3">
          <Package className="w-6 h-6 text-violet-400" />
          <h2 className="text-xl font-bold text-white">Products</h2>
          <span className="bg-violet-900/50 text-violet-300 text-xs px-2 py-1 rounded-full">
            {activeCount} active
          </span>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-medium transition-all"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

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

              {/* Quick toggle pills */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowLowStock(!showLowStock)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                    showLowStock ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Low Stock
                </button>
                <button
                  onClick={() => setShowInactive(!showInactive)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    showInactive ? 'bg-slate-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  Inactive
                </button>
              </div>

              {/* Filters toggle */}
              <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${showFilters ? 'bg-violet-600/20 text-violet-300' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                <Filter className="w-3.5 h-3.5" /> Filters
              </button>
            </div>

            {/* ─── Expanded Filters Panel ─── */}
            {showFilters && (
              <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 animate-in slide-in-from-top-2 duration-200">
                {/* Brand filter */}
                {brands.length > 0 && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Brand</label>
                    <select
                      value={selectedBrand}
                      onChange={(e) => setSelectedBrand(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-violet-500 outline-none"
                    >
                      <option value="all">All Brands</option>
                      {brands.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                )}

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
            {(searchQuery || showLowStock || showInactive || selectedCategory !== 'all' || selectedBrand !== 'all') && (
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
                {selectedBrand !== 'all' && (
                  <span className="inline-flex items-center gap-1 bg-purple-600/20 text-purple-300 text-xs px-2.5 py-1 rounded-full">
                    {selectedBrand}
                    <button onClick={() => setSelectedBrand('all')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {showLowStock && (
                  <span className="inline-flex items-center gap-1 bg-amber-600/20 text-amber-300 text-xs px-2.5 py-1 rounded-full">
                    Low Stock
                    <button onClick={() => setShowLowStock(false)} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {showInactive && (
                  <span className="inline-flex items-center gap-1 bg-slate-600/20 text-slate-300 text-xs px-2.5 py-1 rounded-full">
                    Inactive
                    <button onClick={() => setShowInactive(false)} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                <button
                  onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setSelectedBrand('all'); setShowLowStock(false); setShowInactive(false); }}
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
              {products.length === 0 && (
                <button
                  onClick={() => handleOpenModal()}
                  className="mt-4 text-violet-400 hover:text-violet-300"
                >
                  Add your first product
                </button>
              )}
            </div>
          ) : viewMode === 'flat' ? (
            /* ── Flat list view ── */
            <div className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden divide-y divide-slate-800">
              {sortedProducts.map(product => (
                <ProductRow key={product.id} product={product} />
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
                          <ProductRow key={product.id} product={product} />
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

      {/* ─── Add/Edit Product Modal ─── */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Product Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                  placeholder="Enter product name"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Category</label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="e.g., Shampoo"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Brand</label>
                  <input
                    type="text"
                    value={formData.brand}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="e.g., L'Oreal"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">SKU</label>
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="Product SKU"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Unit</label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-violet-500"
                  >
                    <option value="piece">Piece</option>
                    <option value="ml">ML</option>
                    <option value="gram">Gram</option>
                    <option value="packet">Packet</option>
                    <option value="bottle">Bottle</option>
                    <option value="box">Box</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">MRP (₹) *</label>
                  <input
                    type="number"
                    value={formData.mrp}
                    onChange={(e) => setFormData({ ...formData, mrp: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    value={formData.sellingPrice}
                    onChange={(e) => setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Cost Price (₹)</label>
                  <input
                    type="number"
                    value={formData.costPrice}
                    onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">HSN Code</label>
                  <input
                    type="text"
                    value={formData.hsnCode}
                    onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="HSN Code"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">GST Rate (%)</label>
                  <select
                    value={formData.gstRate}
                    onChange={(e) => setFormData({ ...formData, gstRate: parseFloat(e.target.value) })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-violet-500"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={28}>28%</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Barcode</label>
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                  placeholder="Product barcode"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 resize-none"
                  placeholder="Product description"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 text-violet-600 bg-slate-900 border-slate-700 rounded focus:ring-violet-500"
                />
                <label htmlFor="isActive" className="text-sm text-slate-300">Active product</label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl font-medium transition-all"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Delete Confirmation Modal ─── */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl p-6 w-full max-w-sm border border-slate-700">
            <div className="flex items-center justify-center mb-4">
              <div className="w-12 h-12 rounded-full bg-red-900/50 flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-400" />
              </div>
            </div>
            <h3 className="text-xl font-bold text-white text-center mb-2">Delete Product?</h3>
            <p className="text-slate-400 text-center mb-6">
              Are you sure you want to delete <span className="text-white font-medium">&quot;{deletingProductName}&quot;</span>? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  setDeletingProductId(null);
                }}
                disabled={deleting}
                className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium transition-all disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Stock Adjustment Modal ─── */}
      {isAdjustModalOpen && adjustingStock && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl p-6 w-full max-w-md border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">Adjust Stock</h3>
              <button
                onClick={() => setIsAdjustModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-900/50 rounded-xl p-4">
                <p className="text-white font-medium">{adjustingStock.productName}</p>
                <p className="text-sm text-slate-400 flex items-center gap-1 mt-1">
                  <Store className="w-3 h-3" />
                  {adjustingStock.storeName}
                </p>
                <p className="text-sm text-slate-500 mt-2">
                  Current Stock: <span className="text-white font-medium">{adjustingStock.currentStock} {adjustingStock.unit}</span>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Adjustment Amount</label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setAdjustmentValue(prev => prev - 10)}
                    className="px-3 py-2 bg-red-900/50 hover:bg-red-900/70 text-red-400 rounded-lg font-medium transition-all"
                  >
                    -10
                  </button>
                  <button
                    onClick={() => setAdjustmentValue(prev => prev - 1)}
                    className="px-3 py-2 bg-red-900/50 hover:bg-red-900/70 text-red-400 rounded-lg font-medium transition-all"
                  >
                    -1
                  </button>
                  <input
                    type="number"
                    value={adjustmentValue}
                    onChange={(e) => setAdjustmentValue(parseFloat(e.target.value) || 0)}
                    className="flex-1 px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-center font-bold text-lg focus:outline-none focus:border-violet-500"
                  />
                  <button
                    onClick={() => setAdjustmentValue(prev => prev + 1)}
                    className="px-3 py-2 bg-emerald-900/50 hover:bg-emerald-900/70 text-emerald-400 rounded-lg font-medium transition-all"
                  >
                    +1
                  </button>
                  <button
                    onClick={() => setAdjustmentValue(prev => prev + 10)}
                    className="px-3 py-2 bg-emerald-900/50 hover:bg-emerald-900/70 text-emerald-400 rounded-lg font-medium transition-all"
                  >
                    +10
                  </button>
                </div>
                <p className="text-sm mt-2 text-center">
                  {adjustmentValue !== 0 && (
                    <span className={adjustmentValue > 0 ? 'text-emerald-400' : 'text-red-400'}>
                      New stock will be: {Math.max(0, adjustingStock.currentStock + adjustmentValue)} {adjustingStock.unit}
                    </span>
                  )}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Reason (optional)</label>
                <input
                  type="text"
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                  placeholder="e.g., Received shipment, Damaged goods, Inventory count"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdjustStock}
                  disabled={adjustingSaving || adjustmentValue === 0}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-medium transition-all ${
                    adjustmentValue > 0
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : adjustmentValue < 0
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-slate-600 text-slate-400 cursor-not-allowed'
                  } disabled:opacity-50`}
                >
                  {adjustingSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : adjustmentValue > 0 ? (
                    <PlusCircle className="w-4 h-4" />
                  ) : (
                    <Minus className="w-4 h-4" />
                  )}
                  {adjustingSaving ? 'Saving...' : adjustmentValue > 0 ? 'Add Stock' : adjustmentValue < 0 ? 'Remove Stock' : 'Enter Amount'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
