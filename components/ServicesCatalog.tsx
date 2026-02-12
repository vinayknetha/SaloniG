import React, { useState, useEffect } from 'react';
import { Scissors, Search, Plus, Edit2, X, Save, Loader2, IndianRupee, Clock, Filter, Check, Trash2, Copy, Download, Upload, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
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
}

interface ServicesCatalogProps {
  businessId?: string;
}

export const ServicesCatalog: React.FC<ServicesCatalogProps> = ({ businessId }) => {
  const toast = useToast();
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showInactive, setShowInactive] = useState(true);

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
  }, [businessId]);

  const fetchServices = async () => {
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
  };

  const fetchCategories = async () => {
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
  };

  // Filter services
  const filteredServices = services.filter(service => {
    const matchesSearch = service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      service.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      service.code?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || service.categoryCode === selectedCategory;
    const matchesStatus = showInactive || service.status === 'active';
    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Group by category
  const groupedServices = filteredServices.reduce<Record<string, Service[]>>((acc, service) => {
    const category = service.category || 'Other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(service);
    return acc;
  }, {} as Record<string, Service[]>);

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

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch(`/api/services/bulk-template?businessId=${businessId}`);
      if (!response.ok) throw new Error('Failed to download');
      // Extract filename from Content-Disposition header
      const disposition = response.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/);
      const filename = filenameMatch ? filenameMatch[1] : 'services_template.xlsx';

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Downloaded', 'Template downloaded — fill it out and upload!');
    } catch {
      toast.error('Error', 'Failed to download template');
    }
  };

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
        if (data.created > 0) fetchServices();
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
        fetchServices();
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
        fetchServices();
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
      {/* Header */}
      <div className="bg-slate-900/50 border border-indigo-500/20 rounded-3xl p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-500/10 rounded-2xl">
              <Scissors className="w-8 h-8 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Services Catalog</h2>
              <p className="text-slate-400">Manage your global service offerings</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-black text-indigo-400">{services.filter(s => s.status === 'active').length}</span>
            <span className="text-slate-500 text-sm">Active Services</span>
            <button
              onClick={handleDownloadTemplate}
              className="ml-4 bg-slate-700 hover:bg-slate-600 text-white font-bold px-3 py-2 rounded-xl flex items-center gap-2 text-sm"
              title="Download Excel template"
            >
              <Download className="w-4 h-4" />
              Template
            </button>
            <label
              className={`bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl flex items-center gap-2 text-sm cursor-pointer ${
                uploading ? 'opacity-50 pointer-events-none' : ''
              }`}
              title="Upload services from Excel"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Upload
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleUploadFile}
                className="hidden"
                disabled={uploading}
              />
            </label>
            <button
              onClick={handleOpenAdd}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Service
            </button>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
            <input
              type="text"
              placeholder="Search services..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
            <Filter className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              All
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.code)}
                className={`px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-colors ${
                  selectedCategory === cat.code
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Show Inactive Toggle */}
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-slate-600"
            />
            Show Inactive
          </label>
        </div>
      </div>

      {/* Upload Result Banner */}
      {uploadResult && (
        <div className="bg-slate-900/50 border border-slate-700 rounded-2xl p-4 mb-6 animate-in slide-in-from-top duration-300">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-5 h-5 text-indigo-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-white font-bold text-sm">Upload Results</p>
                <div className="flex items-center gap-4 mt-1">
                  {uploadResult.created > 0 && (
                    <span className="flex items-center gap-1 text-emerald-400 text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      {uploadResult.created} created
                    </span>
                  )}
                  {uploadResult.unchanged > 0 && (
                    <span className="flex items-center gap-1 text-slate-400 text-sm">
                      {uploadResult.unchanged} unchanged
                    </span>
                  )}
                  {uploadResult.skipped > 0 && (
                    <span className="flex items-center gap-1 text-amber-400 text-sm">
                      <AlertCircle className="w-4 h-4" />
                      {uploadResult.skipped} skipped
                    </span>
                  )}
                  {uploadResult.tampered && (
                    <span className="flex items-center gap-1 text-red-400 text-sm font-bold">
                      <AlertCircle className="w-4 h-4" />
                      Template modified
                    </span>
                  )}
                </div>
                {uploadResult.errors.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {uploadResult.errors.map((err, i) => (
                      <p key={i} className="text-xs text-amber-300/70">{err}</p>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => setUploadResult(null)}
              className="p-1 hover:bg-slate-700 rounded-lg text-slate-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Services List */}
      {filteredServices.length === 0 ? (
        <div className="bg-slate-900/50 border border-slate-700 rounded-3xl p-12 text-center">
          <Scissors className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">No Services Found</h3>
          <p className="text-slate-400">
            {searchQuery ? 'Try a different search term' : 'Add your first service to get started'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {(Object.entries(groupedServices) as [string, Service[]][]).map(([category, categoryServices]) => (
            <div key={category} className="bg-slate-900/50 border border-slate-700 rounded-3xl overflow-hidden">
              {/* Category Header */}
              <div className="bg-slate-800/50 px-6 py-4 border-b border-slate-700">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">{category}</h3>
                  <span className="text-slate-500 text-sm">{categoryServices.length} services</span>
                </div>
              </div>

              {/* Services in Category */}
              <div className="divide-y divide-slate-800">
                {categoryServices.map(service => (
                  <div
                    key={service.id}
                    className={`p-4 sm:p-6 hover:bg-slate-800/30 transition-colors ${
                      service.status !== 'active' ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-lg font-bold text-white truncate">{service.name}</h4>
                          <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded">
                            {service.code}
                          </span>
                          {service.status !== 'active' && (
                            <span className="text-xs text-red-400 bg-red-500/10 px-2 py-0.5 rounded">
                              Inactive
                            </span>
                          )}
                        </div>
                        {service.description && (
                          <p className="text-slate-400 text-sm mb-2 line-clamp-2">{service.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-sm">
                          <span className="flex items-center gap-1 text-slate-500">
                            <Clock className="w-4 h-4" />
                            {service.duration} mins
                          </span>
                          <span className="text-slate-500">
                            {genderOptions.find(g => g.value === service.genderApplicable)?.label || 'All'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="flex items-center gap-1 text-xl font-black text-emerald-400">
                            <IndianRupee className="w-4 h-4" />
                            {service.price.toLocaleString('en-IN')}
                          </div>
                          {service.memberPrice && service.memberPrice < service.price && (
                            <div className="text-xs text-indigo-400">
                              Member: {formatCurrency(service.memberPrice)}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(service)}
                            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
                            title="Edit service"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenDuplicate(service)}
                            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
                            title="Duplicate service"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleToggleStatus(service)}
                            className={`p-2 rounded-lg transition-colors ${
                              service.status === 'active'
                                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                                : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                            }`}
                            title={service.status === 'active' ? 'Deactivate service' : 'Activate service'}
                          >
                            {service.status === 'active' ? (
                              <Trash2 className="w-4 h-4" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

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
    </div>
  );
};
