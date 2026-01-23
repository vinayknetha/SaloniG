import React, { useState, useEffect } from 'react';
import { Package, Search, Plus, Edit2, X, Save, Loader2, IndianRupee, AlertTriangle, Trash2, BarChart3, ChevronDown, ChevronUp, Store, Minus, PlusCircle } from 'lucide-react';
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

interface ProductInventoryProps {
  businessId?: string;
  storeId?: string;
}

export const ProductInventory: React.FC<ProductInventoryProps> = ({ businessId, storeId }) => {
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<Record<string, InventoryItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showLowStock, setShowLowStock] = useState(false);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  
  // Delete confirmation state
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

  useEffect(() => {
    if (!businessId) {
      setProducts([]);
      setLoading(false);
      return;
    }
    fetchProducts();
  }, [businessId]);

  const fetchProducts = async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/products?businessId=${businessId}`);
      if (response.ok) {
        const data = await response.json();
        // Map productId to id for consistency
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
  };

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
        body: JSON.stringify({
          ...formData,
          businessId
        })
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

  const categories = [...new Set(products.map(p => p.category).filter(Boolean))];

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.brand?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
    
    if (showLowStock) {
      const productInventory = inventory[product.id] || [];
      const hasLowStock = productInventory.some(inv => inv.currentStock <= inv.reorderLevel);
      return matchesSearch && matchesCategory && hasLowStock;
    }
    
    return matchesSearch && matchesCategory;
  });

  const getTotalStock = (productId: string) => {
    const items = inventory[productId] || [];
    return items.reduce((sum, item) => sum + (parseFloat(String(item.currentStock)) || 0), 0);
  };

  const isLowStock = (productId: string) => {
    const items = inventory[productId] || [];
    return items.some(item => (parseFloat(String(item.currentStock)) || 0) <= (parseFloat(String(item.reorderLevel)) || 5));
  };

  const getStoreCount = (productId: string) => {
    const items = inventory[productId] || [];
    return items.length;
  };

  const toggleExpanded = (productId: string) => {
    setExpandedProducts(prev => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const getStoreInventory = (productId: string) => {
    return inventory[productId] || [];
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
          adjustedBy: 'user' // Could be replaced with actual user ID
        })
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(
          `Stock ${adjustmentValue > 0 ? 'added' : 'removed'} successfully. New stock: ${result.newStock}`
        );
        setIsAdjustModalOpen(false);
        setAdjustingStock(null);
        fetchProducts(); // Refresh inventory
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-6 h-6 text-violet-400" />
          <h2 className="text-xl font-bold text-white">Product Inventory</h2>
          <span className="bg-violet-900/50 text-violet-300 text-xs px-2 py-1 rounded-full">
            {products.length} products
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

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-violet-500"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-violet-500"
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <button
          onClick={() => setShowLowStock(!showLowStock)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all ${
            showLowStock
              ? 'bg-amber-600 text-white'
              : 'bg-slate-800 border border-slate-700 text-slate-300 hover:border-amber-500'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          Low Stock
        </button>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>No products found</p>
          {products.length === 0 && (
            <button
              onClick={() => handleOpenModal()}
              className="mt-4 text-violet-400 hover:text-violet-300"
            >
              Add your first product
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map(product => (
            <div
              key={product.id}
              className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 hover:border-violet-500/50 transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="font-semibold text-white">{product.name}</h3>
                  {product.brand && (
                    <p className="text-sm text-slate-400">{product.brand}</p>
                  )}
                  {product.sku && (
                    <p className="text-xs text-slate-500">SKU: {product.sku}</p>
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

              {product.category && (
                <span className="inline-block text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full mb-3">
                  {product.category}
                </span>
              )}

              <div className="flex items-center justify-between text-sm mb-3">
                <div>
                  <span className="text-slate-500">MRP:</span>
                  <span className="text-slate-400 ml-1">₹{product.mrp}</span>
                </div>
                <div>
                  <span className="text-slate-500">Price:</span>
                  <span className="text-emerald-400 font-semibold ml-1">₹{product.sellingPrice}</span>
                </div>
              </div>

              {/* Stock Section - Clickable to expand */}
              <div className="space-y-2">
                <button
                  onClick={() => toggleExpanded(product.id)}
                  className={`w-full flex items-center justify-between p-2 rounded-lg transition-all ${
                    isLowStock(product.id) ? 'bg-amber-900/30 border border-amber-700/50' : 'bg-slate-900/50 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <BarChart3 className={`w-4 h-4 ${isLowStock(product.id) ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span className="text-sm text-slate-400">Total Stock:</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <span className={`font-bold text-lg ${
                        isLowStock(product.id) ? 'text-amber-400' : 'text-white'
                      }`}>
                        {getTotalStock(product.id)}
                      </span>
                      <span className="text-slate-400 text-sm ml-1">{product.unit}</span>
                    </div>
                    {getStoreCount(product.id) > 0 && (
                      expandedProducts.has(product.id) ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )
                    )}
                  </div>
                </button>

                {/* Per-store breakdown */}
                {expandedProducts.has(product.id) && getStoreInventory(product.id).length > 0 && (
                  <div className="bg-slate-900/30 rounded-lg p-2 space-y-1.5 border border-slate-700/50">
                    <div className="text-xs text-slate-500 font-medium px-1">Stock by Store (click +/- to adjust):</div>
                    {getStoreInventory(product.id).map(item => (
                      <div key={item.storeId} className="flex items-center justify-between px-2 py-1.5 bg-slate-800/50 rounded">
                        <div className="flex items-center gap-2">
                          <Store className="w-3 h-3 text-slate-500" />
                          <span className="text-sm text-slate-300">{item.storeName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openAdjustModal(product.id, product.name, item.storeId, item.storeName, parseFloat(String(item.currentStock)) || 0, product.unit);
                            }}
                            className="p-1 text-red-400 hover:text-red-300 hover:bg-red-900/30 rounded transition-all"
                            title="Remove stock"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className={`font-medium min-w-[40px] text-center ${
                            (parseFloat(String(item.currentStock)) || 0) <= (parseFloat(String(item.reorderLevel)) || 5) 
                              ? 'text-amber-400' 
                              : 'text-white'
                          }`}>
                            {parseFloat(String(item.currentStock)) || 0}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openAdjustModal(product.id, product.name, item.storeId, item.storeName, parseFloat(String(item.currentStock)) || 0, product.unit);
                            }}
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

                {getStoreCount(product.id) > 0 && !expandedProducts.has(product.id) && (
                  <div className="text-xs text-slate-500 text-center">
                    Click to see {getStoreCount(product.id)} store{getStoreCount(product.id) > 1 ? 's' : ''} breakdown
                  </div>
                )}
              </div>

              {!product.isActive && (
                <div className="mt-2 text-xs text-red-400 flex items-center gap-1">
                  <X className="w-3 h-3" />
                  Inactive
                </div>
              )}
            </div>
          ))}
        </div>
      )}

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
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Product Name *
                </label>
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
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="e.g., Shampoo"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Brand
                  </label>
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
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="Product SKU"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Unit
                  </label>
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
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    MRP (₹) *
                  </label>
                  <input
                    type="number"
                    value={formData.mrp}
                    onChange={(e) => setFormData({ ...formData, mrp: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    value={formData.sellingPrice}
                    onChange={(e) => setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Cost Price (₹)
                  </label>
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
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    HSN Code
                  </label>
                  <input
                    type="text"
                    value={formData.hsnCode}
                    onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                    placeholder="HSN Code"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    GST Rate (%)
                  </label>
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
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Barcode
                </label>
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                  placeholder="Product barcode"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Description
                </label>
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
                <label htmlFor="isActive" className="text-sm text-slate-300">
                  Active product
                </label>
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
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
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
              Are you sure you want to delete <span className="text-white font-medium">"{deletingProductName}"</span>? This action cannot be undone.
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
                {deleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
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
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Adjustment Amount
                </label>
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
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Reason (optional)
                </label>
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
