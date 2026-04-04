import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Loader2, Search, Plus, Edit2, Trash2, X, Save,
  Phone, Mail, MapPin, Package, IndianRupee, Truck, Building2,
  ChevronLeft, ChevronRight, Calendar, FileText, Check, AlertCircle, ShoppingCart, Store as StoreIcon,
  RotateCcw, Minus, PlusCircle, ChevronDown, ChevronUp, BarChart3
} from 'lucide-react';
import type { Store } from '../types';
import { useToast } from '../src/contexts';

interface VendorDirectoryProps {
  businessId?: string;
  stores?: Store[];
  currentUser?: { id?: string; staffId?: string; businessId?: string; storeId?: string; name?: string; userType?: string };
  onBack?: () => void;
}

interface VendorRow {
  vendorId: string;
  businessId: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstNumber: string | null;
  paymentTerms: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  productCount: number;
  totalOrdered: number;
}

interface VendorProduct {
  productId: string; name: string; category: string; brand: string;
  sku: string; unit: string; sellingPrice: number; costPrice: number; isActive: boolean;
  totalStock: number; reorderLevel: number;
}

interface StoreInventory {
  productId: string; storeId: string; storeName: string;
  currentStock: number; reorderLevel: number;
}

interface VendorDetail {
  vendor: VendorRow;
  products: VendorProduct[];
  orders: Array<{
    orderId: string; productId: string; productName: string;
    storeId: string; storeName: string; orderDate: string;
    quantity: number; unitPrice: number; totalAmount: number;
    notes: string; createdAt: string;
  }>;
  stats: { totalOrders: number; totalAmount: number; lastOrderDate: string | null };
  inventory: Record<string, StoreInventory[]>;
  payments: Array<{ id: string; amount: number; description: string; date: string; createdAt: string }>;
  totalPaid: number;
}

const PAGE_SIZE = 20;

const emptyForm = {
  name: '', contactName: '', phone: '', email: '', address: '',
  city: '', state: '', pincode: '', gstNumber: '', paymentTerms: '', notes: ''
};

export const VendorDirectory: React.FC<VendorDirectoryProps> = ({ businessId, stores, currentUser, onBack }) => {
  const toast = useToast();
  const isOwner = currentUser?.userType === 'owner' || (currentUser as any)?.role === 'Owner' || ((currentUser as any)?.roles || []).includes('Owner');
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(0);

  // Detail view
  const [selectedVendor, setSelectedVendor] = useState<VendorDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'inventory' | 'orders' | 'returns'>('inventory');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorRow | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Delete
  // Inventory management
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [adjustingStock, setAdjustingStock] = useState<{ productId: string; productName: string; storeId: string; storeName: string; currentStock: number; unit: string } | null>(null);
  const [adjustmentValue, setAdjustmentValue] = useState(0);
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [adjustingSaving, setAdjustingSaving] = useState(false);
  const [returningProduct, setReturningProduct] = useState<VendorProduct | null>(null);
  const [returnQty, setReturnQty] = useState('');
  const [returnReason, setReturnReason] = useState('Expired - vendor return');
  const [returnStoreId, setReturnStoreId] = useState('');
  const [returning, setReturning] = useState(false);
  const [expandedOrderDates, setExpandedOrderDates] = useState<Set<string>>(new Set());
  // Bulk return
  const [bulkReturnOpen, setBulkReturnOpen] = useState(false);
  const [returnItems, setReturnItems] = useState<Record<string, { checked: boolean; quantity: string }>>({});
  const [bulkReturnStoreId, setBulkReturnStoreId] = useState('');
  const [bulkReturnReason, setBulkReturnReason] = useState('Expired - vendor return');
  const [bulkReturning, setBulkReturning] = useState(false);

  // Add product to vendor
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [addProductForm, setAddProductForm] = useState({ name: '', category: '', brand: '', sku: '', unit: 'piece', mrp: '', sellingPrice: '', costPrice: '' });
  const [addingProduct, setAddingProduct] = useState(false);

  // Receive order
  const [receiveOrderOpen, setReceiveOrderOpen] = useState(false);
  const [orderItems, setOrderItems] = useState<Record<string, { checked: boolean; quantity: string; unitPrice: string }>>({});
  const [orderStoreId, setOrderStoreId] = useState(currentUser?.storeId || '');
  const [receivingOrder, setReceivingOrder] = useState(false);

  // Pay vendor
  const [payVendorOpen, setPayVendorOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingVendor, setDeletingVendor] = useState<VendorRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchVendors = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId, limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
      if (searchQuery) params.set('search', searchQuery);
      if (filterActive === 'active') params.set('isActive', 'true');
      if (filterActive === 'inactive') params.set('isActive', 'false');

      const res = await fetch(`/api/vendors?${params}`);
      if (res.ok) {
        const data = await res.json();
        setVendors(data.vendors || []);
        setTotal(data.total || 0);
      }
    } catch (e) {
      console.error('Failed to fetch vendors:', e);
    } finally {
      setLoading(false);
    }
  }, [businessId, searchQuery, filterActive, page]);

  useEffect(() => { fetchVendors(); }, [fetchVendors]);

  const fetchVendorDetail = async (vendorId: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/vendors/${vendorId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedVendor(data);
        setDetailTab('inventory');
      }
    } catch (e) {
      console.error('Failed to fetch vendor detail:', e);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenModal = (vendor?: VendorRow) => {
    if (vendor) {
      setEditingVendor(vendor);
      setFormData({
        name: vendor.name || '',
        contactName: vendor.contactName || '',
        phone: vendor.phone || '',
        email: vendor.email || '',
        address: vendor.address || '',
        city: vendor.city || '',
        state: vendor.state || '',
        pincode: vendor.pincode || '',
        gstNumber: vendor.gstNumber || '',
        paymentTerms: vendor.paymentTerms || '',
        notes: vendor.notes || ''
      });
    } else {
      setEditingVendor(null);
      setFormData({ ...emptyForm });
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error('Vendor name is required');
      return;
    }
    setSaving(true);
    try {
      const url = editingVendor ? `/api/vendors/${editingVendor.vendorId}` : '/api/vendors';
      const method = editingVendor ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, businessId })
      });
      if (res.ok) {
        toast.success(editingVendor ? 'Vendor updated' : 'Vendor added');
        setIsModalOpen(false);
        fetchVendors();
        if (selectedVendor && editingVendor) {
          fetchVendorDetail(editingVendor.vendorId);
        }
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to save vendor');
      }
    } catch {
      toast.error('Failed to save vendor');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingVendor) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/vendors/${deletingVendor.vendorId}`, { method: 'DELETE' });
      if (res.ok) {
        const result = await res.json();
        if (result.deactivated && !result.deleted) {
          toast.success('Vendor deactivated', 'Vendor has orders and was made inactive instead of deleted');
        } else {
          toast.success('Vendor deleted');
        }
        setDeleteConfirmOpen(false);
        setDeletingVendor(null);
        if (selectedVendor?.vendor.vendorId === deletingVendor.vendorId) {
          setSelectedVendor(null);
        }
        fetchVendors();
      } else {
        toast.error('Failed to delete vendor');
      }
    } catch {
      toast.error('Failed to delete vendor');
    } finally {
      setDeleting(false);
    }
  };

  const handleAdjustStock = async () => {
    if (!adjustingStock || adjustmentValue === 0 || !businessId) return;
    setAdjustingSaving(true);
    try {
      const res = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: adjustingStock.productId, storeId: adjustingStock.storeId, businessId,
          adjustment: adjustmentValue,
          reason: adjustmentReason || (adjustmentValue > 0 ? 'Stock added' : 'Stock removed'),
        }),
      });
      if (res.ok) {
        const result = await res.json();
        toast.success(`Stock ${adjustmentValue > 0 ? 'added' : 'removed'}`, `New stock: ${result.newStock}`);
        setAdjustingStock(null);
        if (selectedVendor) fetchVendorDetail(selectedVendor.vendor.vendorId);
      } else { toast.error('Failed to adjust stock'); }
    } catch { toast.error('Failed to adjust stock'); }
    finally { setAdjustingSaving(false); }
  };

  const handleReturn = async () => {
    if (!returningProduct || !returnStoreId || !businessId) return;
    const qty = parseFloat(returnQty);
    const storeInv = (selectedVendor?.inventory || {})[returningProduct.productId]?.find(i => i.storeId === returnStoreId);
    const maxStock = storeInv?.currentStock || 0;
    if (!qty || qty <= 0 || qty > maxStock) {
      toast.error('Invalid quantity', `Enter a value between 1 and ${maxStock}`);
      return;
    }
    setReturning(true);
    try {
      const res = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: returningProduct.productId, storeId: returnStoreId, businessId,
          adjustment: -qty, reason: returnReason || 'Vendor return', movementType: 'return',
        }),
      });
      if (res.ok) {
        toast.success('Items returned', `${returningProduct.name}: ${qty} returned`);
        setReturningProduct(null); setReturnQty(''); setReturnStoreId('');
        if (selectedVendor) fetchVendorDetail(selectedVendor.vendor.vendorId);
      } else { toast.error('Failed to process return'); }
    } catch { toast.error('Failed to process return'); }
    finally { setReturning(false); }
  };

  const handleAddProduct = async () => {
    if (!addProductForm.name || !addProductForm.mrp || !addProductForm.sellingPrice || !businessId || !selectedVendor) return;
    setAddingProduct(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId, vendorId: selectedVendor.vendor.vendorId,
          name: addProductForm.name, category: addProductForm.category || 'Beverage',
          brand: addProductForm.brand, sku: addProductForm.sku, unit: addProductForm.unit || 'piece',
          mrp: parseFloat(addProductForm.mrp), sellingPrice: parseFloat(addProductForm.sellingPrice),
          costPrice: parseFloat(addProductForm.costPrice) || 0,
        }),
      });
      if (res.ok) {
        toast.success('Product added');
        setAddProductOpen(false);
        setAddProductForm({ name: '', category: '', brand: '', sku: '', unit: 'piece', mrp: '', sellingPrice: '', costPrice: '' });
        fetchVendorDetail(selectedVendor.vendor.vendorId);
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to add product');
      }
    } catch { toast.error('Failed to add product'); }
    finally { setAddingProduct(false); }
  };

  const handleReceiveOrder = async () => {
    if (!selectedVendor || !businessId) return;
    const storeId = orderStoreId;
    if (!storeId) { toast.error('Select a store'); return; }
    const items = Object.entries(orderItems)
      .filter(([, v]) => v.checked && parseFloat(v.quantity) > 0)
      .map(([productId, v]) => ({ productId, quantity: parseFloat(v.quantity), unitPrice: parseFloat(v.unitPrice) || 0 }));
    if (items.length === 0) { toast.error('Select at least one product'); return; }
    setReceivingOrder(true);
    try {
      const res = await fetch('/api/product-orders/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId, vendorId: selectedVendor.vendor.vendorId, storeId,
          orderDate: new Date().toISOString().slice(0, 10),
          items, createdBy: currentUser?.staffId || currentUser?.id,
        }),
      });
      if (res.ok) {
        const result = await res.json();
        toast.success('Order received', `${result.data?.orderCount || items.length} products received`);
        setReceiveOrderOpen(false);
        setOrderItems({});
        fetchVendorDetail(selectedVendor.vendor.vendorId);
      } else { toast.error('Failed to receive order'); }
    } catch { toast.error('Failed to receive order'); }
    finally { setReceivingOrder(false); }
  };

  const handleBulkReturn = async () => {
    if (!selectedVendor || !businessId || !bulkReturnStoreId) { toast.error('Select a store'); return; }
    const items = Object.entries(returnItems)
      .filter(([, v]) => v.checked && parseFloat(v.quantity) > 0)
      .map(([productId, v]) => ({ productId, quantity: parseFloat(v.quantity) }));
    if (items.length === 0) { toast.error('Select items to return'); return; }
    setBulkReturning(true);
    let successCount = 0;
    try {
      for (const item of items) {
        const res = await fetch('/api/inventory/adjust', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: item.productId, storeId: bulkReturnStoreId, businessId,
            adjustment: -item.quantity, reason: bulkReturnReason || 'Vendor return',
            movementType: 'return',
          }),
        });
        if (res.ok) successCount++;
      }
      toast.success('Items returned', `${successCount} product${successCount !== 1 ? 's' : ''} returned to vendor`);
      setBulkReturnOpen(false); setReturnItems({});
      fetchVendorDetail(selectedVendor.vendor.vendorId);
    } catch { toast.error('Failed to process returns'); }
    finally { setBulkReturning(false); }
  };

  const handlePayVendor = async () => {
    if (!selectedVendor || !businessId || !payAmount) return;
    const storeId = currentUser?.storeId;
    if (!storeId) { toast.error('No store assigned'); return; }
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) { toast.error('Enter a valid amount'); return; }
    setPaying(true);
    try {
      const res = await fetch(`/api/vendors/${selectedVendor.vendor.vendorId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, storeId, amount, notes: payNotes, recordedBy: currentUser?.staffId || currentUser?.id }),
      });
      if (res.ok) {
        toast.success('Payment recorded', `₹${amount.toLocaleString('en-IN')} paid to ${selectedVendor.vendor.name}`);
        setPayVendorOpen(false); setPayAmount(''); setPayNotes('');
        fetchVendorDetail(selectedVendor.vendor.vendorId);
      } else { toast.error('Failed to record payment'); }
    } catch { toast.error('Failed to record payment'); }
    finally { setPaying(false); }
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const activeCount = vendors.filter(v => v.isActive).length;
  const withProductsCount = vendors.filter(v => v.productCount > 0).length;

  // Summary stats (from all fetched)
  const summaryStats = {
    total,
    active: filterActive === 'all' ? vendors.filter(v => v.isActive).length : (filterActive === 'active' ? total : 0),
    withProducts: withProductsCount
  };

  /* ─── Detail View ─── */
  if (selectedVendor) {
    const v = selectedVendor.vendor;
    const stats = selectedVendor.stats;

    return (
      <>
      <div className="space-y-4 animate-in fade-in duration-300">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSelectedVendor(null)} className="p-2 hover:bg-slate-800 rounded-xl transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-400" />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-black text-white truncate">{v.name}</h2>
            <p className="text-sm text-slate-400">{v.contactName || 'No contact person'}</p>
          </div>
          <div className="flex items-center gap-2">
            {isOwner && (
              <>
                <button onClick={() => handleOpenModal(v)} className="p-2 text-orange-400 hover:bg-orange-500/10 rounded-xl transition-colors">
                  <Edit2 className="w-5 h-5" />
                </button>
                <button onClick={() => { setDeletingVendor(v as any); setDeleteConfirmOpen(true); }}
                  className="p-2 text-red-400 hover:bg-red-500/10 rounded-xl transition-colors">
                  <Trash2 className="w-5 h-5" />
                </button>
              </>
            )}
            <span className={`text-xs px-2 py-1 rounded-full font-bold ${v.isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
              {v.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>

        {/* Vendor Info Card */}
        <div className="bg-slate-900/50 rounded-2xl border border-orange-500/20 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            {v.phone && (
              <div className="flex items-center gap-2 text-slate-300">
                <Phone className="w-3.5 h-3.5 text-orange-400" />
                <span>{v.phone}</span>
              </div>
            )}
            {v.email && (
              <div className="flex items-center gap-2 text-slate-300">
                <Mail className="w-3.5 h-3.5 text-orange-400" />
                <span className="truncate">{v.email}</span>
              </div>
            )}
            {(v.city || v.state) && (
              <div className="flex items-center gap-2 text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-orange-400" />
                <span>{[v.city, v.state].filter(Boolean).join(', ')}</span>
              </div>
            )}
            {v.gstNumber && (
              <div className="flex items-center gap-2 text-slate-300">
                <FileText className="w-3.5 h-3.5 text-orange-400" />
                <span>GST: {v.gstNumber}</span>
              </div>
            )}
            {v.paymentTerms && (
              <div className="flex items-center gap-2 text-slate-300 col-span-2">
                <IndianRupee className="w-3.5 h-3.5 text-orange-400" />
                <span>Terms: {v.paymentTerms}</span>
              </div>
            )}
          </div>
          {v.address && (
            <p className="text-xs text-slate-500 border-t border-slate-800 pt-2">{v.address}{v.pincode ? ` - ${v.pincode}` : ''}</p>
          )}
          {v.notes && (
            <p className="text-xs text-slate-500 italic">{v.notes}</p>
          )}
        </div>

        {/* Stats Row */}
        {(() => {
          const totalStock = selectedVendor.products.reduce((s, p) => s + (parseFloat(String(p.totalStock)) || 0), 0);
          const stockValue = selectedVendor.products.reduce((s, p) => s + (parseFloat(String(p.totalStock)) || 0) * (parseFloat(String(p.costPrice)) || 0), 0);
          return (
            <div className="grid grid-cols-4 gap-2">
              <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
                <p className="text-lg font-black text-white">{totalStock}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">Total Stock</p>
              </div>
              <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
                <p className="text-lg font-black text-white">{new Set(selectedVendor.orders.map(o => String(o.orderDate).slice(0, 10))).size}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">Orders</p>
              </div>
              <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
                <p className="text-lg font-black text-emerald-400">
                  {stats.lastOrderDate ? new Date(stats.lastOrderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '-'}
                </p>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">Last Order</p>
              </div>
              <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
                <p className="text-lg font-black text-emerald-400">₹{stockValue.toLocaleString('en-IN')}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">Stock Value</p>
              </div>
            </div>
          );
        })()}

        {/* Tabs: Inventory | Orders | Returns */}
        <div className="flex gap-1 bg-slate-800/50 rounded-xl p-1">
          {(['inventory', 'orders', 'returns'] as const).map(tab => (
            <button key={tab} onClick={() => setDetailTab(tab)}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${detailTab === tab ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'}`}>
              {tab === 'inventory' ? <span className="flex items-center justify-center gap-1.5"><Package className="w-3.5 h-3.5" /> Inventory</span>
                : tab === 'orders' ? <span className="flex items-center justify-center gap-1.5"><ShoppingCart className="w-3.5 h-3.5" /> Orders ({new Set(selectedVendor.orders.map(o => String(o.orderDate).slice(0, 10))).size})</span>
                : <span className="flex items-center justify-center gap-1.5"><RotateCcw className="w-3.5 h-3.5" /> Returns</span>}
            </button>
          ))}
        </div>

        {/* ─── Inventory Tab ─── */}
        {detailTab === 'inventory' && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-500">{selectedVendor.products.length} products</span>
              <div className="flex items-center gap-2">
                <button onClick={() => {
                  const items: Record<string, { checked: boolean; quantity: string }> = {};
                  for (const p of selectedVendor.products) {
                    if ((parseFloat(String(p.totalStock)) || 0) > 0) items[p.productId] = { checked: false, quantity: '' };
                  }
                  setReturnItems(items);
                  setBulkReturnStoreId(currentUser?.storeId || '');
                  setBulkReturnReason('Expired - vendor return');
                  setBulkReturnOpen(true);
                }}
                  className="flex items-center gap-1 text-xs font-bold text-red-400 hover:text-red-300 px-2 py-1 rounded-lg hover:bg-red-500/10 transition-colors">
                  <RotateCcw className="w-3.5 h-3.5" /> Return
                </button>
                <button onClick={() => { setAddProductForm({ name: '', category: selectedVendor.products[0]?.category || '', brand: selectedVendor.products[0]?.brand || '', sku: '', unit: 'piece', mrp: '', sellingPrice: '', costPrice: '' }); setAddProductOpen(true); }}
                  className="flex items-center gap-1 text-xs font-bold text-orange-400 hover:text-orange-300 px-2 py-1 rounded-lg hover:bg-orange-500/10 transition-colors">
                  <Plus className="w-3.5 h-3.5" /> Add Product
                </button>
              </div>
            </div>
            {selectedVendor.products.length === 0 ? (
              <p className="text-center text-slate-500 py-6 text-sm bg-slate-800/30 rounded-xl border border-slate-700/30">No products linked to this vendor</p>
            ) : (
              <div className="space-y-2">
                {[...selectedVendor.products].sort((a, b) => (parseFloat(String(b.totalStock)) || 0) - (parseFloat(String(a.totalStock)) || 0)).map(p => {
                  const stock = parseFloat(String(p.totalStock)) || 0;
                  const reorder = parseFloat(String(p.reorderLevel)) || 5;
                  const lowStock = stock <= reorder;
                  const isExpanded = expandedProducts.has(p.productId);
                  const storeInv = (selectedVendor.inventory || {})[p.productId] || [];

                  return (
                    <div key={p.productId} className="bg-slate-800/50 rounded-xl border border-slate-700/30 overflow-hidden">
                      {/* Product header — single line */}
                      <div className="px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                            <h4 className="text-sm font-bold text-white truncate shrink-0">{p.name}</h4>
                            {!p.isActive && <span className="text-[9px] text-red-400 bg-red-500/10 px-1 py-0.5 rounded font-bold shrink-0">OFF</span>}
                            <span className="text-[10px] text-slate-500 truncate">{[p.category, p.brand, p.sku].filter(Boolean).join(' · ')}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-3">
                            {/* Stock badge */}
                            <button onClick={() => setExpandedProducts(prev => { const n = new Set(prev); n.has(p.productId) ? n.delete(p.productId) : n.add(p.productId); return n; })}
                              className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg font-bold ${lowStock ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'}`}>
                              <BarChart3 className="w-3 h-3" />
                              {stock} {p.unit || 'pc'}
                              {isExpanded ? <ChevronUp className="w-3 h-3 ml-0.5" /> : <ChevronDown className="w-3 h-3 ml-0.5" />}
                            </button>
                            <span className="text-sm font-black text-emerald-400">₹{parseFloat(String(p.sellingPrice)).toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      </div>

                      {/* Per-store breakdown (expanded) */}
                      {isExpanded && (
                        <div className="border-t border-slate-700/30 bg-slate-900/30 px-4 py-2 space-y-1.5">
                          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Stock by Store</p>
                          {storeInv.length === 0 ? (
                            <p className="text-xs text-slate-500">No inventory records</p>
                          ) : storeInv.map(inv => (
                            <div key={inv.storeId} className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-1.5 text-slate-300">
                                <StoreIcon className="w-3 h-3 text-orange-400" />
                                {inv.storeName}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button onClick={() => { setAdjustingStock({ productId: p.productId, productName: p.name, storeId: inv.storeId, storeName: inv.storeName, currentStock: parseFloat(String(inv.currentStock)) || 0, unit: p.unit || 'piece' }); setAdjustmentValue(-1); setAdjustmentReason(''); }}
                                  className="w-6 h-6 flex items-center justify-center rounded-md bg-red-500/10 text-red-400 hover:bg-red-500/20">
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className={`font-bold min-w-[40px] text-center ${(parseFloat(String(inv.currentStock)) || 0) <= (parseFloat(String(inv.reorderLevel)) || 5) ? 'text-amber-400' : 'text-white'}`}>
                                  {parseFloat(String(inv.currentStock)) || 0}
                                </span>
                                <button onClick={() => { setAdjustingStock({ productId: p.productId, productName: p.name, storeId: inv.storeId, storeName: inv.storeName, currentStock: parseFloat(String(inv.currentStock)) || 0, unit: p.unit || 'piece' }); setAdjustmentValue(1); setAdjustmentReason(''); }}
                                  className="w-6 h-6 flex items-center justify-center rounded-md bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20">
                                  <PlusCircle className="w-3 h-3" />
                                </button>
                                <span className="text-slate-500 w-8">{p.unit || 'pc'}</span>
                              </div>
                            </div>
                          ))}
                          {lowStock && <p className="text-[10px] text-amber-400 flex items-center gap-1 mt-1"><AlertCircle className="w-3 h-3" /> Low stock — reorder level: {reorder}</p>}
                          {/* Return history */}
                          {((selectedVendor as any).returns?.[p.productId] || []).length > 0 && (
                            <div className="mt-2 pt-2 border-t border-slate-700/30">
                              <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold mb-1">Returns</p>
                              {((selectedVendor as any).returns[p.productId] as any[]).map((r: any, i: number) => (
                                <div key={i} className="flex items-center justify-between text-[10px] text-slate-500 py-0.5">
                                  <span><span className="text-red-400 font-semibold">-{r.quantity}</span> {r.notes && <span className="italic">({r.notes})</span>}</span>
                                  <span>{r.returnedBy && <span className="text-slate-400">{r.returnedBy}</span>}{r.returnedBy && r.createdAt && ' · '}{r.createdAt && new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ─── Orders Tab ─── */}
        {detailTab === 'orders' && (() => {
          // Group orders by date
          const grouped: Record<string, typeof selectedVendor.orders> = {};
          for (const o of selectedVendor.orders) {
            const dateKey = String(o.orderDate).slice(0, 10);
            if (!grouped[dateKey]) grouped[dateKey] = [];
            grouped[dateKey].push(o);
          }
          const dateKeys = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

          // Calculate returns total
          const allReturns = Object.values((selectedVendor as any).returns || {}).flat() as any[];
          const returnsTotal = allReturns.reduce((s: number, r: any) => s + ((r.quantity || 0) * 0), 0); // returns don't have cost — estimate from orders
          // Use cost price from products for return value estimation
          const productCostMap = new Map(selectedVendor.products.map(p => [p.productId, parseFloat(String(p.costPrice)) || 0]));
          const returnsValue = Object.entries((selectedVendor as any).returns || {}).reduce((s: number, [pid, returns]: [string, any]) => {
            const cost = productCostMap.get(pid) || 0;
            return s + (returns as any[]).reduce((rs: number, r: any) => rs + (r.quantity || 0) * cost, 0);
          }, 0);

          const totalOrdered = parseFloat(String(selectedVendor.stats.totalAmount)) || 0;
          const totalPaid = selectedVendor.totalPaid || 0;
          const totalOwed = totalOrdered - returnsValue;
          const balance = totalOwed - totalPaid;
          const payments = selectedVendor.payments || [];

          return (
            <div className="space-y-3">
              {/* Action buttons */}
              <div className="flex items-center justify-end gap-2">
                <button onClick={() => { setPayAmount(''); setPayNotes(''); setPayVendorOpen(true); }}
                  className="flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 transition-colors">
                  <IndianRupee className="w-3.5 h-3.5" /> Pay Vendor
                </button>
                <button onClick={() => {
                  const items: Record<string, { checked: boolean; quantity: string; unitPrice: string }> = {};
                  for (const p of selectedVendor.products) {
                    items[p.productId] = { checked: false, quantity: '', unitPrice: String(p.costPrice || p.sellingPrice || '') };
                  }
                  setOrderItems(items);
                  setOrderStoreId(currentUser?.storeId || '');
                  setReceiveOrderOpen(true);
                }}
                  className="flex items-center gap-1 text-xs font-bold text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors">
                  <Plus className="w-3.5 h-3.5" /> Receive Order
                </button>
              </div>

              {/* ─── Money Tally ─── */}
              <div className="bg-slate-900/50 rounded-2xl border border-orange-500/20 p-4 space-y-2">
                <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Money Tally</p>
                {/* Per-date order lines */}
                {dateKeys.map(dateKey => {
                  const items = grouped[dateKey];
                  const dateTotal = items.reduce((s, o) => s + (parseFloat(String(o.totalAmount)) || 0), 0);
                  return (
                    <div key={dateKey} className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{new Date(dateKey).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} <span className="text-slate-500">({items.length} item{items.length !== 1 ? 's' : ''})</span></span>
                      <span className="text-white font-bold">₹{dateTotal.toLocaleString('en-IN')}</span>
                    </div>
                  );
                })}
                {/* Returns line */}
                {returnsValue > 0 && (
                  <div className="flex items-center justify-between text-xs border-t border-slate-700/30 pt-1.5">
                    <span className="text-red-400">Returns ({allReturns.length} item{allReturns.length !== 1 ? 's' : ''})</span>
                    <span className="text-red-400 font-bold">-₹{returnsValue.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {/* Totals */}
                <div className="border-t border-slate-700/30 pt-1.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white font-bold">Total Owed</span>
                    <span className="text-white font-black">₹{totalOwed.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-400">Paid</span>
                    <span className="text-emerald-400 font-bold">₹{totalPaid.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className={`font-bold ${balance > 0 ? 'text-red-400' : 'text-emerald-400'}`}>Balance</span>
                    <span className={`font-black ${balance > 0 ? 'text-red-400' : 'text-emerald-400'}`}>₹{balance.toLocaleString('en-IN')}</span>
                  </div>
                </div>
                {/* Payment history inline */}
                {payments.length > 0 && (
                  <div className="border-t border-slate-700/30 pt-1.5">
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider font-bold mb-1">Payments</p>
                    {payments.map(p => (
                      <div key={p.id} className="flex items-center justify-between text-[10px] text-slate-500 py-0.5">
                        <span className="text-emerald-400 font-semibold">₹{p.amount.toLocaleString('en-IN')}</span>
                        <span>{new Date(p.date || p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ─── Collapsible Order Groups ─── */}
              {dateKeys.length === 0 ? (
                <p className="text-center text-slate-500 py-6 text-sm bg-slate-800/30 rounded-xl border border-slate-700/30">No orders from this vendor yet</p>
              ) : (
                <div className="space-y-2">
                  {dateKeys.map(dateKey => {
                    const items = grouped[dateKey];
                    const dateTotal = items.reduce((s, o) => s + (parseFloat(String(o.totalAmount)) || 0), 0);
                    const isExpanded = expandedOrderDates.has(dateKey);
                    return (
                      <div key={dateKey} className="bg-slate-800/50 rounded-xl border border-slate-700/30 overflow-hidden">
                        <button onClick={() => setExpandedOrderDates(prev => { const n = new Set(prev); n.has(dateKey) ? n.delete(dateKey) : n.add(dateKey); return n; })}
                          className="w-full px-4 py-2.5 bg-slate-800/80 flex items-center justify-between text-left">
                          <div className="flex items-center gap-2">
                            {isExpanded ? <ChevronDown className="w-4 h-4 text-orange-400" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                            <span className="text-sm font-bold text-white">
                              {new Date(dateKey).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-slate-400">{items.length} item{items.length !== 1 ? 's' : ''}</span>
                            <span className="font-bold text-emerald-400">₹{dateTotal.toLocaleString('en-IN')}</span>
                          </div>
                        </button>
                        {isExpanded && (
                          <>
                            {(() => {
                              const receiver = (items[0] as any)?.receivedBy;
                              const time = items[0]?.createdAt ? new Date(items[0].createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
                              return receiver || time ? (
                                <p className="text-[10px] text-slate-500 px-4 pb-1">
                                  {receiver && <span>Received by <span className="text-slate-400 font-semibold">{receiver}</span></span>}
                                  {receiver && time && <span> · </span>}
                                  {time && <span>{time}</span>}
                                </p>
                              ) : null;
                            })()}
                            <div className="divide-y divide-slate-700/20 border-t border-slate-700/30">
                              {items.map(o => (
                                <div key={o.orderId} className="px-4 py-2 flex items-center justify-between text-sm">
                                  <div className="min-w-0 flex-1">
                                    <span className="text-white font-semibold">{o.productName}</span>
                                    <span className="text-slate-500 text-xs ml-2">×{o.quantity} @ ₹{parseFloat(String(o.unitPrice)).toLocaleString('en-IN')}</span>
                                    {o.storeName && <span className="text-orange-400/60 text-xs ml-2">{o.storeName}</span>}
                                  </div>
                                  <span className="text-emerald-400 font-bold shrink-0 ml-2">₹{parseFloat(String(o.totalAmount)).toLocaleString('en-IN')}</span>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </div>

        {/* ─── Returns Tab ─── */}
        {detailTab === 'returns' && (() => {
          // Flatten returns from all products, add product name
          const productMap = new Map(selectedVendor.products.map(p => [p.productId, p.name]));
          const allReturns: Array<{ productName: string; quantity: number; notes: string; returnedBy: string; createdAt: string }> = [];
          for (const [productId, returns] of Object.entries((selectedVendor as any).returns || {})) {
            for (const r of returns as any[]) {
              allReturns.push({ productName: productMap.get(productId) || 'Unknown', ...r });
            }
          }
          allReturns.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

          // Group by date
          const grouped: Record<string, typeof allReturns> = {};
          for (const r of allReturns) {
            const dateKey = new Date(r.createdAt).toISOString().slice(0, 10);
            if (!grouped[dateKey]) grouped[dateKey] = [];
            grouped[dateKey].push(r);
          }
          const dateKeys = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

          return (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-slate-500">{allReturns.length} return{allReturns.length !== 1 ? 's' : ''} across {dateKeys.length} date{dateKeys.length !== 1 ? 's' : ''}</span>
              </div>
              {dateKeys.length === 0 ? (
                <p className="text-center text-slate-500 py-6 text-sm bg-slate-800/30 rounded-xl border border-slate-700/30">No returns recorded for this vendor</p>
              ) : (
                <div className="space-y-3">
                  {dateKeys.map(dateKey => {
                    const items = grouped[dateKey];
                    const totalQty = items.reduce((s, r) => s + (r.quantity || 0), 0);
                    return (
                      <div key={dateKey} className="bg-slate-800/50 rounded-xl border border-slate-700/30 overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-800/80 border-b border-slate-700/30 flex items-center justify-between">
                          <span className="text-sm font-bold text-white">
                            {new Date(dateKey).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-slate-400">{items.length} item{items.length !== 1 ? 's' : ''}</span>
                            <span className="font-bold text-red-400">-{totalQty} units</span>
                          </div>
                        </div>
                        <div className="divide-y divide-slate-700/20">
                          {items.map((r, i) => (
                            <div key={i} className="px-4 py-2 text-sm">
                              <div className="flex items-center justify-between">
                                <span className="text-white font-semibold">{r.productName}</span>
                                <span className="text-red-400 font-bold">-{r.quantity}</span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                                {r.notes && <span className="italic">{r.notes}</span>}
                                {r.returnedBy && <span>by <span className="text-slate-400">{r.returnedBy}</span></span>}
                                {r.createdAt && <span>{new Date(r.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

      {/* ─── Pay Vendor Modal ─── */}
      {payVendorOpen && selectedVendor && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-500/10"><IndianRupee className="w-6 h-6 text-amber-400" /></div>
              <div>
                <h3 className="text-lg font-black text-white">Pay Vendor</h3>
                <p className="text-sm text-slate-400">{selectedVendor.vendor.name}</p>
              </div>
            </div>
            {(() => {
              const totalOrdered = parseFloat(String(selectedVendor.stats.totalAmount)) || 0;
              const totalPaid = selectedVendor.totalPaid || 0;
              const balance = totalOrdered - totalPaid;
              return balance > 0 ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-center">
                  <p className="text-xs text-red-400/70">Outstanding Balance</p>
                  <p className="text-lg font-black text-red-400">₹{balance.toLocaleString('en-IN')}</p>
                </div>
              ) : null;
            })()}
            <div>
              <label className="text-xs text-slate-400 block mb-1">Amount *</label>
              <input type="number" autoFocus value={payAmount} onChange={e => setPayAmount(e.target.value)}
                placeholder="Enter payment amount"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white text-sm focus:border-amber-500 outline-none" />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Notes (optional)</label>
              <input type="text" value={payNotes} onChange={e => setPayNotes(e.target.value)}
                placeholder="e.g. Partial payment, Cash"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-amber-500 outline-none" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setPayVendorOpen(false)} className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700">Cancel</button>
              <button onClick={handlePayVendor} disabled={paying || !payAmount}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-amber-600 rounded-xl hover:bg-amber-500 disabled:opacity-50 flex items-center justify-center gap-2">
                {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <IndianRupee className="w-4 h-4" />}
                {paying ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Add/Edit Modal (also available in detail view) ─── */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-slate-900 border border-slate-700/50 rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-900 flex items-center justify-between p-4 border-b border-slate-700/50 z-10">
              <h3 className="text-lg font-black text-white">
                {editingVendor ? 'Edit Vendor' : 'Add Vendor'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-xl">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Name *</label>
                <input type="text" value={formData.name} onChange={e => setFormData(f => ({ ...f, name: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" placeholder="Vendor name" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Contact Person</label>
                <input type="text" value={formData.contactName} onChange={e => setFormData(f => ({ ...f, contactName: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" placeholder="Contact person name" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Phone</label>
                  <input type="tel" value={formData.phone} onChange={e => setFormData(f => ({ ...f, phone: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" placeholder="Phone number" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Email</label>
                  <input type="email" value={formData.email} onChange={e => setFormData(f => ({ ...f, email: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" placeholder="Email address" />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Address</label>
                <textarea value={formData.address} onChange={e => setFormData(f => ({ ...f, address: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500 resize-none" rows={2} placeholder="Street address" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">City</label>
                  <input type="text" value={formData.city} onChange={e => setFormData(f => ({ ...f, city: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">State</label>
                  <input type="text" value={formData.state} onChange={e => setFormData(f => ({ ...f, state: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pincode</label>
                  <input type="text" value={formData.pincode} onChange={e => setFormData(f => ({ ...f, pincode: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">GST Number</label>
                  <input type="text" value={formData.gstNumber} onChange={e => setFormData(f => ({ ...f, gstNumber: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" placeholder="GSTIN" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Payment Terms</label>
                  <input type="text" value={formData.paymentTerms} onChange={e => setFormData(f => ({ ...f, paymentTerms: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500" placeholder="e.g., Net 30" />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notes</label>
                <textarea value={formData.notes} onChange={e => setFormData(f => ({ ...f, notes: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500 resize-none" rows={2} placeholder="Internal notes..." />
              </div>
            </div>
            <div className="sticky bottom-0 bg-slate-900 p-4 border-t border-slate-700/50 flex gap-3">
              <button onClick={() => setIsModalOpen(false)} className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700 transition-colors">Cancel</button>
              <button onClick={handleSave} disabled={saving}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-orange-600 rounded-xl hover:bg-orange-500 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Receive Order Modal ─── */}
      {receiveOrderOpen && selectedVendor && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-slate-900 border border-slate-700/50 rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-900 p-4 border-b border-slate-700/50 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-white">Receive Order</h3>
                  <p className="text-xs text-slate-400">{selectedVendor.vendor.name}</p>
                </div>
                <button onClick={() => setReceiveOrderOpen(false)} className="p-1 hover:bg-slate-800 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            <div className="px-4 pt-3 pb-1">
              <label className="text-xs text-slate-400 block mb-1">Receiving Store *</label>
              <select value={orderStoreId} onChange={e => setOrderStoreId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-emerald-500 outline-none">
                <option value="">Select Store</option>
                {(stores || []).filter(s => s.isActive).map(s => <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.storeName || s.name}</option>)}
              </select>
            </div>
            <div className="p-4 space-y-1">
              {selectedVendor.products.length === 0 ? (
                <p className="text-center text-slate-500 py-6 text-sm">No products to order. Add products first.</p>
              ) : (
                selectedVendor.products.map(p => {
                  const item = orderItems[p.productId] || { checked: false, quantity: '', unitPrice: String(p.costPrice || p.sellingPrice || '') };
                  return (
                    <div key={p.productId} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${item.checked ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-slate-800/30 border border-transparent'}`}>
                      <input type="checkbox" checked={item.checked}
                        onChange={e => setOrderItems(prev => ({ ...prev, [p.productId]: { ...item, checked: e.target.checked } }))}
                        className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-emerald-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white font-semibold truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-500">{[p.category, p.brand, p.sku].filter(Boolean).join(' · ')}</p>
                      </div>
                      {item.checked && (
                        <div className="flex items-center gap-2 shrink-0">
                          <input type="number" value={item.quantity} onChange={e => setOrderItems(prev => ({ ...prev, [p.productId]: { ...item, quantity: e.target.value } }))}
                            placeholder="Qty" min="1"
                            className="w-16 bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-2 text-white text-xs text-center focus:border-emerald-500 outline-none" />
                          <span className="text-[10px] text-slate-500">@</span>
                          <input type="number" value={item.unitPrice} onChange={e => setOrderItems(prev => ({ ...prev, [p.productId]: { ...item, unitPrice: e.target.value } }))}
                            placeholder="₹" className="w-16 bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-2 text-white text-xs text-center focus:border-emerald-500 outline-none" />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <div className="sticky bottom-0 bg-slate-900 p-4 border-t border-slate-700/50">
              {(() => {
                const selected = Object.entries(orderItems).filter(([, v]) => v.checked && parseFloat(v.quantity) > 0);
                const total = selected.reduce((s, [, v]) => s + (parseFloat(v.quantity) || 0) * (parseFloat(v.unitPrice) || 0), 0);
                return (
                  <button onClick={handleReceiveOrder} disabled={receivingOrder || selected.length === 0 || !orderStoreId}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2 transition-colors">
                    {receivingOrder ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    {receivingOrder ? 'Receiving...' : `Receive ${selected.length} item${selected.length !== 1 ? 's' : ''}${total > 0 ? ` · ₹${total.toLocaleString('en-IN')}` : ''}`}
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ─── Stock Adjustment Modal ─── */}
      {adjustingStock && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">Adjust Stock</h3>
              <button onClick={() => setAdjustingStock(null)} className="p-1 hover:bg-slate-800 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-3 text-sm space-y-1">
              <p className="text-white font-bold">{adjustingStock.productName}</p>
              <p className="text-slate-400 flex items-center gap-1"><StoreIcon className="w-3 h-3 text-orange-400" /> {adjustingStock.storeName}</p>
              <p className="text-slate-400">Current: <span className="text-white font-bold">{adjustingStock.currentStock} {adjustingStock.unit}</span></p>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-2">Adjustment</label>
              <div className="flex items-center gap-2">
                {[-10, -1].map(n => (
                  <button key={n} onClick={() => setAdjustmentValue(prev => prev + n)}
                    className="px-3 py-2 rounded-lg bg-red-500/10 text-red-400 font-bold text-sm hover:bg-red-500/20">{n}</button>
                ))}
                <input type="number" value={adjustmentValue} onChange={e => setAdjustmentValue(parseInt(e.target.value) || 0)}
                  className="w-20 bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-white text-center text-sm font-bold focus:border-orange-500 outline-none" />
                {[1, 10].map(n => (
                  <button key={n} onClick={() => setAdjustmentValue(prev => prev + n)}
                    className="px-3 py-2 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold text-sm hover:bg-emerald-500/20">+{n}</button>
                ))}
              </div>
              {adjustmentValue !== 0 && (
                <p className="text-xs mt-2 text-slate-400">New stock: <span className={`font-bold ${adjustmentValue > 0 ? 'text-emerald-400' : 'text-red-400'}`}>{Math.max(0, adjustingStock.currentStock + adjustmentValue)} {adjustingStock.unit}</span></p>
              )}
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Reason (optional)</label>
              <input type="text" value={adjustmentReason} onChange={e => setAdjustmentReason(e.target.value)}
                placeholder="e.g. Received shipment, Damaged goods"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-orange-500 outline-none" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setAdjustingStock(null)} className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700">Cancel</button>
              <button onClick={handleAdjustStock} disabled={adjustmentValue === 0 || adjustingSaving}
                className={`flex-1 py-2.5 text-sm font-bold text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 ${adjustmentValue > 0 ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-red-600 hover:bg-red-500'}`}>
                {adjustingSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {adjustingSaving ? 'Saving...' : adjustmentValue > 0 ? 'Add Stock' : 'Remove Stock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Return to Vendor Modal ─── */}
      {returningProduct && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-red-500/10"><RotateCcw className="w-6 h-6 text-red-400" /></div>
              <div>
                <h3 className="text-lg font-black text-white">Return to Vendor</h3>
                <p className="text-sm text-slate-400">{returningProduct.name}</p>
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-3 space-y-1 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Total Stock</span>
                <span className="text-white font-bold">{parseFloat(String(returningProduct.totalStock)) || 0} {returningProduct.unit || 'piece'}</span>
              </div>
            </div>
            {((selectedVendor?.inventory || {})[returningProduct.productId] || []).length > 1 && (
              <div>
                <label className="text-xs text-slate-400 block mb-1">Return From Store</label>
                <select value={returnStoreId} onChange={e => setReturnStoreId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none">
                  {((selectedVendor?.inventory || {})[returningProduct.productId] || []).map(inv => (
                    <option key={inv.storeId} value={inv.storeId}>{inv.storeName} ({parseFloat(String(inv.currentStock)) || 0} in stock)</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="text-xs text-slate-400 block mb-1">Return Quantity</label>
              <input type="number" autoFocus value={returnQty} onChange={e => setReturnQty(e.target.value)}
                min="1" placeholder="Enter quantity"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none" />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Reason</label>
              <input type="text" value={returnReason} onChange={e => setReturnReason(e.target.value)}
                placeholder="e.g. Expired, Damaged"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setReturningProduct(null)} className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700">Cancel</button>
              <button onClick={handleReturn} disabled={returning || !returnQty || !returnStoreId}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-500 disabled:opacity-50 flex items-center justify-center gap-2">
                {returning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                {returning ? 'Returning...' : 'Return Items'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Bulk Return Modal ─── */}
      {bulkReturnOpen && selectedVendor && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-slate-900 border border-slate-700/50 rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-900 p-4 border-b border-slate-700/50 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-white">Return to Vendor</h3>
                  <p className="text-xs text-slate-400">{selectedVendor.vendor.name}</p>
                </div>
                <button onClick={() => setBulkReturnOpen(false)} className="p-1 hover:bg-slate-800 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            <div className="px-4 pt-3 pb-1">
              <label className="text-xs text-slate-400 block mb-1">Return From Store *</label>
              <select value={bulkReturnStoreId} onChange={e => setBulkReturnStoreId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none">
                <option value="">Select Store</option>
                {(stores || []).filter(s => s.isActive).map(s => <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.storeName || s.name}</option>)}
              </select>
            </div>
            <div className="p-4 space-y-1">
              {(() => {
                const inv = selectedVendor.inventory || {};
                const productsWithStock = selectedVendor.products
                  .map(p => {
                    const storeStock = bulkReturnStoreId
                      ? parseFloat(String((inv[p.productId] || []).find(i => i.storeId === bulkReturnStoreId)?.currentStock)) || 0
                      : parseFloat(String(p.totalStock)) || 0;
                    return { ...p, storeStock };
                  })
                  .filter(p => p.storeStock > 0)
                  .sort((a, b) => b.storeStock - a.storeStock);
                return !bulkReturnStoreId ? (
                  <p className="text-center text-slate-500 py-6 text-sm">Select a store first</p>
                ) : productsWithStock.length === 0 ? (
                  <p className="text-center text-slate-500 py-6 text-sm">No products with stock in this store</p>
                ) : (
                  productsWithStock.map(p => {
                    const item = returnItems[p.productId] || { checked: false, quantity: '' };
                    return (
                      <div key={p.productId} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${item.checked ? 'bg-red-500/10 border border-red-500/20' : 'bg-slate-800/30 border border-transparent'}`}>
                        <input type="checkbox" checked={item.checked}
                          onChange={e => setReturnItems(prev => ({ ...prev, [p.productId]: { ...item, checked: e.target.checked } }))}
                          className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-red-600 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white font-semibold truncate">{p.name}</p>
                          <p className="text-[10px] text-slate-500">{[p.category, p.brand].filter(Boolean).join(' · ')} · Stock: {p.storeStock}</p>
                        </div>
                        {item.checked && (
                          <input type="number" value={item.quantity} onChange={e => setReturnItems(prev => ({ ...prev, [p.productId]: { ...item, quantity: e.target.value } }))}
                            placeholder="Qty" min="1" max={p.storeStock}
                            className="w-16 bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-2 text-white text-xs text-center focus:border-red-500 outline-none shrink-0" />
                        )}
                      </div>
                    );
                  })
                );
              })()}
            </div>
            <div className="px-4 pb-2">
              <label className="text-xs text-slate-400 block mb-1">Reason</label>
              <input type="text" value={bulkReturnReason} onChange={e => setBulkReturnReason(e.target.value)}
                placeholder="e.g. Expired, Damaged"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-red-500 outline-none" />
            </div>
            <div className="sticky bottom-0 bg-slate-900 p-4 border-t border-slate-700/50">
              {(() => {
                const selected = Object.entries(returnItems).filter(([, v]) => v.checked && parseFloat(v.quantity) > 0);
                return (
                  <button onClick={handleBulkReturn} disabled={bulkReturning || selected.length === 0 || !bulkReturnStoreId}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2 transition-colors">
                    {bulkReturning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                    {bulkReturning ? 'Returning...' : `Return ${selected.length} item${selected.length !== 1 ? 's' : ''}`}
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ─── Add Product Modal ─── */}
      {addProductOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-slate-900 border border-slate-700/50 rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">Add Product</h3>
              <button onClick={() => setAddProductOpen(false)} className="p-1 hover:bg-slate-800 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {[
              { key: 'name', label: 'Product Name *', placeholder: 'e.g. R Berry Mango Juice' },
              { key: 'category', label: 'Category', placeholder: 'e.g. Beverage' },
              { key: 'brand', label: 'Brand', placeholder: 'e.g. R Berry' },
              { key: 'sku', label: 'SKU', placeholder: 'e.g. RBMJ' },
            ].map(f => (
              <div key={f.key}>
                <label className="text-xs text-slate-400 block mb-1">{f.label}</label>
                <input type="text" value={(addProductForm as any)[f.key]} onChange={e => setAddProductForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.placeholder} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-orange-500 outline-none" />
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'mrp', label: 'MRP *' },
                { key: 'sellingPrice', label: 'Selling Price *' },
                { key: 'costPrice', label: 'Cost Price' },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-xs text-slate-400 block mb-1">{f.label}</label>
                  <input type="number" value={(addProductForm as any)[f.key]} onChange={e => setAddProductForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder="₹" className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-orange-500 outline-none" />
                </div>
              ))}
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setAddProductOpen(false)} className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700">Cancel</button>
              <button onClick={handleAddProduct} disabled={addingProduct || !addProductForm.name || !addProductForm.mrp || !addProductForm.sellingPrice}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-orange-600 rounded-xl hover:bg-orange-500 disabled:opacity-50 flex items-center justify-center gap-2">
                {addingProduct ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {addingProduct ? 'Adding...' : 'Add Product'}
              </button>
            </div>
          </div>
        </div>
      )}
      </>
    );
  }

  /* ─── List View ─── */
  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 hover:bg-slate-800 rounded-xl transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-400" />
          </button>
        )}
        <div className="flex-1">
          <h2 className="text-xl font-black text-white">Vendors</h2>
          <p className="text-sm text-slate-400">Supplier directory</p>
        </div>
        {isOwner && (
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-1.5 px-3 py-2 bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Vendor
          </button>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-gradient-to-br from-orange-600/20 to-orange-900/30 rounded-xl p-3 border border-orange-500/20">
          <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300/70">Total</p>
          <p className="text-xl font-black text-white">{total}</p>
        </div>
        <div className="bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-xl p-3 border border-emerald-500/20">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/70">Active</p>
          <p className="text-xl font-black text-white">{activeCount}</p>
        </div>
        <div className="bg-gradient-to-br from-violet-600/20 to-violet-900/30 rounded-xl p-3 border border-violet-500/20">
          <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300/70">With Products</p>
          <p className="text-xl font-black text-white">{withProductsCount}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          placeholder="Search vendors..."
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500/50"
        />
        {searchInput && (
          <button onClick={() => setSearchInput('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex gap-2">
        {(['all', 'active', 'inactive'] as const).map(f => (
          <button
            key={f}
            onClick={() => { setFilterActive(f); setPage(0); }}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all capitalize ${
              filterActive === f
                ? 'bg-orange-600 text-white'
                : 'bg-slate-800/50 text-slate-400 hover:text-white border border-slate-700/50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Vendor List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 text-orange-400 animate-spin" />
        </div>
      ) : vendors.length === 0 ? (
        <div className="text-center py-16">
          <Truck className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 font-medium">No vendors found</p>
          <p className="text-sm text-slate-500 mt-1">Add your first vendor to get started</p>
        </div>
      ) : (
        <div className="space-y-2">
          {vendors.map(vendor => (
            <button
              key={vendor.vendorId}
              onClick={() => fetchVendorDetail(vendor.vendorId)}
              className={`w-full text-left bg-slate-800/40 hover:bg-slate-800/70 rounded-xl px-4 py-3 border border-slate-700/30 hover:border-orange-500/30 transition-all ${
                !vendor.isActive ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-orange-500/10 flex-shrink-0">
                    <Truck className="w-4 h-4 text-orange-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-white truncate">{vendor.name}</h4>
                      {!vendor.isActive && (
                        <span className="text-[10px] text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded flex-shrink-0">Inactive</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {vendor.contactName && <span className="text-xs text-slate-400">{vendor.contactName}</span>}
                      {vendor.phone && <span className="text-xs text-slate-500">{vendor.phone}</span>}
                      {vendor.city && <span className="text-xs text-slate-500">{vendor.city}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {vendor.productCount > 0 && (
                    <span className="flex items-center gap-1 text-xs text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-full">
                      <Package className="w-3 h-3" />
                      {vendor.productCount}
                    </span>
                  )}
                  {vendor.totalOrdered > 0 && (
                    <span className="text-xs font-bold text-emerald-400">
                      ₹{parseFloat(String(vendor.totalOrdered)).toLocaleString('en-IN')}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-600" />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            disabled={page === 0}
            onClick={() => setPage(p => p - 1)}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <span className="text-xs text-slate-500">
            Page {page + 1} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages - 1}
            onClick={() => setPage(p => p + 1)}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ─── Add/Edit Modal ─── */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-slate-900 border border-slate-700/50 rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-900 flex items-center justify-between p-4 border-b border-slate-700/50 z-10">
              <h3 className="text-lg font-black text-white">
                {editingVendor ? 'Edit Vendor' : 'Add Vendor'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-800 rounded-xl">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {/* Name */}
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData(f => ({ ...f, name: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                  placeholder="Vendor name"
                />
              </div>

              {/* Contact Name */}
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Contact Person</label>
                <input
                  type="text"
                  value={formData.contactName}
                  onChange={e => setFormData(f => ({ ...f, contactName: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                  placeholder="Contact person name"
                />
              </div>

              {/* Phone + Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Phone</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={e => setFormData(f => ({ ...f, phone: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                    placeholder="Phone number"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData(f => ({ ...f, email: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                    placeholder="Email address"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Address</label>
                <textarea
                  value={formData.address}
                  onChange={e => setFormData(f => ({ ...f, address: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500 resize-none"
                  rows={2}
                  placeholder="Street address"
                />
              </div>

              {/* City + State + Pincode */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={e => setFormData(f => ({ ...f, city: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">State</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={e => setFormData(f => ({ ...f, state: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pincode</label>
                  <input
                    type="text"
                    value={formData.pincode}
                    onChange={e => setFormData(f => ({ ...f, pincode: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* GST + Payment Terms */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">GST Number</label>
                  <input
                    type="text"
                    value={formData.gstNumber}
                    onChange={e => setFormData(f => ({ ...f, gstNumber: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                    placeholder="GSTIN"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Payment Terms</label>
                  <input
                    type="text"
                    value={formData.paymentTerms}
                    onChange={e => setFormData(f => ({ ...f, paymentTerms: e.target.value }))}
                    className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500"
                    placeholder="e.g., Net 30"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={e => setFormData(f => ({ ...f, notes: e.target.value }))}
                  className="w-full mt-1 px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-orange-500 resize-none"
                  rows={2}
                  placeholder="Internal notes..."
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-slate-900 p-4 border-t border-slate-700/50 flex gap-3">
              <button
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-orange-600 rounded-xl hover:bg-orange-500 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Delete Confirm Modal ─── */}
      {deleteConfirmOpen && deletingVendor && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700/50 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-red-500/10">
                <AlertCircle className="w-6 h-6 text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Remove Vendor</h3>
                <p className="text-sm text-slate-400">{(deletingVendor.productCount > 0 || deletingVendor.totalOrdered > 0) ? 'Vendor will be deactivated' : 'This action cannot be undone'}</p>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              Are you sure you want to remove <span className="font-bold text-white">{deletingVendor.name}</span>?
              {(deletingVendor.productCount > 0 || deletingVendor.totalOrdered > 0) ? (
                <span className="block mt-1 text-amber-400">This vendor has orders/products and will be deactivated (not permanently deleted).</span>
              ) : (
                <span className="block mt-1 text-slate-500">This vendor has no orders and will be permanently removed.</span>
              )}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => { setDeleteConfirmOpen(false); setDeletingVendor(null); }}
                className="flex-1 py-2.5 text-sm font-bold text-slate-400 bg-slate-800 rounded-xl hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-500 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? 'Removing...' : (deletingVendor.productCount > 0 || deletingVendor.totalOrdered > 0) ? 'Deactivate' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {detailLoading && (
        <div className="fixed inset-0 bg-black/50 z-40 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-orange-400 animate-spin" />
        </div>
      )}
    </div>
  );
};
