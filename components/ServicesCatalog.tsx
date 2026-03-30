import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Scissors, Search, Plus, Edit2, X, Save, Loader2, IndianRupee, Clock, Filter, Check, Trash2, Copy, Download, Upload, FileSpreadsheet, AlertCircle, CheckCircle2, ChevronDown, ChevronRight, ChevronLeft, Users, SortAsc, SortDesc, LayoutGrid, List, Tag, ShieldCheck, ShieldAlert, Eye, ArrowRight, SkipForward } from 'lucide-react';
import { useToast } from '../src/contexts';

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
  isReviewed?: boolean;
}

interface PendingService extends Service {
  createdAt?: string;
}

/* ─── ServiceRow component ─── */
const ServiceRow: React.FC<{
  service: Service;
  genderOptions: { value: string; label: string }[];
  formatCurrency: (n: number) => string;
  onEdit: (s: Service) => void;
  onDuplicate: (s: Service) => void;
  onToggleStatus: (s: Service) => void;
}> = ({ service, genderOptions, formatCurrency, onEdit, onDuplicate, onToggleStatus }) => (
  <div className={`px-5 py-3.5 hover:bg-slate-800/30 transition-colors ${service.status !== 'active' ? 'opacity-50' : ''}`}>
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
      <div className="flex items-center justify-between gap-2 sm:flex-1 sm:min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <h4 className="text-sm font-bold text-white truncate">{service.name}</h4>
            <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">{service.code}</span>
            {service.status !== 'active' && <span className="text-[10px] text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">Inactive</span>}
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
        <div className="text-right flex-shrink-0 sm:hidden">
          <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
            <IndianRupee className="w-3.5 h-3.5" />
            {service.price.toLocaleString('en-IN')}
          </div>
          {service.memberPrice != null && service.memberPrice < service.price && (
            <div className="text-[10px] text-indigo-400">Member: {formatCurrency(service.memberPrice)}</div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0">
        <div className="text-right hidden sm:block">
          <div className="flex items-center gap-0.5 text-base font-black text-emerald-400">
            <IndianRupee className="w-3.5 h-3.5" />
            {service.price.toLocaleString('en-IN')}
          </div>
          {service.memberPrice != null && service.memberPrice < service.price && (
            <div className="text-[10px] text-indigo-400">Member: {formatCurrency(service.memberPrice)}</div>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => onEdit(service)} className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors" title="Edit"><Edit2 className="w-3.5 h-3.5" /></button>
          <button onClick={() => onDuplicate(service)} className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors" title="Duplicate"><Copy className="w-3.5 h-3.5" /></button>
          <button
            onClick={() => onToggleStatus(service)}
            className={`p-1.5 rounded-lg transition-colors ${service.status === 'active' ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'}`}
            title={service.status === 'active' ? 'Deactivate' : 'Activate'}
          >
            {service.status === 'active' ? <Trash2 className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  </div>
);

interface ServicesCatalogProps {
  businessId?: string;
}

type SortField = 'name' | 'price' | 'duration';
type SortDir = 'asc' | 'desc';
type ViewMode = 'grouped' | 'flat';

export const ServicesCatalog: React.FC<ServicesCatalogProps> = ({ businessId }) => {
  const toast = useToast();
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('all');
  const [showInactive, setShowInactive] = useState(false);
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const categoryPanelRef = useRef<HTMLDivElement>(null);

  // Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ created: number; skipped: number; unchanged: number; errors: string[]; tampered?: boolean } | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    duration: 30,
    price: 0,
    memberPrice: 0,
    categoryId: '',
    subCategory: '',
    genderApplicable: 'unisex',
    status: 'active'
  });

  // Review State
  const [pendingServices, setPendingServices] = useState<PendingService[]>([]);
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [reviewingService, setReviewingService] = useState<PendingService | null>(null);
  const [reviewForm, setReviewForm] = useState({
    name: '', description: '', duration: 30, price: 0, memberPrice: 0,
    categoryId: '', subCategory: '', genderApplicable: 'unisex'
  });
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<string[]>([]);
  const [bulkApproving, setBulkApproving] = useState(false);
  const initialReviewToastShown = useRef(false);
  const [reviewCategoryFilter, setReviewCategoryFilter] = useState<string>('all');
  const [reviewIndex, setReviewIndex] = useState(0);
  const [categoryApproving, setCategoryApproving] = useState(false);

  const fetchServices = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const url = `/api/services/catalog?businessId=${businessId}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setServices(data);
      }
    } catch (error) {
      console.error('Failed to fetch services:', error);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  // Silent refresh — updates services list without showing full-page loader
  const refreshServicesQuietly = useCallback(async () => {
    if (!businessId) return;
    try {
      const url = `/api/services/catalog?businessId=${businessId}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setServices(data);
      }
    } catch (error) {
      console.error('Failed to refresh services:', error);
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

  const fetchPendingServices = useCallback(async () => {
    if (!businessId) return;
    try {
      const response = await fetch(`/api/services/pending-review?businessId=${businessId}`);
      if (response.ok) {
        const data = await response.json();
        setPendingServices(data);
        // Auto-show review panel if there are pending services
        if (data.length > 0) setShowReviewPanel(true);

        // Show a one-time toast on initial page load if there are pending services
        if (data.length > 0 && !initialReviewToastShown.current) {
          initialReviewToastShown.current = true;
          toast.showToast({
            type: 'warning',
            title: 'Services Pending Review',
            message: `You have ${data.length} service${data.length !== 1 ? 's' : ''} that need${data.length === 1 ? 's' : ''} to be reviewed & approved before they take effect for barbers.`,
            duration: 15000,
            action: {
              label: 'Start Review →',
              onClick: () => {
                setShowReviewPanel(true);
                // Scroll to review panel
                document.getElementById('review-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            }
          });
        }
      }
    } catch (error) {
      console.error('Failed to fetch pending services:', error);
    }
  }, [businessId, toast]);

  // Fetch services and categories
  useEffect(() => {
    // Don't fetch until businessId is available to ensure tenant isolation
    if (!businessId) {
      setServices([]);
      setCategories([]);
      setLoading(false);
      return;
    }
    fetchServices();
    fetchCategories();
    fetchPendingServices();
  }, [businessId, fetchServices, fetchCategories, fetchPendingServices]);

  // Group pending services by category
  const pendingByCategory = useMemo(() => {
    const map: Record<string, PendingService[]> = {};
    pendingServices.forEach(s => {
      const cat = s.category || 'Uncategorized';
      if (!map[cat]) map[cat] = [];
      map[cat].push(s);
    });
    // Sort services within each category by name
    Object.values(map).forEach(arr => arr.sort((a, b) => a.name.localeCompare(b.name)));
    return map;
  }, [pendingServices]);

  const pendingCategoryNames = useMemo(() => Object.keys(pendingByCategory).sort(), [pendingByCategory]);

  // Filtered pending list based on selected category
  const filteredPending = useMemo(() => {
    if (reviewCategoryFilter === 'all') {
      return [...pendingServices].sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name));
    }
    return pendingByCategory[reviewCategoryFilter] || [];
  }, [pendingServices, reviewCategoryFilter, pendingByCategory]);

  const populateReviewForm = useCallback((service: PendingService) => {
    setReviewingService(service);
    setReviewForm({
      name: service.name,
      description: service.description || '',
      duration: service.duration,
      price: service.price,
      memberPrice: service.memberPrice || 0,
      categoryId: service.categoryId || '',
      subCategory: service.subCategory || '',
      genderApplicable: service.genderApplicable || 'unisex'
    });
    setReviewFeedback([]);
  }, []);

  const handleOpenReview = useCallback((service: PendingService) => {
    populateReviewForm(service);
    // Set the index to match this service in the filtered list
    const idx = filteredPending.findIndex(s => s.id === service.id);
    setReviewIndex(idx >= 0 ? idx : 0);
  }, [populateReviewForm, filteredPending]);

  // Start reviewing a category from the first service
  const handleStartCategoryReview = useCallback((categoryName: string) => {
    setReviewCategoryFilter(categoryName);
    const services = pendingByCategory[categoryName];
    if (services && services.length > 0) {
      setReviewIndex(0);
      populateReviewForm(services[0]);
    }
  }, [pendingByCategory, populateReviewForm]);

  // Compute change feedback whenever reviewForm changes while reviewing
  const reviewChanges = useMemo(() => {
    if (!reviewingService) return [];
    const changes: string[] = [];
    if (reviewForm.name.trim().toLowerCase() !== reviewingService.name.toLowerCase())
      changes.push(`Name: "${reviewingService.name}" → "${reviewForm.name.trim()}"`);
    if (reviewForm.categoryId !== (reviewingService.categoryId || '')) {
      const oldCat = categories.find(c => c.id === reviewingService.categoryId)?.name || 'None';
      const newCat = categories.find(c => c.id === reviewForm.categoryId)?.name || 'None';
      changes.push(`Category: ${oldCat} → ${newCat}`);
    }
    if (reviewForm.price !== reviewingService.price)
      changes.push(`Price: ₹${reviewingService.price} → ₹${reviewForm.price}`);
    if (reviewForm.genderApplicable !== (reviewingService.genderApplicable || 'unisex'))
      changes.push(`Gender: ${reviewingService.genderApplicable} → ${reviewForm.genderApplicable}`);
    if ((reviewForm.subCategory || '').toLowerCase() !== (reviewingService.subCategory || '').toLowerCase())
      changes.push(`Sub-category: "${reviewingService.subCategory || '—'}" → "${reviewForm.subCategory || '—'}"`);
    if (reviewForm.duration !== reviewingService.duration)
      changes.push(`Duration: ${reviewingService.duration} → ${reviewForm.duration} mins`);
    return changes;
  }, [reviewForm, reviewingService, categories]);

  const handleApproveService = useCallback(async () => {
    if (!reviewingService || !businessId) return;
    setReviewSaving(true);
    setReviewFeedback([]);
    try {
      const response = await fetch(`/api/services/${reviewingService.id}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, ...reviewForm })
      });
      const data = await response.json();
      if (response.ok) {
        // Auto-advance: figure out next service BEFORE refreshing the list
        const currentList = filteredPending;
        const currentIdx = currentList.findIndex(s => s.id === reviewingService.id);
        // The next service in the list (same index after this one is removed)
        const nextService = currentList[currentIdx + 1] || currentList[currentIdx - 1] || null;

        // Refresh lists silently (no full-page loader)
        const pendingRes = await fetch(`/api/services/pending-review?businessId=${businessId}`);
        if (pendingRes.ok) {
          const newPending: PendingService[] = await pendingRes.json();
          setPendingServices(newPending);
          // Auto-advance to next service if available
          if (nextService && newPending.find(s => s.id === nextService.id)) {
            populateReviewForm(nextService);
            // Keep index the same (the removed item shifts everything up)
            setReviewIndex(Math.min(currentIdx, newPending.length - 1));
          } else {
            setReviewingService(null);
          }
        } else {
          setReviewingService(null);
          fetchPendingServices();
        }
        refreshServicesQuietly();
      } else {
        toast.error('Error', data.error || 'Failed to approve service');
        if (data.error) setReviewFeedback([data.error]);
      }
    } catch {
      toast.error('Error', 'Failed to approve service');
    } finally {
      setReviewSaving(false);
    }
  }, [reviewingService, businessId, reviewForm, filteredPending, fetchPendingServices, refreshServicesQuietly, populateReviewForm, toast]);

  const handleRejectService = useCallback(async (serviceId: string) => {
    if (!businessId) return;
    try {
      const response = await fetch(`/api/services/${serviceId}/review?businessId=${businessId}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Rejected', data.message || 'Service removed');
        if (reviewingService?.id === serviceId) setReviewingService(null);
        fetchPendingServices();
        refreshServicesQuietly();
      } else {
        toast.error('Error', data.error || 'Failed to reject service');
      }
    } catch {
      toast.error('Error', 'Failed to reject service');
    }
  }, [businessId, reviewingService, fetchPendingServices, refreshServicesQuietly, toast]);

  const handleBulkApprove = useCallback(async () => {
    if (!businessId || pendingServices.length === 0) return;
    setBulkApproving(true);
    try {
      const response = await fetch('/api/services/bulk-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, serviceIds: pendingServices.map(s => s.id) })
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Bulk Approved', data.message || `${data.approved} services approved`);
        setReviewingService(null);
        fetchPendingServices();
        refreshServicesQuietly();
      } else {
        toast.error('Error', data.error || 'Failed to bulk approve');
      }
    } catch {
      toast.error('Error', 'Failed to bulk approve services');
    } finally {
      setBulkApproving(false);
    }
  }, [businessId, pendingServices, fetchPendingServices, refreshServicesQuietly, toast]);

  // Approve all services in a single category
  const handleApproveCategoryBulk = useCallback(async (categoryName: string) => {
    if (!businessId) return;
    const services = pendingByCategory[categoryName];
    if (!services || services.length === 0) return;
    setCategoryApproving(true);
    try {
      const response = await fetch('/api/services/bulk-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, serviceIds: services.map(s => s.id) })
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Category Approved', `All ${data.approved} ${categoryName} services approved`);
        if (reviewingService && services.find(s => s.id === reviewingService.id)) {
          setReviewingService(null);
        }
        fetchPendingServices();
        refreshServicesQuietly();
      } else {
        toast.error('Error', data.error || 'Failed to approve category');
      }
    } catch {
      toast.error('Error', 'Failed to approve category');
    } finally {
      setCategoryApproving(false);
    }
  }, [businessId, pendingByCategory, reviewingService, fetchPendingServices, refreshServicesQuietly, toast]);

  // Navigate to next/prev service in review
  const handleReviewNav = useCallback((direction: 'next' | 'prev') => {
    const newIdx = direction === 'next' ? reviewIndex + 1 : reviewIndex - 1;
    if (newIdx >= 0 && newIdx < filteredPending.length) {
      setReviewIndex(newIdx);
      populateReviewForm(filteredPending[newIdx]);
    }
  }, [reviewIndex, filteredPending, populateReviewForm]);

  // fetchServices and fetchCategories are declared above the useEffect that calls them

  // Compute max price for range filter
  const maxPrice = useMemo(() => Math.max(...services.map(s => s.price), 0), [services]);
  useEffect(() => {
    if (maxPrice > 0 && priceRange[1] === 0) setPriceRange([0, maxPrice]);
  }, [maxPrice]);

  // Expand all categories by default once loaded
  useEffect(() => {
    if (categories.length > 0 && expandedCategories.size === 0) {
      setExpandedCategories(new Set(categories.map(c => c.code)));
    }
  }, [categories]);

  // Category counts (unfiltered, for sidebar badges)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    services.forEach(s => {
      if (s.status === 'active' || showInactive) {
        counts.all = (counts.all || 0) + 1;
        const code = s.categoryCode || 'other';
        counts[code] = (counts[code] || 0) + 1;
      }
    });
    return counts;
  }, [services, showInactive]);

  // Filtered categories (for sidebar search) — hide categories with 0 services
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

  // Filter services
  const filteredServices = useMemo(() => {
    return services.filter(service => {
      const matchesSearch = !searchQuery ||
        service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        service.price?.toString().includes(searchQuery.trim());
      const matchesCategory = selectedCategory === 'all' || service.categoryCode === selectedCategory;
      const matchesSubCategory = selectedSubCategory === 'all' || service.subCategory === selectedSubCategory;
      const matchesStatus = showInactive || service.status === 'active';
      const matchesGender = genderFilter === 'all' || service.genderApplicable === genderFilter;
      const matchesPrice = service.price >= priceRange[0] && service.price <= priceRange[1];
      return matchesSearch && matchesCategory && matchesSubCategory && matchesStatus && matchesGender && matchesPrice;
    });
  }, [services, searchQuery, selectedCategory, selectedSubCategory, showInactive, genderFilter, priceRange]);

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

  // Active sub-categories for selected category
  const activeSubCategories = selectedCategory !== 'all' ? (subCategoriesMap[selectedCategory] || []) : [];

  const handleOpenAdd = () => {
    setEditingService(null);
    setFormData({
      name: '',
      description: '',
      duration: 30,
      price: 0,
      memberPrice: 0,
      categoryId: categories[0]?.id || '',
      subCategory: '',
      genderApplicable: 'unisex',
      status: 'active'
    });
    setIsModalOpen(true);
  };

  const downloadFile = async (url: string, fallbackName: string, successMsg: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to download');
      const disposition = response.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/);
      const filename = filenameMatch ? filenameMatch[1] : fallbackName;

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
      toast.success('Downloaded', successMsg);
    } catch {
      toast.error('Error', 'Failed to download file');
    }
  };

  const handleDownloadTemplate = () =>
    downloadFile(
      `/api/services/bulk-template?businessId=${businessId}`,
      'blank_template.xlsx',
      'Blank template downloaded — fill it out and upload!'
    );

  const handleExportServices = () =>
    downloadFile(
      `/api/services/export?businessId=${businessId}`,
      'services_export.xlsx',
      'Services exported! Add new rows and re-upload to import only the new ones.'
    );

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = ''; // reset so same file can be re-uploaded

    setUploading(true);
    setUploadResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('businessId', businessId || '');

      const response = await fetch('/api/services/bulk-upload', {
        method: 'POST',
        body: formData
      });
      const data = await response.json();

      if (response.ok) {
        setUploadResult({ created: data.created, skipped: data.skipped, unchanged: data.unchanged || 0, errors: data.errors || [], tampered: data.tampered });
        if (data.tampered) {
          toast.error('Template Modified', 'Some rows were tampered with — only new services were imported');
        } else if (data.created > 0) {
          toast.success('Upload Complete', `${data.created} new service${data.created > 1 ? 's' : ''} imported!`);
        } else if (data.created === 0 && data.unchanged > 0) {
          toast.success('No Changes', 'All services already exist — nothing new to import');
        }
        if (data.created > 0) {
          refreshServicesQuietly();
          fetchPendingServices(); // Auto-show review panel for newly uploaded services
        }
        if (data.skipped > 0 && !data.tampered) {
          toast.error('Some Rows Skipped', `${data.skipped} row${data.skipped > 1 ? 's' : ''} had issues`);
        }
      } else {
        if (data.tampered) {
          toast.error('Invalid Template', data.error || 'Template has been tampered with — please download a fresh template');
        } else {
          toast.error('Upload Failed', data.error || 'Failed to process file');
        }
      }
    } catch {
      toast.error('Error', 'Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleOpenEdit = (service: Service) => {
    setEditingService(service);
    setFormData({
      name: service.name,
      description: service.description || '',
      duration: service.duration,
      price: service.price,
      memberPrice: service.memberPrice || 0,
      categoryId: service.categoryId,
      subCategory: service.subCategory || '',
      genderApplicable: service.genderApplicable || 'unisex',
      status: service.status
    });
    setIsModalOpen(true);
  };

  const handleOpenDuplicate = (service: Service) => {
    setEditingService(null);
    setFormData({
      name: service.name,
      description: service.description || '',
      duration: service.duration,
      price: service.price,
      memberPrice: service.memberPrice || 0,
      categoryId: service.categoryId,
      subCategory: service.subCategory || '',
      genderApplicable: service.genderApplicable || 'unisex',
      status: service.status
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const url = editingService
        ? `/api/services/${editingService.id}`
        : '/api/services';
      const method = editingService ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, businessId })
      });

      if (response.ok) {
        setIsModalOpen(false);
        refreshServicesQuietly();
        toast.success('Success', editingService ? 'Service updated successfully!' : 'Service created successfully!');
      } else {
        const error = await response.json();
        toast.error('Error', error.message || error.error || 'Failed to save service');
      }
    } catch (error) {
      console.error('Failed to save service:', error);
      toast.error('Error', 'Failed to save service');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (service: Service) => {
    const newStatus = service.status === 'active' ? 'inactive' : 'active';
    try {
      const response = await fetch(`/api/services/${service.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, businessId })
      });
      if (response.ok) {
        refreshServicesQuietly();
      }
    } catch (error) {
      console.error('Failed to toggle status:', error);
    }
  };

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
      {/* ─── Header ─── */}
      <div className="bg-slate-900/50 border border-indigo-500/20 rounded-3xl p-5 mb-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-500/10 rounded-2xl">
              <Scissors className="w-7 h-7 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Services Catalog</h2>
              <p className="text-slate-400 text-sm">Manage your global service offerings</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-3xl font-black text-indigo-400">{services.filter(s => s.status === 'active').length}</span>
            <span className="text-slate-500 text-sm mr-3">Active</span>
            {pendingServices.length > 0 && (
              <button
                onClick={() => {
                  setShowReviewPanel(true);
                  setTimeout(() => document.getElementById('review-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
                }}
                className="flex items-center gap-2 bg-amber-600 hover:bg-amber-500 text-white font-bold px-4 py-2 rounded-xl text-sm animate-pulse hover:animate-none transition-colors shadow-lg shadow-amber-600/20"
              >
                <ShieldAlert className="w-4 h-4" />
                Review {pendingServices.length} Service{pendingServices.length !== 1 ? 's' : ''}
              </button>
            )}
            <button onClick={handleDownloadTemplate} className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-3 py-2 rounded-xl flex items-center gap-2 text-sm" title="Download blank template with 3 example services">
              <FileSpreadsheet className="w-4 h-4" /> Blank Template
            </button>
            <button onClick={handleExportServices} className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-3 py-2 rounded-xl flex items-center gap-2 text-sm" title="Export current services — add new rows and re-upload">
              <Download className="w-4 h-4" /> Export
            </button>
            <label className={`bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl flex items-center gap-2 text-sm cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`} title="Upload services from Excel">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Upload
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleUploadFile} className="hidden" disabled={uploading} />
            </label>
            <button onClick={handleOpenAdd} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Service
            </button>
          </div>
        </div>
      </div>

      {/* Upload Result Banner */}
      {uploadResult && (
        <div className="bg-slate-900/50 border border-slate-700 rounded-2xl p-4 mb-5 animate-in slide-in-from-top duration-300">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-5 h-5 text-indigo-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-white font-bold text-sm">Upload Results</p>
                <div className="flex items-center gap-4 mt-1">
                  {uploadResult.created > 0 && <span className="flex items-center gap-1 text-emerald-400 text-sm"><CheckCircle2 className="w-4 h-4" />{uploadResult.created} created</span>}
                  {uploadResult.unchanged > 0 && <span className="text-slate-400 text-sm">{uploadResult.unchanged} unchanged</span>}
                  {uploadResult.skipped > 0 && <span className="flex items-center gap-1 text-amber-400 text-sm"><AlertCircle className="w-4 h-4" />{uploadResult.skipped} skipped</span>}
                  {uploadResult.tampered && <span className="flex items-center gap-1 text-red-400 text-sm font-bold"><AlertCircle className="w-4 h-4" />Template modified</span>}
                </div>
                {uploadResult.errors.length > 0 && (
                  <div className="mt-2 space-y-1">{uploadResult.errors.map((err, i) => <p key={i} className="text-xs text-amber-300/70">{err}</p>)}</div>
                )}
              </div>
            </div>
            <button onClick={() => setUploadResult(null)} className="p-1 hover:bg-slate-700 rounded-lg text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* ─── Pending Review Panel ─── */}
      {pendingServices.length > 0 && (
        <div id="review-panel" className="bg-amber-950/30 border border-amber-500/30 rounded-2xl mb-5 overflow-hidden animate-in slide-in-from-top duration-300">
          {/* Panel Header */}
          <button
            onClick={() => setShowReviewPanel(!showReviewPanel)}
            className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-amber-950/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500/20 rounded-xl">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
              </div>
              <div className="text-left">
                <p className="text-white font-bold text-sm">
                  {pendingServices.length} Service{pendingServices.length !== 1 ? 's' : ''} Pending Review
                </p>
                <p className="text-amber-400/60 text-xs">
                  Review by category — click a category to start
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); handleBulkApprove(); }}
                disabled={bulkApproving}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                {bulkApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Approve All {pendingServices.length}
              </button>
              <ChevronDown className={`w-4 h-4 text-amber-400 transition-transform ${showReviewPanel ? 'rotate-180' : ''}`} />
            </div>
          </button>

          {/* Category-grouped review content */}
          {showReviewPanel && (
            <div className="border-t border-amber-500/20">
              {/* Category pills */}
              <div className="px-5 py-3 flex flex-wrap items-center gap-2 border-b border-amber-500/10 bg-amber-950/20">
                <span className="text-xs text-slate-500 font-bold mr-1">Category:</span>
                <button
                  onClick={() => setReviewCategoryFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${reviewCategoryFilter === 'all' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'}`}
                >
                  All ({pendingServices.length})
                </button>
                {pendingCategoryNames.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setReviewCategoryFilter(cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${reviewCategoryFilter === cat ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'}`}
                  >
                    {cat} ({pendingByCategory[cat]?.length || 0})
                  </button>
                ))}
              </div>

              {/* Category cards / groups */}
              <div className="max-h-[28rem] overflow-y-auto">
                {reviewCategoryFilter === 'all' ? (
                  /* Show all categories as collapsible groups */
                  pendingCategoryNames.map(catName => {
                    const catServices = pendingByCategory[catName] || [];
                    return (
                      <div key={catName} className="border-b border-amber-500/10 last:border-b-0">
                        <div className="flex items-center justify-between px-5 py-2.5 bg-amber-950/20">
                          <div className="flex items-center gap-2">
                            <Tag className="w-3.5 h-3.5 text-amber-400/60" />
                            <span className="text-sm font-bold text-white">{catName}</span>
                            <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">{catServices.length}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleStartCategoryReview(catName)}
                              className="px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                            >
                              <Eye className="w-3 h-3" /> Review One-by-One
                            </button>
                            <button
                              onClick={() => handleApproveCategoryBulk(catName)}
                              disabled={categoryApproving}
                              className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50"
                            >
                              {categoryApproving ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />} Approve All
                            </button>
                          </div>
                        </div>
                        <div className="divide-y divide-amber-500/5">
                          {catServices.map(service => (
                            <div key={service.id} className="px-5 py-2 flex items-center justify-between gap-3 hover:bg-amber-950/20 transition-colors text-sm">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <span className="text-white truncate">{service.name}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded flex-shrink-0 ${service.genderApplicable === 'male' ? 'bg-blue-500/10 text-blue-400' : service.genderApplicable === 'female' ? 'bg-pink-500/10 text-pink-400' : 'bg-slate-800 text-slate-500'}`}>
                                  {service.genderApplicable === 'male' ? 'Men' : service.genderApplicable === 'female' ? 'Women' : 'All'}
                                </span>
                                {service.subCategory && <span className="text-[10px] text-indigo-400/60 flex-shrink-0">{service.subCategory}</span>}
                              </div>
                              <div className="flex items-center gap-3 flex-shrink-0 text-xs">
                                <span className="text-emerald-400 font-bold flex items-center gap-0.5"><IndianRupee className="w-3 h-3" />{service.price.toLocaleString('en-IN')}</span>
                                <button onClick={() => handleOpenReview(service)} className="text-indigo-400 hover:text-indigo-300 font-bold">Edit</button>
                                <button onClick={() => handleRejectService(service.id)} className="text-red-400/60 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  /* Show filtered category services */
                  <div className="divide-y divide-amber-500/10">
                    <div className="flex items-center justify-between px-5 py-2.5 bg-amber-950/20">
                      <span className="text-xs text-slate-400">{filteredPending.length} service{filteredPending.length !== 1 ? 's' : ''} in {reviewCategoryFilter}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleStartCategoryReview(reviewCategoryFilter)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" /> Start Reviewing
                        </button>
                        <button
                          onClick={() => handleApproveCategoryBulk(reviewCategoryFilter)}
                          disabled={categoryApproving}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          {categoryApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />} Approve All {filteredPending.length}
                        </button>
                      </div>
                    </div>
                    {filteredPending.map((service, idx) => (
                      <div key={service.id} className={`px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-amber-950/20 transition-colors ${reviewingService?.id === service.id ? 'bg-amber-950/40 border-l-2 border-amber-500' : ''}`}>
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-[10px] text-slate-600 w-5">{idx + 1}.</span>
                          <span className="text-sm text-white truncate font-medium">{service.name}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded flex-shrink-0 ${service.genderApplicable === 'male' ? 'bg-blue-500/10 text-blue-400' : service.genderApplicable === 'female' ? 'bg-pink-500/10 text-pink-400' : 'bg-slate-800 text-slate-500'}`}>
                            {service.genderApplicable === 'male' ? 'Men' : service.genderApplicable === 'female' ? 'Women' : 'All'}
                          </span>
                          {service.subCategory && <span className="text-[10px] text-indigo-400/60 flex-shrink-0">{service.subCategory}</span>}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 text-xs">
                          <span className="flex items-center gap-0.5"><Clock className="w-3 h-3 text-slate-500" />{service.duration}m</span>
                          <span className="text-emerald-400 font-bold flex items-center gap-0.5"><IndianRupee className="w-3 h-3" />{service.price.toLocaleString('en-IN')}</span>
                          <button onClick={() => { setReviewIndex(idx); handleOpenReview(service); }} className="px-2 py-1 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 rounded text-xs font-bold transition-colors">Review</button>
                          <button onClick={() => handleRejectService(service.id)} className="text-red-400/60 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Main Layout: Sidebar + Content ─── */}
      <div className="flex gap-5">
        {/* ─── Desktop Category Sidebar ─── */}
        <div ref={categoryPanelRef} className="hidden lg:block w-64 flex-shrink-0">
          <div className="sticky top-4 bg-slate-900/70 border border-slate-700 rounded-2xl overflow-hidden">
            {/* Category search */}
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
              {/* All */}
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
          {/* ─── Mobile Category Selector ─── */}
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

              {/* Show inactive + Advanced toggle */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer whitespace-nowrap">
                  <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="rounded border-slate-600 h-3.5 w-3.5" />
                  Inactive
                </label>
                <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${showFilters ? 'bg-indigo-600/20 text-indigo-300' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                  <Filter className="w-3.5 h-3.5" /> Filters
                </button>
              </div>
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
                  onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setSelectedSubCategory('all'); setGenderFilter('all'); setPriceRange([0, maxPrice]); }}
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
                {searchQuery ? 'Try a different search term or clear filters' : 'Add your first service to get started'}
              </p>
            </div>
          ) : viewMode === 'flat' ? (
            /* ── Flat list view ── */
            <div className="bg-slate-900/50 border border-slate-700 rounded-2xl overflow-hidden divide-y divide-slate-800">
              {sortedServices.map(service => (
                <ServiceRow key={service.id} service={service} genderOptions={genderOptions} formatCurrency={formatCurrency} onEdit={handleOpenEdit} onDuplicate={handleOpenDuplicate} onToggleStatus={handleToggleStatus} />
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
                  const sub = s.subCategory || '—';
                  if (!subGrouped[sub]) subGrouped[sub] = [];
                  subGrouped[sub].push(s);
                });
                const subKeys = Object.keys(subGrouped).sort((a, b) => a === '—' ? 1 : b === '—' ? -1 : a.localeCompare(b));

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
                            {subKeys.length > 1 && subCat !== '—' && (
                              <div className="px-5 py-2 bg-slate-800/30 border-b border-slate-800">
                                <span className="text-xs font-semibold text-indigo-400/70 uppercase tracking-wider">{subCat}</span>
                              </div>
                            )}
                            <div className="divide-y divide-slate-800/60">
                              {subGrouped[subCat].map(service => (
                                <ServiceRow key={service.id} service={service} genderOptions={genderOptions} formatCurrency={formatCurrency} onEdit={handleOpenEdit} onDuplicate={handleOpenDuplicate} onToggleStatus={handleToggleStatus} />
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

      {/* Edit/Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {editingService ? <Edit2 className="w-5 h-5 text-indigo-400" /> : <Plus className="w-5 h-5 text-indigo-400" />}
                {editingService ? 'Edit Service' : 'Add Service'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-700 rounded-full text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Service Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="e.g. Women's Haircut & Style"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none resize-none"
                  placeholder="Service description..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Duration (mins)</label>
                  <input
                    type="number"
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Category</label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  >
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Sub Category</label>
                <input
                  type="text"
                  value={formData.subCategory}
                  onChange={(e) => setFormData({ ...formData, subCategory: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="e.g. Cutting, Coloring, Treatment"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Base Price</label>
                  <div className="relative">
                    <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="number"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Member Price</label>
                  <div className="relative">
                    <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="number"
                      value={formData.memberPrice}
                      onChange={(e) => setFormData({ ...formData, memberPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Service Offered To</label>
                <div className="flex gap-2">
                  {genderOptions.map(option => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, genderApplicable: option.value })}
                      className={`flex-1 py-2 px-4 rounded-xl font-bold text-sm transition-colors ${
                        formData.genderApplicable === option.value
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-slate-800 bg-slate-800/30 flex gap-3">
              <button
                onClick={() => setIsModalOpen(false)}
                className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !formData.name}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Review Modal ─── */}
      {reviewingService && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-amber-500/30 overflow-hidden">
            {/* Header with progress */}
            <div className="border-b border-slate-800 bg-amber-950/30">
              <div className="px-5 pt-4 pb-2 flex justify-between items-center">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-400" />
                  Review Service
                </h3>
                <button onClick={() => setReviewingService(null)} className="p-2 hover:bg-slate-700 rounded-full text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {/* Progress bar + counter */}
              <div className="px-5 pb-3 flex items-center gap-3">
                <div className="flex-1 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-amber-500 h-full rounded-full transition-all duration-300"
                    style={{ width: `${filteredPending.length > 0 ? ((reviewIndex + 1) / filteredPending.length) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-xs text-slate-400 font-bold whitespace-nowrap">
                  {reviewIndex + 1} of {filteredPending.length}
                  {reviewCategoryFilter !== 'all' && <span className="text-amber-400/60 ml-1">in {reviewCategoryFilter}</span>}
                </span>
              </div>
            </div>

            {/* Form */}
            <div className="p-5 space-y-3.5 max-h-[55vh] overflow-y-auto">
              {/* Change Detection Feedback */}
              {reviewChanges.length > 0 && (
                <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-xl p-3">
                  <p className="text-xs font-bold text-indigo-300 mb-1.5 flex items-center gap-1"><ArrowRight className="w-3.5 h-3.5" /> Changes:</p>
                  {reviewChanges.map((change, i) => (
                    <p key={i} className="text-xs text-indigo-200/70 ml-5">{change}</p>
                  ))}
                </div>
              )}

              {/* Error feedback */}
              {reviewFeedback.length > 0 && (
                <div className="bg-red-950/40 border border-red-500/30 rounded-xl p-3">
                  {reviewFeedback.map((msg, i) => (
                    <p key={i} className="text-xs text-red-300">{msg}</p>
                  ))}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Service Name</label>
                <input
                  type="text"
                  value={reviewForm.name}
                  onChange={(e) => setReviewForm({ ...reviewForm, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Description</label>
                <textarea
                  value={reviewForm.description}
                  onChange={(e) => setReviewForm({ ...reviewForm, description: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-amber-500 outline-none resize-none"
                  placeholder="Service description..."
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Duration</label>
                  <input
                    type="number"
                    value={reviewForm.duration}
                    onChange={(e) => setReviewForm({ ...reviewForm, duration: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white focus:border-amber-500 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Price</label>
                  <div className="relative">
                    <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                    <input
                      type="number"
                      value={reviewForm.price}
                      onChange={(e) => setReviewForm({ ...reviewForm, price: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-8 pr-3 text-white focus:border-amber-500 outline-none text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Member ₹</label>
                  <div className="relative">
                    <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                    <input
                      type="number"
                      value={reviewForm.memberPrice}
                      onChange={(e) => setReviewForm({ ...reviewForm, memberPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-8 pr-3 text-white focus:border-amber-500 outline-none text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Category</label>
                  <select
                    value={reviewForm.categoryId}
                    onChange={(e) => setReviewForm({ ...reviewForm, categoryId: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white focus:border-amber-500 outline-none text-sm"
                  >
                    <option value="">Select</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Sub Category</label>
                  <input
                    type="text"
                    value={reviewForm.subCategory}
                    onChange={(e) => setReviewForm({ ...reviewForm, subCategory: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white focus:border-amber-500 outline-none text-sm"
                    placeholder="e.g. Cutting"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Service Offered To</label>
                <div className="flex gap-2">
                  {genderOptions.map(option => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setReviewForm({ ...reviewForm, genderApplicable: option.value })}
                      className={`flex-1 py-2 px-3 rounded-xl font-bold text-sm transition-colors ${
                        reviewForm.genderApplicable === option.value
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer with navigation */}
            <div className="border-t border-slate-800 bg-slate-800/30">
              {/* Action row */}
              <div className="px-5 py-3 flex items-center gap-2">
                <button
                  onClick={() => handleRejectService(reviewingService.id)}
                  className="bg-red-600/20 hover:bg-red-600/40 text-red-400 font-bold py-2.5 px-4 rounded-xl flex items-center gap-1.5 text-sm"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Reject
                </button>
                <div className="flex-1" />
                {/* Nav: Prev */}
                <button
                  onClick={() => handleReviewNav('prev')}
                  disabled={reviewIndex <= 0}
                  className="p-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Previous service"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {/* Skip */}
                <button
                  onClick={() => handleReviewNav('next')}
                  disabled={reviewIndex >= filteredPending.length - 1}
                  className="bg-slate-700 hover:bg-slate-600 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-1.5 text-sm disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Skip to next"
                >
                  <SkipForward className="w-3.5 h-3.5" /> Skip
                </button>
                {/* Approve & Next */}
                <button
                  onClick={handleApproveService}
                  disabled={reviewSaving || !reviewForm.name || !reviewForm.price}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-5 rounded-xl flex items-center gap-1.5 disabled:opacity-50 text-sm transition-colors"
                >
                  {reviewSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {reviewIndex < filteredPending.length - 1 ? 'Approve & Next' : 'Approve'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
