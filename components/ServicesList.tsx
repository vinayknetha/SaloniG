import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Scissors, Search, X, Loader2, IndianRupee, Clock, Filter, ChevronDown, ChevronRight, Users, SortAsc, SortDesc, LayoutGrid, List, Tag } from 'lucide-react';

interface ServiceCategory {
  id: string;
  code: string;
  name: string;
}

interface Service {
  id: string;
  code: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  memberPrice: number | null;
  category: string;
  categoryId: string;
  categoryCode: string;
  subCategory: string;
  genderApplicable: string;
  status: string;
}

interface ServicesListProps {
  storeId?: string;
  storeName?: string;
  businessId?: string;
}

type SortField = 'name' | 'price' | 'duration';
type SortDir = 'asc' | 'desc';
type CatalogViewMode = 'grouped' | 'flat';

/* ─── Read-only ServiceRow ─── */
const ServiceRow: React.FC<{
  service: Service;
  genderOptions: { value: string; label: string }[];
  formatCurrency: (n: number) => string;
}> = ({ service, genderOptions, formatCurrency }) => (
  <div className={`px-5 py-3.5 hover:bg-slate-800/30 transition-colors ${service.status !== 'active' ? 'opacity-50' : ''}`}>
    <div className="flex items-center justify-between gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <h4 className="text-sm font-bold text-white truncate">{service.name}</h4>
          <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">{service.code}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded ${service.genderApplicable === 'male' ? 'bg-blue-500/10 text-blue-400' : service.genderApplicable === 'female' ? 'bg-pink-500/10 text-pink-400' : 'bg-slate-800 text-slate-500'}`}>
            {genderOptions.find(g => g.value === service.genderApplicable)?.label || 'All'}
          </span>
        </div>
        {service.description && <p className="text-slate-500 text-xs line-clamp-1">{service.description}</p>}
        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{service.duration} mins</span>
          {service.subCategory && <span className="text-indigo-400/60">{service.subCategory}</span>}
        </div>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="text-right">
          <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
            <IndianRupee className="w-3.5 h-3.5" />
            {service.price.toLocaleString('en-IN')}
          </div>
          {service.memberPrice != null && service.memberPrice < service.price && (
            <div className="text-[10px] text-indigo-400">Member: {formatCurrency(service.memberPrice)}</div>
          )}
        </div>
      </div>
    </div>
  </div>
);

export const ServicesList: React.FC<ServicesListProps> = ({ storeId, storeName, businessId }) => {
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [viewMode, setViewMode] = useState<CatalogViewMode>('grouped');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);

  const fetchServices = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const url = `/api/services/catalog?businessId=${businessId}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        // Only show active services for non-owner view
        setServices(data.filter((s: Service) => s.status === 'active'));
      }
    } catch (error) {
      console.error('Failed to fetch services:', error);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  const fetchCategories = useCallback(async () => {
    if (!businessId) return;
    try {
      const url = `/api/services/categories?businessId=${businessId}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  }, [businessId]);

  useEffect(() => {
    if (!businessId) {
      setServices([]);
      setCategories([]);
      setLoading(false);
      return;
    }
    fetchServices();
    fetchCategories();
  }, [businessId, fetchServices, fetchCategories]);

  // Expand all categories by default
  useEffect(() => {
    if (categories.length > 0 && expandedCategories.size === 0) {
      setExpandedCategories(new Set(categories.map(c => c.code)));
    }
  }, [categories]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    services.forEach(s => {
      counts.all = (counts.all || 0) + 1;
      const code = s.categoryCode || 'other';
      counts[code] = (counts[code] || 0) + 1;
    });
    return counts;
  }, [services]);

  // Filtered categories for sidebar
  const filteredCategories = useMemo(() => {
    const withServices = categories.filter(c => (categoryCounts[c.code] || 0) > 0);
    if (!categorySearch) return withServices;
    return withServices.filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase()));
  }, [categories, categorySearch, categoryCounts]);

  // Sub-categories per category
  const subCategoriesMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    services.forEach(s => {
      const code = s.categoryCode || 'other';
      if (!map[code]) map[code] = [];
      if (s.subCategory && !map[code].includes(s.subCategory)) {
        map[code].push(s.subCategory);
      }
    });
    Object.values(map).forEach(arr => arr.sort());
    return map;
  }, [services]);

  // Filter
  const filteredServices = useMemo(() => {
    return services.filter(service => {
      const matchesSearch = !searchQuery ||
        service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.price?.toString().includes(searchQuery.trim());
      const matchesCategory = selectedCategory === 'all' || service.categoryCode === selectedCategory;
      const matchesSubCategory = selectedSubCategory === 'all' || service.subCategory === selectedSubCategory;
      const matchesGender = genderFilter === 'all' || service.genderApplicable === genderFilter;
      return matchesSearch && matchesCategory && matchesSubCategory && matchesGender;
    });
  }, [services, searchQuery, selectedCategory, selectedSubCategory, genderFilter]);

  // Sort
  const sortedServices = useMemo(() => {
    const sorted = [...filteredServices];
    sorted.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'price') cmp = a.price - b.price;
      else if (sortField === 'duration') cmp = a.duration - b.duration;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredServices, sortField, sortDir]);

  // Group by category
  const groupedServices = useMemo(() => {
    return sortedServices.reduce<Record<string, Service[]>>((acc, service) => {
      const category = service.category || 'Other';
      if (!acc[category]) acc[category] = [];
      acc[category].push(service);
      return acc;
    }, {});
  }, [sortedServices]);

  // Toggle category expansion
  const toggleCategory = (code: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  // Reset sub-category when category changes
  useEffect(() => { setSelectedSubCategory('all'); }, [selectedCategory]);

  const activeSubCategories = selectedCategory !== 'all' ? (subCategoriesMap[selectedCategory] || []) : [];

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const genderOptions = [
    { value: 'unisex', label: 'All' },
    { value: 'male', label: 'Men' },
    { value: 'female', label: 'Women' }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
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
            {/* Search categories */}
            <div className="p-3 border-b border-slate-800">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search categories..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            {/* Category list */}
            <div className="max-h-[calc(100vh-14rem)] overflow-y-auto">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold transition-colors ${
                  selectedCategory === 'all' ? 'bg-indigo-600/20 text-indigo-300 border-l-2 border-indigo-500' : 'text-slate-400 hover:bg-slate-800/60 hover:text-white border-l-2 border-transparent'
                }`}
              >
                <span>All Categories</span>
                <span className="bg-slate-800 text-slate-400 text-xs px-2 py-0.5 rounded-full">{categoryCounts.all || 0}</span>
              </button>
              {filteredCategories.map(cat => {
                const isSelected = selectedCategory === cat.code;
                const subs = subCategoriesMap[cat.code] || [];
                return (
                  <div key={cat.id}>
                    <button
                      onClick={() => setSelectedCategory(isSelected ? 'all' : cat.code)}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors ${
                        isSelected ? 'bg-indigo-600/20 text-indigo-300 border-l-2 border-indigo-500' : 'text-slate-400 hover:bg-slate-800/60 hover:text-white border-l-2 border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {subs.length > 0 && (
                          <span onClick={(e) => { e.stopPropagation(); toggleCategory(cat.code); }} className="p-0.5 hover:bg-slate-700 rounded">
                            {expandedCategories.has(cat.code) ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </span>
                        )}
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <span className="bg-slate-800 text-slate-400 text-xs px-2 py-0.5 rounded-full flex-shrink-0">{categoryCounts[cat.code] || 0}</span>
                    </button>
                    {/* Sub-categories */}
                    {isSelected && subs.length > 0 && expandedCategories.has(cat.code) && (
                      <div className="bg-slate-900/50 border-l-2 border-indigo-500/30 ml-4">
                        <button
                          onClick={() => setSelectedSubCategory('all')}
                          className={`w-full text-left px-4 py-1.5 text-xs transition-colors ${selectedSubCategory === 'all' ? 'text-indigo-300 font-semibold' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                          All sub-categories
                        </button>
                        {subs.map(sub => (
                          <button
                            key={sub}
                            onClick={() => setSelectedSubCategory(sub)}
                            className={`w-full text-left px-4 py-1.5 text-xs transition-colors ${selectedSubCategory === sub ? 'text-indigo-300 font-semibold' : 'text-slate-500 hover:text-slate-300'}`}
                          >
                            {sub}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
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
                <Tag className="w-4 h-4 text-indigo-400" />
                {selectedCategory === 'all' ? 'All Categories' : categories.find(c => c.code === selectedCategory)?.name || selectedCategory}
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
                      className="w-full pl-9 pr-3 py-2 bg-slate-800 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                <button onClick={() => { setSelectedCategory('all'); setMobileCatOpen(false); }} className={`w-full text-left px-4 py-2.5 text-sm ${selectedCategory === 'all' ? 'bg-indigo-600/20 text-indigo-300 font-semibold' : 'text-slate-400 hover:bg-slate-800'}`}>
                  All Categories <span className="text-xs ml-1 text-slate-500">({categoryCounts.all || 0})</span>
                </button>
                {filteredCategories.map(cat => (
                  <button key={cat.id} onClick={() => { setSelectedCategory(cat.code); setMobileCatOpen(false); }} className={`w-full text-left px-4 py-2.5 text-sm ${selectedCategory === cat.code ? 'bg-indigo-600/20 text-indigo-300 font-semibold' : 'text-slate-400 hover:bg-slate-800'}`}>
                    {cat.name} <span className="text-xs ml-1 text-slate-500">({categoryCounts[cat.code] || 0})</span>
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
                  placeholder="Search services by name, code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Quick gender filter pills */}
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-500 flex-shrink-0" />
                {[{ value: 'all', label: 'All' }, { value: 'male', label: 'Men' }, { value: 'female', label: 'Women' }].map(g => (
                  <button
                    key={g.value}
                    onClick={() => setGenderFilter(g.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      genderFilter === g.value ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {/* Advanced filters toggle */}
              <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${showFilters ? 'bg-indigo-600/20 text-indigo-300' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                <Filter className="w-3.5 h-3.5" /> Filters
              </button>
            </div>

            {/* ─── Expanded Filters Panel ─── */}
            {showFilters && (
              <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 animate-in slide-in-from-top-2 duration-200">
                {/* Sub-category filter */}
                {activeSubCategories.length > 0 && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Sub Category</label>
                    <select
                      value={selectedSubCategory}
                      onChange={(e) => setSelectedSubCategory(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-indigo-500 outline-none"
                    >
                      <option value="all">All</option>
                      {activeSubCategories.map(sub => <option key={sub} value={sub}>{sub}</option>)}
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
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-indigo-500 outline-none"
                    >
                      <option value="name">Name</option>
                      <option value="price">Price</option>
                      <option value="duration">Duration</option>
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
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors ${viewMode === 'grouped' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" /> Grouped
                    </button>
                    <button
                      onClick={() => setViewMode('flat')}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors ${viewMode === 'flat' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                    >
                      <List className="w-3.5 h-3.5" /> List
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ─── Active filter chips ─── */}
            {(searchQuery || genderFilter !== 'all' || selectedCategory !== 'all' || selectedSubCategory !== 'all') && (
              <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Active filters:</span>
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 bg-indigo-600/20 text-indigo-300 text-xs px-2.5 py-1 rounded-full">
                    &quot;{searchQuery}&quot;
                    <button onClick={() => setSearchQuery('')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedCategory !== 'all' && (
                  <span className="inline-flex items-center gap-1 bg-indigo-600/20 text-indigo-300 text-xs px-2.5 py-1 rounded-full">
                    {categories.find(c => c.code === selectedCategory)?.name}
                    <button onClick={() => setSelectedCategory('all')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedSubCategory !== 'all' && (
                  <span className="inline-flex items-center gap-1 bg-purple-600/20 text-purple-300 text-xs px-2.5 py-1 rounded-full">
                    {selectedSubCategory}
                    <button onClick={() => setSelectedSubCategory('all')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                {genderFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 bg-cyan-600/20 text-cyan-300 text-xs px-2.5 py-1 rounded-full">
                    {genderFilter === 'male' ? 'Men' : 'Women'}
                    <button onClick={() => setGenderFilter('all')} className="hover:text-white"><X className="w-3 h-3" /></button>
                  </span>
                )}
                <button
                  onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setSelectedSubCategory('all'); setGenderFilter('all'); }}
                  className="text-xs text-slate-500 hover:text-white underline ml-1"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Result count */}
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-xs text-slate-500">{sortedServices.length} service{sortedServices.length !== 1 ? 's' : ''} found</p>
          </div>

          {/* ─── Services List ─── */}
          {sortedServices.length === 0 ? (
            <div className="bg-slate-900/50 border border-slate-700 rounded-3xl p-12 text-center">
              <Scissors className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">No Services Found</h3>
              <p className="text-slate-400">
                {searchQuery ? 'Try a different search term or clear filters' : 'No services available'}
              </p>
            </div>
          ) : viewMode === 'flat' ? (
            /* ── Flat list view ── */
            <div className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden divide-y divide-slate-800">
              {sortedServices.map(service => (
                <ServiceRow key={service.id} service={service} genderOptions={genderOptions} formatCurrency={formatCurrency} />
              ))}
            </div>
          ) : (
            /* ── Grouped view ── */
            <div className="space-y-4">
              {(Object.entries(groupedServices) as [string, Service[]][]).map(([category, categoryServices]) => {
                const catObj = categories.find(c => c.name === category);
                const catCode = catObj?.code || 'other';
                const isExpanded = expandedCategories.has(catCode);
                // Group by sub-category
                const subGrouped: Record<string, Service[]> = {};
                categoryServices.forEach(s => {
                  const sub = s.subCategory || '\u2014';
                  if (!subGrouped[sub]) subGrouped[sub] = [];
                  subGrouped[sub].push(s);
                });
                const subKeys = Object.keys(subGrouped).sort((a, b) => a === '\u2014' ? 1 : b === '\u2014' ? -1 : a.localeCompare(b));

                return (
                  <div key={category} className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden">
                    {/* Category Header */}
                    <button
                      onClick={() => toggleCategory(catCode)}
                      className="w-full flex items-center justify-between px-5 py-3.5 bg-slate-800/50 hover:bg-slate-800/80 transition-colors border-b border-slate-700"
                    >
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-indigo-400" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                        <h3 className="text-base font-bold text-white">{category}</h3>
                      </div>
                      <span className="text-xs text-slate-500 bg-slate-800 px-2.5 py-1 rounded-full">{categoryServices.length} service{categoryServices.length !== 1 ? 's' : ''}</span>
                    </button>

                    {/* Services in category */}
                    {isExpanded && (
                      <div>
                        {subKeys.map(subCat => (
                          <div key={subCat}>
                            {subKeys.length > 1 && subCat !== '\u2014' && (
                              <div className="px-5 py-2 bg-slate-800/30 border-b border-slate-800">
                                <span className="text-xs font-semibold text-indigo-400/70 uppercase tracking-wider">{subCat}</span>
                              </div>
                            )}
                            <div className="divide-y divide-slate-800/60">
                              {subGrouped[subCat].map(service => (
                                <ServiceRow key={service.id} service={service} genderOptions={genderOptions} formatCurrency={formatCurrency} />
                              ))}
                            </div>
                          </div>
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
    </div>
  );
};
