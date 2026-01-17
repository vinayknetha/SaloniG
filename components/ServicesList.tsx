import React, { useState, useEffect } from 'react';
import { Scissors, Clock, IndianRupee, Loader2, Search, Tag } from 'lucide-react';

interface Service {
  id: string;
  code?: string;
  name: string;
  description?: string;
  duration?: number;
  price: number;
  memberPrice?: number;
  category?: string;
  categoryCode?: string;
}

interface ServicesListProps {
  storeId?: string;
  storeName?: string;
  businessId?: string;
}

export const ServicesList: React.FC<ServicesListProps> = ({ storeId, storeName, businessId }) => {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    // Don't fetch until businessId is available to ensure tenant isolation
    if (!businessId) {
      setServices([]);
      setLoading(false);
      return;
    }

    const fetchServices = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (storeId) params.append('storeId', storeId);
        params.append('businessId', businessId);
        const url = `/api/services?${params.toString()}`;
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
    fetchServices();
  }, [storeId, businessId]);

  // Get unique categories
  const categories = ['all', ...new Set(services.map(s => s.category).filter(Boolean))];

  // Filter services
  const filteredServices = services.filter(service => {
    const matchesSearch = service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      service.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || service.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Group services by category
  const groupedServices = filteredServices.reduce<Record<string, Service[]>>((acc, service) => {
    const category = service.category || 'Other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(service);
    return acc;
  }, {});

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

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
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-indigo-500/10 rounded-2xl">
              <Scissors className="w-8 h-8 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Services & Pricing</h2>
              <p className="text-slate-400">{storeName || 'All Services'}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-black text-indigo-400">{services.length}</p>
            <p className="text-slate-500 text-sm">Services</p>
          </div>
        </div>

        {/* Search and Filter */}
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
          {categories.length > 2 && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Services List */}
      {filteredServices.length === 0 ? (
        <div className="bg-slate-900/50 border border-slate-700 rounded-3xl p-12 text-center">
          <Scissors className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">No Services Found</h3>
          <p className="text-slate-400">
            {searchQuery ? 'Try a different search term' : 'No services available for this store'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {(Object.entries(groupedServices) as [string, Service[]][]).map(([category, categoryServices]) => (
            <div key={category} className="bg-slate-900/50 border border-slate-700 rounded-3xl overflow-hidden">
              {/* Category Header */}
              <div className="bg-slate-800/50 px-6 py-4 border-b border-slate-700">
                <div className="flex items-center gap-3">
                  <Tag className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-lg font-bold text-white">{category}</h3>
                  <span className="text-slate-500 text-sm">({categoryServices.length} services)</span>
                </div>
              </div>

              {/* Services in Category */}
              <div className="divide-y divide-slate-800">
                {categoryServices.map(service => (
                  <div key={service.id} className="p-4 sm:p-6 hover:bg-slate-800/30 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h4 className="text-lg font-bold text-white mb-1">{service.name}</h4>
                        {service.description && (
                          <p className="text-slate-400 text-sm mb-2">{service.description}</p>
                        )}
                        {service.duration && (
                          <div className="flex items-center gap-2 text-slate-500 text-sm">
                            <Clock className="w-4 h-4" />
                            <span>{service.duration} mins</span>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 text-2xl font-black text-emerald-400">
                          <IndianRupee className="w-5 h-5" />
                          {service.price.toLocaleString('en-IN')}
                        </div>
                        {service.memberPrice && service.memberPrice < service.price && (
                          <div className="text-sm text-indigo-400 mt-1">
                            Member: {formatCurrency(service.memberPrice)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
