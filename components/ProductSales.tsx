import React, { useState, useEffect, useMemo } from 'react';
import { formatCurrency } from '../constants';
import { Employee, Store } from '../types';
import { ArrowLeft, Search, ShoppingBag, ChevronLeft, ChevronRight, Filter, User, Building2, Package, Loader2, TrendingUp, BarChart3 } from 'lucide-react';

interface ProductSale {
  saleId: string;
  saleNumber: string;
  saleDate: string;
  customerName: string | null;
  customerPhone: string | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: string;
  status: string;
  storeId: string;
  storeName: string;
  soldByName: string | null;
  soldBy: string | null;
  items: Array<{ productName: string; quantity: number; unitPrice: number; totalAmount: number; productId: string }> | null;
}

interface ProductSalesProps {
  currentUser: Employee;
  stores: Store[];
  staff: Employee[];
  onBack: () => void;
}

export const ProductSales: React.FC<ProductSalesProps> = ({ currentUser, stores, staff, onBack }) => {
  const [activeTab, setActiveTab] = useState<'sales' | 'pnl'>('sales');
  const [sales, setSales] = useState<ProductSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [pnlData, setPnlData] = useState<any[]>([]);
  const [pnlLoading, setPnlLoading] = useState(false);
  const [filterStore, setFilterStore] = useState<string>('all');
  const [filterEmployee, setFilterEmployee] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const isOwner = (currentUser.role?.toLowerCase() === 'owner') || (currentUser.roles || []).map((r: string) => r.toLowerCase()).includes('owner');

  useEffect(() => {
    const fetchSales = async () => {
      setLoading(true);
      try {
        const [y, m] = selectedMonth.split('-').map(Number);
        const startDate = `${selectedMonth}-01`;
        const endDate = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
        const params = new URLSearchParams({
          businessId: currentUser.businessId || '',
          startDate,
          endDate,
          limit: '500'
        });
        if (!isOwner && currentUser.storeId) {
          params.set('storeId', currentUser.storeId);
        }
        const res = await fetch(`/api/product-sales?${params}`);
        if (res.ok) {
          const data = await res.json();
          setSales(data.map((s: any) => ({
            ...s,
            subtotal: parseFloat(s.subtotal) || 0,
            discountAmount: parseFloat(s.discountAmount) || 0,
            taxAmount: parseFloat(s.taxAmount) || 0,
            totalAmount: parseFloat(s.totalAmount) || 0,
            items: s.items?.map((i: any) => ({ ...i, quantity: parseFloat(i.quantity), unitPrice: parseFloat(i.unitPrice), totalAmount: parseFloat(i.totalAmount) })) || []
          })));
        }
      } catch { setSales([]); }
      setLoading(false);
    };
    fetchSales();
  }, [selectedMonth, currentUser.businessId, currentUser.storeId, isOwner]);

  // Fetch P&L data
  useEffect(() => {
    if (activeTab !== 'pnl') return;
    const fetchPnl = async () => {
      setPnlLoading(true);
      try {
        const params = new URLSearchParams({ businessId: currentUser.businessId || '', month: selectedMonth });
        if (filterStore !== 'all') params.set('storeId', filterStore);
        const res = await fetch(`/api/product-sales/summary?${params}`);
        if (res.ok) {
          const result = await res.json();
          setPnlData(result.data || []);
        }
      } catch { setPnlData([]); }
      setPnlLoading(false);
    };
    fetchPnl();
  }, [activeTab, selectedMonth, filterStore, currentUser.businessId]);

  // Get unique categories from items
  const categories = useMemo(() => {
    const cats = new Set<string>();
    sales.forEach(s => s.items?.forEach(i => {
      // Category is not in items, use product name prefix as proxy
      cats.add(i.productName.split(' ')[0] + ' ' + i.productName.split(' ')[1]);
    }));
    return Array.from(cats).sort();
  }, [sales]);

  // Get unique employees
  const employees = useMemo(() => {
    const emps = new Map<string, string>();
    sales.forEach(s => { if (s.soldBy && s.soldByName) emps.set(s.soldBy, s.soldByName); });
    return Array.from(emps.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [sales]);

  // Get unique stores
  const saleStores = useMemo(() => {
    const strs = new Map<string, string>();
    sales.forEach(s => strs.set(s.storeId, s.storeName));
    return Array.from(strs.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [sales]);

  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      if (filterStore !== 'all' && s.storeId !== filterStore) return false;
      if (filterEmployee !== 'all' && s.soldBy !== filterEmployee) return false;
      if (filterCategory !== 'all') {
        const hasProduct = s.items?.some(i => i.productName.toLowerCase().includes(filterCategory.toLowerCase()));
        if (!hasProduct) return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchName = s.customerName?.toLowerCase().includes(q);
        const matchProduct = s.items?.some(i => i.productName.toLowerCase().includes(q));
        const matchSeller = s.soldByName?.toLowerCase().includes(q);
        const matchStore = s.storeName.toLowerCase().includes(q);
        if (!matchName && !matchProduct && !matchSeller && !matchStore) return false;
      }
      return true;
    });
  }, [sales, filterStore, filterEmployee, filterCategory, searchQuery]);

  // Totals
  const totalRevenue = filteredSales.reduce((s, sale) => s + sale.totalAmount, 0);
  const totalItems = filteredSales.reduce((s, sale) => s + (sale.items?.reduce((a, i) => a + i.quantity, 0) || 0), 0);

  const [monthYear, monthNum] = selectedMonth.split('-').map(Number);
  const monthLabel = new Date(monthYear, monthNum - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const handlePrevMonth = () => {
    const d = new Date(monthYear, monthNum - 2);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const handleNextMonth = () => {
    const d = new Date(monthYear, monthNum);
    const now = new Date();
    if (d <= now) setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  // Get unique product categories from the products in sales
  const productCategories = useMemo(() => {
    const cats = new Set<string>();
    sales.forEach(s => s.items?.forEach(i => {
      // Extract brand/prefix (e.g., "R Berry")
      const parts = i.productName.split(' ');
      if (parts.length >= 2) cats.add(parts.slice(0, 2).join(' '));
    }));
    return Array.from(cats).sort();
  }, [sales]);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-white">Product Sales</h2>
          <p className="text-slate-400 text-xs">Track product sales across stores</p>
        </div>
        <ShoppingBag className="w-6 h-6 text-orange-400" />
      </div>

      {/* Sub-tabs */}
      <div className="flex bg-slate-900 p-1 rounded-xl w-fit">
        {[
          { id: 'sales' as const, label: 'Sales', icon: ShoppingBag },
          { id: 'pnl' as const, label: 'Stock & P&L', icon: BarChart3 },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === tab.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}>
            <tab.icon className="w-4 h-4" /> {tab.label}
          </button>
        ))}
      </div>

      {/* Month picker */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-slate-800 rounded-xl px-3 py-2">
          <button onClick={handlePrevMonth} className="text-slate-400 hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-white font-bold text-sm min-w-[140px] text-center">{monthLabel}</span>
          <button onClick={handleNextMonth} className="text-slate-400 hover:text-white"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      {activeTab === 'pnl' && (
        <>
          {pnlLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
          ) : pnlData.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No product data found</p>
            </div>
          ) : (() => {
            // Group by category/brand
            const totalRevenue = pnlData.reduce((s, p) => s + p.revenue, 0);
            const totalCost = pnlData.reduce((s, p) => s + p.costOfSold, 0);
            const totalProfit = pnlData.reduce((s, p) => s + p.profit, 0);
            const totalPurchaseCost = pnlData.reduce((s, p) => s + p.totalPurchaseCost, 0);
            const totalSold = pnlData.reduce((s, p) => s + p.sold, 0);
            const totalStock = pnlData.reduce((s, p) => s + p.currentStock, 0);

            // Filter by category/search
            const filteredPnl = pnlData.filter(p => {
              if (filterCategory !== 'all' && !p.name.toLowerCase().includes(filterCategory.toLowerCase())) return false;
              if (searchQuery) {
                const q = searchQuery.toLowerCase();
                return p.name.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q) || p.vendorName?.toLowerCase().includes(q);
              }
              return true;
            });

            return (
              <>
                {/* P&L Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Revenue</p>
                    <p className="text-lg font-black text-emerald-400">{formatCurrency(totalRevenue)}</p>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Cost of Sold</p>
                    <p className="text-lg font-black text-red-400">{formatCurrency(totalCost)}</p>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Profit</p>
                    <p className={`text-lg font-black ${totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatCurrency(totalProfit)}</p>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Purchased (Credit)</p>
                    <p className="text-lg font-black text-amber-400">{formatCurrency(totalPurchaseCost)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Items Sold</p>
                    <p className="text-lg font-black text-white">{totalSold}</p>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">In Stock</p>
                    <p className="text-lg font-black text-white">{totalStock}</p>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Avg Margin</p>
                    <p className="text-lg font-black text-white">{totalRevenue > 0 ? Math.round(totalProfit / totalRevenue * 100) : 0}%</p>
                  </div>
                </div>

                {/* Product cards */}
                <div className="space-y-3">
                  {filteredPnl.filter(p => p.sold > 0 || p.currentStock > 0 || p.purchased > 0).map(p => (
                    <div key={`${p.productId}-${p.storeId}`} className="bg-slate-800 border border-slate-700 rounded-2xl p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="text-white font-bold text-sm">{p.name}</h3>
                          <p className="text-slate-400 text-xs">{p.category}{p.vendorName ? ` · ${p.vendorName}` : ''}{p.storeName ? ` · ${p.storeName}` : ''}</p>
                        </div>
                        <div className="text-right">
                          <p className={`font-black text-base ${p.profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatCurrency(p.profit)}</p>
                          <span className="text-[10px] text-slate-500">profit</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mb-3">
                        <div className="bg-slate-900/50 rounded-lg p-2 text-center">
                          <p className="text-[10px] text-slate-500 uppercase font-bold">Cost</p>
                          <p className="text-sm font-bold text-white">{formatCurrency(p.costPrice)}</p>
                        </div>
                        <div className="bg-slate-900/50 rounded-lg p-2 text-center">
                          <p className="text-[10px] text-slate-500 uppercase font-bold">Sell</p>
                          <p className="text-sm font-bold text-white">{formatCurrency(p.sellingPrice)}</p>
                        </div>
                        <div className="bg-slate-900/50 rounded-lg p-2 text-center">
                          <p className="text-[10px] text-slate-500 uppercase font-bold">Margin</p>
                          <p className="text-sm font-bold text-emerald-400">{p.margin}%</p>
                        </div>
                      </div>

                      <div className="space-y-1 text-sm">
                        {p.purchased > 0 && (
                          <div className="flex justify-between text-slate-300">
                            <span>Purchased (credit)</span>
                            <span>{p.purchased} × {formatCurrency(p.costPrice)} = <span className="font-bold text-amber-400">{formatCurrency(p.totalPurchaseCost)}</span></span>
                          </div>
                        )}
                        <div className="flex justify-between text-slate-300">
                          <span>Sold</span>
                          <span>{p.sold} × {formatCurrency(p.sellingPrice)} = <span className="font-bold text-emerald-400">{formatCurrency(p.revenue)}</span></span>
                        </div>
                        <div className="flex justify-between text-slate-300">
                          <span>Cost of sold</span>
                          <span>{p.sold} × {formatCurrency(p.costPrice)} = <span className="font-bold text-red-400">{formatCurrency(p.costOfSold)}</span></span>
                        </div>
                        <div className="flex justify-between text-white border-t border-slate-700 pt-1 mt-1">
                          <span className="font-bold">Remaining stock</span>
                          <span className="font-black">{p.currentStock} units</span>
                        </div>
                        {p.currentStock > 0 && (
                          <div className="flex justify-between text-slate-400 text-xs">
                            <span>Stock value (at cost)</span>
                            <span>{formatCurrency(p.currentStock * p.costPrice)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}
        </>
      )}

      {activeTab === 'sales' && (<>
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-slate-800 rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Sales</p>
          <p className="text-lg font-black text-white">{filteredSales.length}</p>
        </div>
        <div className="bg-slate-800 rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Items Sold</p>
          <p className="text-lg font-black text-white">{totalItems}</p>
        </div>
        <div className="bg-slate-800 rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Revenue</p>
          <p className="text-lg font-black text-emerald-400">{formatCurrency(totalRevenue)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search products, staff..."
            className="w-full bg-slate-800 text-white border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        {/* Store filter */}
        {isOwner && (
          <select value={filterStore} onChange={e => setFilterStore(e.target.value)}
            className="bg-slate-800 text-white border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold">
            <option value="all">All Stores</option>
            {stores.filter(s => s.isActive).map(s => <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.name}</option>)}
          </select>
        )}
        {/* Employee filter */}
        {employees.length > 1 && (
          <select value={filterEmployee} onChange={e => setFilterEmployee(e.target.value)}
            className="bg-slate-800 text-white border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold">
            <option value="all">All Staff</option>
            {employees.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        )}
        {/* Product category filter */}
        {productCategories.length > 1 && (
          <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
            className="bg-slate-800 text-white border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold">
            <option value="all">All Products</option>
            {productCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
          </select>
        )}
      </div>

      {/* Sales list */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : filteredSales.length === 0 ? (
        <div className="text-center py-12 text-slate-500">
          <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No product sales found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSales.map(sale => (
            <div key={sale.saleId} className="bg-slate-800 border border-slate-700 rounded-2xl p-4">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="text-white font-bold text-sm">
                    {sale.items?.map(i => `${i.productName} ×${i.quantity}`).join(', ')}
                  </p>
                  <p className="text-slate-400 text-xs mt-0.5">
                    {new Date(sale.saleDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    {' · '}{sale.storeName}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-emerald-400 font-black text-base">{formatCurrency(sale.totalAmount)}</p>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    sale.paymentMethod === 'CASH' ? 'bg-green-500/10 text-green-400' :
                    sale.paymentMethod === 'UPI' ? 'bg-violet-500/10 text-violet-400' :
                    'bg-blue-500/10 text-blue-400'
                  }`}>{sale.paymentMethod}</span>
                </div>
              </div>
              {/* Items breakdown */}
              {sale.items && sale.items.length > 1 && (
                <div className="mt-2 pt-2 border-t border-slate-700/50 space-y-1">
                  {sale.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-xs text-slate-400">
                      <span>{item.productName} × {item.quantity}</span>
                      <span>{formatCurrency(item.totalAmount)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2 pt-2 border-t border-slate-700/50 flex justify-between items-center text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" /> {sale.soldByName || 'Unknown'}
                </span>
                {sale.customerName && (
                  <span>Customer: {sale.customerName}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      </>)}
    </div>
  );
};
