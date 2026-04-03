import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Loader2, Search, Plus, Edit2, Trash2, X, Save,
  Phone, Mail, MapPin, Package, IndianRupee, Truck, Building2,
  ChevronLeft, ChevronRight, Calendar, FileText, Check, AlertCircle, ShoppingCart, Store as StoreIcon
} from 'lucide-react';
import type { Store } from '../types';
import { useToast } from '../src/contexts';

interface VendorDirectoryProps {
  businessId?: string;
  stores?: Store[];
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

interface VendorDetail {
  vendor: VendorRow;
  products: Array<{
    productId: string; name: string; category: string; brand: string;
    sku: string; sellingPrice: number; isActive: boolean;
  }>;
  orders: Array<{
    orderId: string; productId: string; productName: string;
    storeId: string; storeName: string; orderDate: string;
    quantity: number; unitPrice: number; totalAmount: number;
    notes: string; createdAt: string;
  }>;
  stats: { totalOrders: number; totalAmount: number; lastOrderDate: string | null };
}

const PAGE_SIZE = 20;

const emptyForm = {
  name: '', contactName: '', phone: '', email: '', address: '',
  city: '', state: '', pincode: '', gstNumber: '', paymentTerms: '', notes: ''
};

export const VendorDirectory: React.FC<VendorDirectoryProps> = ({ businessId, stores, onBack }) => {
  const toast = useToast();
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
  const [detailTab, setDetailTab] = useState<'products' | 'orders'>('products');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorRow | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Delete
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
        setDetailTab('products');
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
            <button onClick={() => handleOpenModal(v)} className="p-2 text-orange-400 hover:bg-orange-500/10 rounded-xl transition-colors">
              <Edit2 className="w-5 h-5" />
            </button>
            <button onClick={() => { setDeletingVendor(v as any); setDeleteConfirmOpen(true); }}
              className="p-2 text-red-400 hover:bg-red-500/10 rounded-xl transition-colors">
              <Trash2 className="w-5 h-5" />
            </button>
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
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
            <p className="text-lg font-black text-white">{selectedVendor.products.length}</p>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">Products</p>
          </div>
          <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
            <p className="text-lg font-black text-white">{stats.totalOrders}</p>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">Orders</p>
          </div>
          <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50">
            <p className="text-lg font-black text-emerald-400">
              {stats.lastOrderDate ? new Date(stats.lastOrderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '-'}
            </p>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">Last Order</p>
          </div>
        </div>

        {/* ─── Products Section ─── */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Package className="w-4 h-4 text-orange-400" />
            <h3 className="text-sm font-black text-white uppercase tracking-wider">Products ({selectedVendor.products.length})</h3>
          </div>
          {selectedVendor.products.length === 0 ? (
            <p className="text-center text-slate-500 py-6 text-sm bg-slate-800/30 rounded-xl border border-slate-700/30">No products linked to this vendor</p>
          ) : (
            <div className="space-y-2">
              {selectedVendor.products.map(p => (
                <div key={p.productId} className="bg-slate-800/50 rounded-xl px-4 py-3 border border-slate-700/30">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h4 className="text-sm font-bold text-white truncate">{p.name}</h4>
                        {!p.isActive && <span className="text-[9px] text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded font-bold shrink-0">INACTIVE</span>}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {p.category && <span className="text-[10px] text-slate-400">{p.category}</span>}
                        {p.category && p.brand && <span className="text-[10px] text-slate-600">·</span>}
                        {p.brand && <span className="text-[10px] text-orange-400/70">{p.brand}</span>}
                        {p.sku && <span className="text-[10px] font-mono bg-slate-700/50 text-slate-400 px-1.5 py-0.5 rounded">{p.sku}</span>}
                      </div>
                    </div>
                    <span className="text-sm font-black text-emerald-400 shrink-0 ml-3">₹{parseFloat(String(p.sellingPrice)).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ─── Orders Section ─── */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ShoppingCart className="w-4 h-4 text-orange-400" />
            <h3 className="text-sm font-black text-white uppercase tracking-wider">Orders ({selectedVendor.orders.length})</h3>
          </div>
          {selectedVendor.orders.length === 0 ? (
            <p className="text-center text-slate-500 py-6 text-sm bg-slate-800/30 rounded-xl border border-slate-700/30">No orders from this vendor yet</p>
          ) : (
            <div className="space-y-2">
              {selectedVendor.orders.map(o => (
                <div key={o.orderId} className="bg-slate-800/50 rounded-xl px-4 py-3 border border-slate-700/30">
                  <div className="flex items-center justify-between mb-1.5">
                    <h4 className="text-sm font-bold text-white truncate">{o.productName}</h4>
                    <span className="text-sm font-black text-emerald-400 shrink-0 ml-3">₹{parseFloat(String(o.totalAmount)).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="text-slate-400 bg-slate-700/50 px-2 py-0.5 rounded">
                      {new Date(o.orderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    <span className="text-slate-400">Qty: <span className="text-white font-bold">{o.quantity}</span></span>
                    <span className="text-slate-400">@ ₹{parseFloat(String(o.unitPrice)).toLocaleString('en-IN')}</span>
                    {o.storeName && (
                      <span className="text-orange-400/70 flex items-center gap-1">
                        <StoreIcon className="w-3 h-3" /> {o.storeName}
                      </span>
                    )}
                  </div>
                  {o.notes && <p className="text-[10px] text-slate-500 italic mt-1.5 border-t border-slate-700/30 pt-1.5">{o.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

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
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-1.5 px-3 py-2 bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold rounded-xl transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Vendor
        </button>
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
