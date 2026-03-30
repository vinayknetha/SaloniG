import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Package, Search, Plus, Edit2, X, Save, Loader2, IndianRupee, AlertTriangle, Trash2, BarChart3, ChevronDown, ChevronRight, Store, Minus, PlusCircle, SortAsc, SortDesc, LayoutGrid, List, Tag, Filter, Truck, ArrowLeft, Calendar, Clock, ShoppingCart, Copy } from 'lucide-react';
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
  vendorId?: string;
  vendorName?: string;
}

interface VendorOption {
  vendorId: string;
  name: string;
}

interface ProductOrderRow {
  orderId: string;
  vendorId: string;
  vendorName: string;
  storeId: string;
  storeName: string;
  orderDate: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  notes: string;
  createdAt: string;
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
  isOwner?: boolean;
  userStoreId?: string;
}

type SortField = 'name' | 'price' | 'stock';
type SortDir = 'asc' | 'desc';
type CatalogViewMode = 'grouped' | 'flat';

export const ProductsCatalog: React.FC<ProductsCatalogProps> = ({ businessId, isOwner = false, userStoreId }) => {
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<Record<string, InventoryItem[]>>({});
  const [allStores, setAllStores] = useState<{ storeId: string; storeName: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);
  const [showInStock, setShowInStock] = useState(false);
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

  // Vendor state
  const [vendors, setVendors] = useState<VendorOption[]>([]);

  // Product detail panel state
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailTab, setDetailTab] = useState<'inventory' | 'orders' | 'trend'>('inventory');
  const [productOrders, setProductOrders] = useState<ProductOrderRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [stockMovements, setStockMovements] = useState<Array<{ date: string; stock: number }>>([]);

  // Order logging modal
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderForm, setOrderForm] = useState({
    vendorId: '', quantity: 0, unitPrice: 0, storeId: '', orderDate: new Date().toISOString().split('T')[0], notes: '', autoAdjustStock: true, isCredit: false
  });
  const [orderSaving, setOrderSaving] = useState(false);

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
    isActive: true,
    vendorId: ''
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

  // Fetch all stores for dropdowns
  useEffect(() => {
    if (!businessId) return;
    fetch(`/api/stores?businessId=${businessId}`)
      .then(r => r.ok ? r.json() : { data: [] })
      .then(resp => {
        const list = resp.data || resp.stores || resp || [];
        setAllStores(list.map((s: any) => ({ storeId: s.storeId || s.store_id || s.id, storeName: s.name || s.storeName || s.store_name })));
      })
      .catch(() => {});
  }, [businessId]);

  // Fetch vendors for dropdown
  useEffect(() => {
    if (!businessId) return;
    fetch(`/api/vendors?businessId=${businessId}&isActive=true&limit=200`)
      .then(r => r.ok ? r.json() : { vendors: [] })
      .then(data => setVendors((data.vendors || []).map((v: any) => ({ vendorId: v.vendorId, name: v.name }))))
      .catch(() => {});
  }, [businessId]);

  // Fetch product orders when detail panel opens
  const fetchProductOrders = useCallback(async (productId: string) => {
    setOrdersLoading(true);
    try {
      const res = await fetch(`/api/products/${productId}/orders?limit=50`);
      if (res.ok) {
        const data = await res.json();
        setProductOrders(data.orders || []);
      }
    } catch {
      setProductOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  // Fetch stock movements for trend
  const fetchStockMovements = useCallback(async (productId: string) => {
    if (!businessId) return;
    try {
      const res = await fetch(`/api/stock-movements?businessId=${businessId}&productId=${productId}&limit=30`);
      if (res.ok) {
        const data = await res.json();
        setStockMovements((data.movements || []).map((m: any) => ({
          date: m.createdAt || m.created_at,
          stock: parseFloat(m.stockAfter || m.stock_after || 0)
        })).reverse());
      }
    } catch {
      setStockMovements([]);
    }
  }, [businessId]);

  const openDetailPanel = (product: Product) => {
    setDetailProduct(product);
    setDetailTab('inventory');
    fetchProductOrders(product.id);
    fetchStockMovements(product.id);
  };

  const handleLogOrder = async () => {
    if (!detailProduct || !orderForm.vendorId || !orderForm.quantity || !orderForm.unitPrice || !orderForm.storeId) {
      toast.error('Please fill vendor, store, quantity, and unit price');
      return;
    }
    setOrderSaving(true);
    try {
      const res = await fetch('/api/product-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          vendorId: orderForm.vendorId,
          productId: detailProduct.id,
          storeId: orderForm.storeId || null,
          orderDate: orderForm.orderDate,
          quantity: orderForm.quantity,
          unitPrice: orderForm.unitPrice,
          notes: orderForm.notes,
          autoAdjustStock: orderForm.autoAdjustStock,
          isCredit: orderForm.isCredit
        })
      });
      if (res.ok) {
        toast.success('Order logged successfully');
        setIsOrderModalOpen(false);
        fetchProductOrders(detailProduct.id);
        if (orderForm.autoAdjustStock && orderForm.storeId) {
          fetchProducts();
        }
        setOrderForm({ vendorId: detailProduct.vendorId || '', quantity: 0, unitPrice: 0, storeId: !isOwner && userStoreId ? userStoreId : '', orderDate: new Date().toISOString().split('T')[0], notes: '', autoAdjustStock: true, isCredit: false });
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to log order');
      }
    } catch {
      toast.error('Failed to log order');
    } finally {
      setOrderSaving(false);
    }
  };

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
      const matchesInStock = !showInStock || getTotalStock(product.id) > 0;
      return matchesSearch && matchesCategory && matchesBrand && matchesLowStock && matchesInStock;
    });
  }, [products, searchQuery, selectedCategory, selectedBrand, showLowStock, showInStock, showInactive, inventory]);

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
        isActive: product.isActive,
        vendorId: product.vendorId || ''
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
        isActive: true,
        vendorId: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleDuplicate = (product: Product) => {
    setEditingProduct(null);
    setFormData({
      name: `${product.name} (Copy)`,
      description: product.description || '',
      category: product.category || '',
      brand: product.brand || '',
      sku: '',
      unit: product.unit || 'piece',
      mrp: product.mrp,
      sellingPrice: product.sellingPrice,
      costPrice: product.costPrice || 0,
      hsnCode: product.hsnCode || '',
      gstRate: product.gstRate || 18,
      barcode: '',
      isActive: product.isActive,
      vendorId: product.vendorId || ''
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.mrp || !formData.sellingPrice) {
      toast.error('Please fill in required fields');
      return;
    }

    // Auto-generate SKU if blank
    let dataToSave = { ...formData };
    if (!dataToSave.sku?.trim()) {
      const namePart = formData.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      const brandPart = formData.brand ? formData.brand.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) + '-' : '';
      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
      dataToSave.sku = `${brandPart}${namePart}-${rand}`;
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
        body: JSON.stringify({ ...dataToSave, businessId })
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

  // Count low stock products (must be before early return to respect rules of hooks)
  const lowStockCount = useMemo(() => {
    return products.filter(p => p.isActive && isLowStock(p.id)).length;
  }, [products, inventory]);

  const inStockCount = useMemo(() => {
    return products.filter(p => p.isActive && getTotalStock(p.id) > 0).length;
  }, [products, inventory]);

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
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
          <div className="flex items-center justify-between gap-2 sm:flex-1 sm:min-w-0">
            <div className="min-w-0 flex-1 cursor-pointer" onClick={() => openDetailPanel(product)}>
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <div className="relative">
                  <h4 className="text-sm font-bold text-white truncate">{product.name}</h4>
                  {lowStock && (
                    <span className="absolute -top-1 -right-2 w-2 h-2 bg-red-500 rounded-full" />
                  )}
                </div>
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
              {product.vendorName && (
                <div className="flex items-center gap-1 mb-0.5">
                  <Truck className="w-3 h-3 text-orange-400" />
                  <span className="text-[10px] text-orange-400">{product.vendorName}</span>
                </div>
              )}
              {product.description && <p className="text-slate-500 text-xs line-clamp-1">{product.description}</p>}
              <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                <button
                  onClick={(e) => { e.stopPropagation(); storeItems.length > 0 && toggleProduct(product.id); }}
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
            <div className="text-right flex-shrink-0 sm:hidden">
              <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
                <IndianRupee className="w-3.5 h-3.5" />
                {product.sellingPrice.toLocaleString('en-IN')}
              </div>
              {product.mrp > product.sellingPrice && (
                <div className="text-[10px] text-slate-500 line-through">MRP: ₹{product.mrp.toLocaleString('en-IN')}</div>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0">
            <div className="text-right hidden sm:block">
              <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
                <IndianRupee className="w-3.5 h-3.5" />
                {product.sellingPrice.toLocaleString('en-IN')}
              </div>
              {product.mrp > product.sellingPrice && (
                <div className="text-[10px] text-slate-500 line-through">MRP: ₹{product.mrp.toLocaleString('en-IN')}</div>
              )}
            </div>
            {isOwner && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleOpenModal(product)}
                  className="p-1.5 text-slate-400 hover:text-violet-400 hover:bg-slate-700 rounded-lg transition-all"
                  title="Edit"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDuplicate(product)}
                  className="p-1.5 text-slate-400 hover:text-violet-400 hover:bg-slate-700 rounded-lg transition-all"
                  title="Duplicate"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openDeleteConfirm(product.id, product.name)}
                  className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-lg transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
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
        {isOwner && (
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-medium transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        )}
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
                  {lowStockCount > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${showLowStock ? 'bg-amber-500/30 text-white' : 'bg-red-500/20 text-red-400'}`}>
                      {lowStockCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setShowInStock(!showInStock)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                    showInStock ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" /> In Stock
                  {inStockCount > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${showInStock ? 'bg-emerald-500/30 text-white' : 'bg-emerald-500/20 text-emerald-400'}`}>
                      {inStockCount}
                    </span>
                  )}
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
            {(searchQuery || showLowStock || showInStock || showInactive || selectedCategory !== 'all' || selectedBrand !== 'all') && (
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
                {showInStock && (
                  <span className="inline-flex items-center gap-1 bg-emerald-600/20 text-emerald-300 text-xs px-2.5 py-1 rounded-full">
                    In Stock
                    <button onClick={() => setShowInStock(false)} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {showInactive && (
                  <span className="inline-flex items-center gap-1 bg-slate-600/20 text-slate-300 text-xs px-2.5 py-1 rounded-full">
                    Inactive
                    <button onClick={() => setShowInactive(false)} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                <button
                  onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setSelectedBrand('all'); setShowLowStock(false); setShowInStock(false); setShowInactive(false); }}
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

              {/* Vendor Dropdown */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Vendor</label>
                <select
                  value={formData.vendorId}
                  onChange={(e) => setFormData({ ...formData, vendorId: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-violet-500"
                >
                  <option value="">No vendor</option>
                  {vendors.map(v => (
                    <option key={v.vendorId} value={v.vendorId}>{v.name}</option>
                  ))}
                </select>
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

      {/* ─── Product Detail Panel ─── */}
      {detailProduct && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-2xl bg-slate-900 border border-slate-700/50 rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="sticky top-0 bg-slate-900 z-10 p-4 border-b border-slate-700/50">
              <div className="flex items-center gap-3">
                <button onClick={() => setDetailProduct(null)} className="p-2 hover:bg-slate-800 rounded-xl">
                  <ArrowLeft className="w-5 h-5 text-slate-400" />
                </button>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-black text-white truncate">{detailProduct.name}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    {detailProduct.category && <span className="text-xs text-slate-400">{detailProduct.category}</span>}
                    {detailProduct.brand && <span className="text-xs text-violet-400 bg-violet-500/10 px-1.5 py-0.5 rounded">{detailProduct.brand}</span>}
                    {detailProduct.sku && <span className="text-xs text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">{detailProduct.sku}</span>}
                    {detailProduct.vendorName && (
                      <span className="text-xs text-orange-400 bg-orange-500/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                        <Truck className="w-3 h-3" />{detailProduct.vendorName}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-lg font-black text-emerald-400">₹{detailProduct.sellingPrice.toLocaleString('en-IN')}</div>
                  {detailProduct.mrp > detailProduct.sellingPrice && (
                    <div className="text-[10px] text-slate-500 line-through">MRP ₹{detailProduct.mrp.toLocaleString('en-IN')}</div>
                  )}
                  {detailProduct.costPrice > 0 && (
                    <div className="text-[10px] text-slate-500">
                      Cost ₹{detailProduct.costPrice.toLocaleString('en-IN')}
                      {detailProduct.sellingPrice > detailProduct.costPrice && (
                        <span className="text-emerald-400 ml-1">
                          {Math.round(((detailProduct.sellingPrice - detailProduct.costPrice) / detailProduct.sellingPrice) * 100)}% margin
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-4 gap-2 p-4">
              <div className="bg-slate-800/50 rounded-xl p-2.5 text-center border border-slate-700/50">
                <p className="text-base font-black text-white">{getTotalStock(detailProduct.id)}</p>
                <p className="text-[9px] text-slate-500 uppercase tracking-wider">Total Stock</p>
              </div>
              <div className="bg-slate-800/50 rounded-xl p-2.5 text-center border border-slate-700/50">
                <p className="text-base font-black text-white">{productOrders.length}</p>
                <p className="text-[9px] text-slate-500 uppercase tracking-wider">Orders</p>
              </div>
              <div className="bg-slate-800/50 rounded-xl p-2.5 text-center border border-slate-700/50">
                <p className="text-base font-black text-white">
                  {productOrders.length > 0
                    ? new Date(productOrders[0].orderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                    : '-'}
                </p>
                <p className="text-[9px] text-slate-500 uppercase tracking-wider">Last Order</p>
              </div>
              <div className="bg-slate-800/50 rounded-xl p-2.5 text-center border border-slate-700/50">
                <p className="text-base font-black text-emerald-400">
                  ₹{(getTotalStock(detailProduct.id) * (detailProduct.costPrice || detailProduct.sellingPrice)).toLocaleString('en-IN')}
                </p>
                <p className="text-[9px] text-slate-500 uppercase tracking-wider">Stock Value</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 mx-4 bg-slate-800/50 rounded-xl p-1 border border-slate-700/50">
              {(['inventory', 'orders', 'trend'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setDetailTab(tab)}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all capitalize ${
                    detailTab === tab ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab === 'trend' ? 'Stock Trend' : tab}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="p-4">
              {detailTab === 'inventory' && (
                <div className="space-y-2">
                  {getStoreInventory(detailProduct.id).length === 0 ? (
                    <p className="text-center text-slate-500 py-8 text-sm">No inventory data for this product</p>
                  ) : (
                    getStoreInventory(detailProduct.id).map(item => (
                      <div key={item.storeId} className="flex items-center justify-between bg-slate-800/50 rounded-xl px-4 py-3 border border-slate-700/30">
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-slate-500" />
                          <span className="text-sm text-slate-300">{item.storeName}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-sm font-bold ${
                            (parseFloat(String(item.currentStock)) || 0) <= (parseFloat(String(item.reorderLevel)) || 5)
                              ? 'text-amber-400' : 'text-white'
                          }`}>
                            {parseFloat(String(item.currentStock)) || 0} {detailProduct.unit}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Reorder: {parseFloat(String(item.reorderLevel)) || 5}
                          </span>
                          {isOwner && (
                            <button
                              onClick={() => openAdjustModal(detailProduct.id, detailProduct.name, item.storeId, item.storeName, parseFloat(String(item.currentStock)) || 0, detailProduct.unit)}
                              className="p-1.5 text-violet-400 hover:text-violet-300 hover:bg-violet-900/30 rounded-lg transition-all"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'orders' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white">Order History</h4>
                    <button
                      onClick={() => {
                        setOrderForm({
                          vendorId: detailProduct.vendorId || '',
                          quantity: 0, unitPrice: detailProduct.costPrice || 0,
                          storeId: !isOwner && userStoreId ? userStoreId : '', orderDate: new Date().toISOString().split('T')[0],
                          notes: '', autoAdjustStock: true
                        });
                        setIsOrderModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Log Order
                    </button>
                  </div>
                  {ordersLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
                    </div>
                  ) : productOrders.length === 0 ? (
                    <p className="text-center text-slate-500 py-8 text-sm">No orders recorded for this product</p>
                  ) : (
                    <div className="space-y-2">
                      {productOrders.map(o => (
                        <div key={o.orderId} className="bg-slate-800/50 rounded-xl px-4 py-3 border border-slate-700/30">
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-slate-500" />
                              <span className="text-sm text-white font-medium">
                                {new Date(o.orderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                            <span className="text-sm font-bold text-emerald-400">₹{parseFloat(String(o.totalAmount)).toLocaleString('en-IN')}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            {o.vendorName && (
                              <span className="flex items-center gap-1 text-orange-400">
                                <Truck className="w-3 h-3" />{o.vendorName}
                              </span>
                            )}
                            <span>Qty: {o.quantity}</span>
                            <span>@ ₹{parseFloat(String(o.unitPrice)).toLocaleString('en-IN')}</span>
                            {o.storeName && <span className="flex items-center gap-1"><Store className="w-3 h-3" />{o.storeName}</span>}
                          </div>
                          {o.notes && <p className="text-xs text-slate-500 mt-1 italic">{o.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'trend' && (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-white">Stock Trend (Recent Movements)</h4>
                  {stockMovements.length < 2 ? (
                    <p className="text-center text-slate-500 py-8 text-sm">Not enough data for a trend chart</p>
                  ) : (
                    <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/30">
                      <svg viewBox="0 0 400 120" className="w-full h-32">
                        {/* Grid lines */}
                        {[0, 30, 60, 90, 120].map(y => (
                          <line key={y} x1="0" y1={y} x2="400" y2={y} stroke="#334155" strokeWidth="0.5" />
                        ))}
                        {/* Stock trend line */}
                        {(() => {
                          const maxStock = Math.max(...stockMovements.map(m => m.stock), 1);
                          const reorderLevel = getStoreInventory(detailProduct.id)[0]?.reorderLevel || 5;
                          const points = stockMovements.map((m, i) => {
                            const x = (i / (stockMovements.length - 1)) * 380 + 10;
                            const y = 110 - (m.stock / maxStock) * 100;
                            return `${x},${y}`;
                          }).join(' ');
                          const reorderY = 110 - (parseFloat(String(reorderLevel)) / maxStock) * 100;
                          return (
                            <>
                              {/* Reorder level dashed line */}
                              <line x1="0" y1={reorderY} x2="400" y2={reorderY} stroke="#f59e0b" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" />
                              <text x="5" y={reorderY - 4} fill="#f59e0b" fontSize="8" opacity="0.6">Reorder</text>
                              {/* Stock line */}
                              <polyline points={points} fill="none" stroke="#8b5cf6" strokeWidth="2" />
                              {/* Data points */}
                              {stockMovements.map((m, i) => {
                                const x = (i / (stockMovements.length - 1)) * 380 + 10;
                                const y = 110 - (m.stock / maxStock) * 100;
                                return <circle key={i} cx={x} cy={y} r="2.5" fill="#8b5cf6" />;
                              })}
                            </>
                          );
                        })()}
                      </svg>
                      <div className="flex items-center justify-between mt-2 text-[10px] text-slate-500">
                        <span>{stockMovements.length > 0 ? new Date(stockMovements[0].date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</span>
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-violet-500 inline-block" /> Stock</span>
                          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-amber-500 inline-block border-dashed" style={{ borderTop: '1px dashed #f59e0b' }} /> Reorder</span>
                        </div>
                        <span>{stockMovements.length > 0 ? new Date(stockMovements[stockMovements.length - 1].date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Log Order Modal ─── */}
      {isOrderModalOpen && detailProduct && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700/50 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
              <h3 className="text-lg font-black text-white">Log Order</h3>
              <button onClick={() => setIsOrderModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-xl">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="bg-slate-800/50 rounded-xl p-3 border border-slate-700/30">
                <p className="text-sm font-bold text-white">{detailProduct.name}</p>
                <p className="text-xs text-slate-400">{[detailProduct.category, detailProduct.brand].filter(Boolean).join(' · ')}</p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Vendor *</label>
                <select
                  value={orderForm.vendorId}
                  onChange={e => setOrderForm(f => ({ ...f, vendorId: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500"
                >
                  <option value="">Select vendor</option>
                  {vendors.map(v => (
                    <option key={v.vendorId} value={v.vendorId}>{v.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quantity *</label>
                  <input
                    type="number"
                    value={orderForm.quantity || ''}
                    onChange={e => setOrderForm(f => ({ ...f, quantity: parseFloat(e.target.value) || 0 }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Unit Price (₹) *</label>
                  <input
                    type="number"
                    value={orderForm.unitPrice || ''}
                    onChange={e => setOrderForm(f => ({ ...f, unitPrice: parseFloat(e.target.value) || 0 }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
              </div>

              {orderForm.quantity > 0 && orderForm.unitPrice > 0 && (
                <div className="text-right text-sm text-emerald-400 font-bold">
                  Total: ₹{(orderForm.quantity * orderForm.unitPrice).toLocaleString('en-IN')}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Store</label>
                  {!isOwner && userStoreId ? (
                    <div className="w-full mt-1 px-3 py-2.5 bg-slate-800/50 border border-slate-700 rounded-xl text-sm text-slate-300">
                      {allStores.find(s => s.storeId === userStoreId)?.storeName || 'Your store'}
                    </div>
                  ) : (
                    <select
                      value={orderForm.storeId}
                      onChange={e => setOrderForm(f => ({ ...f, storeId: e.target.value }))}
                      className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500"
                    >
                      <option value="">Select store</option>
                      {allStores.map(store => (
                        <option key={store.storeId} value={store.storeId}>{store.storeName}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Date</label>
                  <input
                    type="date"
                    value={orderForm.orderDate}
                    onChange={e => setOrderForm(f => ({ ...f, orderDate: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notes</label>
                <input
                  type="text"
                  value={orderForm.notes}
                  onChange={e => setOrderForm(f => ({ ...f, notes: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500"
                  placeholder="Optional notes..."
                />
              </div>

              {orderForm.storeId && (
                <>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderForm.autoAdjustStock}
                      onChange={e => setOrderForm(f => ({ ...f, autoAdjustStock: e.target.checked }))}
                      className="w-4 h-4 text-violet-600 bg-slate-900 border-slate-700 rounded focus:ring-violet-500"
                    />
                    <span className="text-sm text-slate-300">Auto-adjust stock (+{orderForm.quantity || 0} to {allStores.find(s => s.storeId === orderForm.storeId)?.storeName || 'store'})</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderForm.isCredit}
                      onChange={e => setOrderForm(f => ({ ...f, isCredit: e.target.checked }))}
                      className="w-4 h-4 text-violet-600 bg-slate-900 border-slate-700 rounded focus:ring-violet-500"
                    />
                    <span className="text-sm text-slate-300">Credit / On-account (not paid yet)</span>
                  </label>
                  {!orderForm.isCredit ? (
                    <p className="text-xs text-amber-400/80">This order will also be recorded as a "Supplies" expense in the Expenses Report.</p>
                  ) : (
                    <p className="text-xs text-blue-400/80">Credit order — no expense will be recorded until payment is made.</p>
                  )}
                </>
              )}
            </div>
            <div className="p-4 border-t border-slate-700/50 flex gap-3">
              <button
                onClick={() => setIsOrderModalOpen(false)}
                className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleLogOrder}
                disabled={orderSaving}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-violet-600 rounded-xl hover:bg-violet-500 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {orderSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                {orderSaving ? 'Saving...' : 'Log Order'}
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
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setAdjustmentValue(prev => prev - 10)}
                    className="px-2.5 py-2 bg-red-900/50 hover:bg-red-900/70 text-red-400 rounded-lg text-sm font-medium transition-all shrink-0"
                  >
                    -10
                  </button>
                  <button
                    onClick={() => setAdjustmentValue(prev => prev - 1)}
                    className="px-2.5 py-2 bg-red-900/50 hover:bg-red-900/70 text-red-400 rounded-lg text-sm font-medium transition-all shrink-0"
                  >
                    -1
                  </button>
                  <input
                    type="number"
                    value={adjustmentValue}
                    onChange={(e) => setAdjustmentValue(parseFloat(e.target.value) || 0)}
                    className="min-w-0 flex-1 px-2 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-center font-bold text-lg focus:outline-none focus:border-violet-500"
                  />
                  <button
                    onClick={() => setAdjustmentValue(prev => prev + 1)}
                    className="px-2.5 py-2 bg-emerald-900/50 hover:bg-emerald-900/70 text-emerald-400 rounded-lg text-sm font-medium transition-all shrink-0"
                  >
                    +1
                  </button>
                  <button
                    onClick={() => setAdjustmentValue(prev => prev + 10)}
                    className="px-2.5 py-2 bg-emerald-900/50 hover:bg-emerald-900/70 text-emerald-400 rounded-lg text-sm font-medium transition-all shrink-0"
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
