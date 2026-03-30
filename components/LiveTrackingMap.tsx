import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Store } from '../types';
import { MapPin, Users, AlertTriangle, RefreshCw, Navigation, Clock, Circle, User, ChevronDown, Eye, FileWarning, Search, Filter, ArrowUpDown, X, UserCheck, UserX, DoorOpen, DoorClosed, Building2 } from 'lucide-react';
import { TrackingAnomalies } from './TrackingAnomalies';
import { StoreStatusWidget } from './StoreStatusWidget';

interface EmployeeLocation {
  staffId: string;
  employeeName: string;
  employeeCode: string;
  designation: string;
  photoUrl: string | null;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  isWithinGeofence: boolean;
  distanceFromStoreMeters: number;
  lastUpdated: Date;
  trackingReason: string;
  sessionStartedAt: Date;
  hasActiveViolation: boolean;
}

interface StoreInfo {
  storeId: string;
  storeName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}

interface LiveTrackingData {
  storeInfo: StoreInfo;
  employees: EmployeeLocation[];
}

interface StoreSummary {
  storeId: string;
  storeName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  activeEmployees: number;
  employeesOutsideGeofence: number;
}

interface LiveTrackingMapProps {
  stores: Store[];
  selectedStoreId?: string;
  onStoreSelect?: (storeId: string) => void;
  onNavigateToStoreOps?: (storeId?: string) => void;
  currentUserId?: string;
}

export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({
  stores,
  selectedStoreId,
  onStoreSelect,
  onNavigateToStoreOps,
  currentUserId
}) => {
  const [topTab, setTopTab] = useState<'stores' | 'staff'>('stores');
  const [activeTab, setActiveTab] = useState<'map' | 'anomalies'>('map');
  const [liveData, setLiveData] = useState<LiveTrackingData | null>(null);
  const [storeSummaries, setStoreSummaries] = useState<StoreSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30); // seconds
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Employee filters
  const [searchQuery, setSearchQuery] = useState('');
  const [geofenceFilter, setGeofenceFilter] = useState<'all' | 'inside' | 'outside'>('all');
  const [designationFilter, setDesignationFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'distance' | 'time'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showFilters, setShowFilters] = useState(false);

  // Fetch live data for a single store
  const fetchStoreLiveData = useCallback(async (storeId: string) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await fetch(`/api/location/live/${storeId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch live tracking data');
      }
      
      const result = await response.json();
      setLiveData(result.data);
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tracking data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch summary for all stores
  const fetchAllStoresSummary = useCallback(async () => {
    if (stores.length === 0) return;
    
    try {
      setIsLoading(true);
      setError(null);
      
      const storeIds = stores.map(s => s.storeId || s.id).filter(Boolean).join(',');
      const response = await fetch(`/api/location/live-summary?storeIds=${storeIds}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch store summaries');
      }
      
      const result = await response.json();
      setStoreSummaries(result.data);
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load store summaries');
    } finally {
      setIsLoading(false);
    }
  }, [stores]);

  // Auto-refresh effect
  useEffect(() => {
    if (autoRefresh) {
      if (selectedStoreId) {
        fetchStoreLiveData(selectedStoreId);
        intervalRef.current = setInterval(() => {
          fetchStoreLiveData(selectedStoreId);
        }, refreshInterval * 1000);
      } else {
        fetchAllStoresSummary();
        intervalRef.current = setInterval(() => {
          fetchAllStoresSummary();
        }, refreshInterval * 1000);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [autoRefresh, refreshInterval, selectedStoreId, fetchStoreLiveData, fetchAllStoresSummary]);

  // Manual refresh
  const handleRefresh = () => {
    if (selectedStoreId) {
      fetchStoreLiveData(selectedStoreId);
    } else {
      fetchAllStoresSummary();
    }
  };

  // Get unique designations from employee data
  const uniqueDesignations = useMemo(() => {
    if (!liveData?.employees) return [];
    const designations = new Set(liveData.employees.map(e => e.designation || 'Staff'));
    return Array.from(designations).sort();
  }, [liveData?.employees]);

  // Filter and sort employees
  const filteredEmployees = useMemo(() => {
    if (!liveData?.employees) return [];

    let filtered = [...liveData.employees];

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(e =>
        e.employeeName.toLowerCase().includes(query) ||
        e.employeeCode.toLowerCase().includes(query) ||
        (e.designation || '').toLowerCase().includes(query)
      );
    }

    // Geofence filter
    if (geofenceFilter === 'inside') {
      filtered = filtered.filter(e => e.isWithinGeofence);
    } else if (geofenceFilter === 'outside') {
      filtered = filtered.filter(e => !e.isWithinGeofence);
    }

    // Designation filter
    if (designationFilter !== 'all') {
      filtered = filtered.filter(e => (e.designation || 'Staff') === designationFilter);
    }

    // Sorting
    filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.employeeName.localeCompare(b.employeeName);
          break;
        case 'distance':
          comparison = a.distanceFromStoreMeters - b.distanceFromStoreMeters;
          break;
        case 'time':
          comparison = new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [liveData?.employees, searchQuery, geofenceFilter, designationFilter, sortBy, sortOrder]);

  // Reset filters
  const resetFilters = () => {
    setSearchQuery('');
    setGeofenceFilter('all');
    setDesignationFilter('all');
    setSortBy('name');
    setSortOrder('asc');
  };

  // Check if any filters are active
  const hasActiveFilters = searchQuery || geofenceFilter !== 'all' || designationFilter !== 'all';

  // Calculate time since last update
  const getTimeSinceUpdate = (date: Date) => {
    const now = new Date();
    const diff = Math.floor((now.getTime() - new Date(date).getTime()) / 1000);
    
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
  };

  // Render store card for summary view
  const renderStoreCard = (summary: StoreSummary) => {
    const hasViolations = summary.employeesOutsideGeofence > 0;
    
    return (
      <div
        key={summary.storeId}
        onClick={() => onStoreSelect?.(summary.storeId)}
        className={`bg-slate-900 border rounded-2xl p-5 cursor-pointer transition-all hover:border-indigo-500/50 hover:bg-slate-800/50 ${
          hasViolations ? 'border-orange-500/50' : 'border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-white font-bold text-lg">{summary.storeName}</h3>
            <p className="text-slate-500 text-xs mt-1">
              Geofence: {summary.geofenceRadiusMeters}m radius
            </p>
          </div>
          <div className={`p-2 rounded-xl ${hasViolations ? 'bg-orange-500/10' : 'bg-green-500/10'}`}>
            {hasViolations ? (
              <AlertTriangle className="w-5 h-5 text-orange-400" />
            ) : (
              <Circle className="w-5 h-5 text-green-400" />
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-800/50 rounded-xl p-3">
            <div className="flex items-center gap-2 mb-1">
              <Users className="w-4 h-4 text-indigo-400" />
              <span className="text-slate-400 text-xs uppercase font-bold">Active</span>
            </div>
            <p className="text-2xl font-black text-white">{summary.activeEmployees ?? 0}</p>
          </div>

          <div className={`rounded-xl p-3 ${
            hasViolations ? 'bg-orange-900/20' : 'bg-slate-800/50'
          }`}>
            <div className="flex items-center gap-2 mb-1">
              <MapPin className="w-4 h-4 text-orange-400" />
              <span className="text-slate-400 text-xs uppercase font-bold">Outside</span>
            </div>
            <p className={`text-2xl font-black ${
              hasViolations ? 'text-orange-400' : 'text-white'
            }`}>{summary.employeesOutsideGeofence ?? 0}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-slate-500 text-xs">Click to view live map</span>
          <Eye className="w-4 h-4 text-slate-500" />
        </div>
      </div>
    );
  };

  // Render employee marker in the visual map representation
  const renderEmployeeMarker = (employee: EmployeeLocation, storeInfo: StoreInfo) => {
    const isOutside = !employee.isWithinGeofence;
    
    return (
      <div
        key={employee.staffId}
        className={`flex items-center gap-3 p-3 rounded-xl ${
          isOutside 
            ? 'bg-orange-900/20 border border-orange-500/30' 
            : employee.hasActiveViolation 
              ? 'bg-red-900/20 border border-red-500/30'
              : 'bg-slate-800/50 border border-slate-700'
        }`}
      >
        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${
          isOutside ? 'bg-orange-600' : 'bg-indigo-600'
        }`}>
          {employee.photoUrl ? (
            <img src={employee.photoUrl} alt={employee.employeeName} className="w-full h-full rounded-full object-cover" />
          ) : (
            employee.employeeName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-white font-bold text-sm truncate">{employee.employeeName}</p>
            {employee.hasActiveViolation && (
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
            )}
          </div>
          <p className="text-slate-400 text-xs">{employee.designation || 'Staff'}</p>
        </div>
        
        <div className="text-right flex-shrink-0">
          <div className={`flex items-center gap-1 text-xs font-bold ${
            isOutside ? 'text-orange-400' : 'text-green-400'
          }`}>
            <MapPin className="w-3 h-3" />
            {isOutside 
              ? `${Math.round(employee.distanceFromStoreMeters)}m away`
              : 'In zone'
            }
          </div>
          <p className="text-slate-500 text-xs mt-0.5">
            {getTimeSinceUpdate(employee.lastUpdated)}
          </p>
        </div>
      </div>
    );
  };

  // Render visual map (placeholder for actual map integration)
  const renderVisualMap = () => {
    if (!liveData) return null;

    const { storeInfo, employees } = liveData;
    const insideCount = employees.filter(e => e.isWithinGeofence).length;
    const outsideCount = employees.filter(e => !e.isWithinGeofence).length;
    const violationCount = employees.filter(e => e.hasActiveViolation).length;

    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
        {/* Map Header */}
        <div className="p-4 border-b border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <button
                onClick={() => onStoreSelect?.('')}
                className="text-slate-400 hover:text-white transition-colors text-sm"
              >
                ← Back to all stores
              </button>
              <h2 className="text-white font-bold">{storeInfo.storeName}</h2>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 text-xs justify-center sm:justify-end">
              <span className="text-green-400 flex items-center gap-1">
                <Circle className="w-2 h-2 fill-current" /> {insideCount} inside
              </span>
              <span className="text-orange-400 flex items-center gap-1">
                <Circle className="w-2 h-2 fill-current" /> {outsideCount} outside
              </span>
              {violationCount > 0 && (
                <span className="text-red-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> {violationCount} violations
                </span>
              )}
            </div>
          </div>

          {/* Employee Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name or code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Geofence Filters */}
            <div className="flex gap-1 bg-slate-800 rounded-xl p-1">
              <button
                onClick={() => setGeofenceFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  geofenceFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All ({employees.length})
              </button>
              <button
                onClick={() => setGeofenceFilter('inside')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 ${
                  geofenceFilter === 'inside' ? 'bg-green-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserCheck className="w-3 h-3" />
                Inside ({insideCount})
              </button>
              <button
                onClick={() => setGeofenceFilter('outside')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 ${
                  geofenceFilter === 'outside' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserX className="w-3 h-3" />
                Outside ({outsideCount})
              </button>
            </div>

            {/* More Filters Toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                showFilters || hasActiveFilters ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Filter className="w-4 h-4" />
              Filters
              {hasActiveFilters && (
                <span className="w-2 h-2 rounded-full bg-orange-400" />
              )}
            </button>
          </div>

          {/* Extended Filters Panel */}
          {showFilters && (
            <div className="mt-3 p-3 bg-slate-800/50 rounded-xl border border-slate-700 flex flex-wrap items-center gap-4">
              {/* Designation Filter */}
              <div className="flex items-center gap-2">
                <label className="text-slate-400 text-xs font-bold">Role:</label>
                <select
                  value={designationFilter}
                  onChange={(e) => setDesignationFilter(e.target.value)}
                  className="bg-slate-700 text-white text-xs rounded-lg px-3 py-1.5 border-none outline-none"
                >
                  <option value="all">All Roles</option>
                  {uniqueDesignations.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Sort Options */}
              <div className="flex items-center gap-2">
                <label className="text-slate-400 text-xs font-bold">Sort by:</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'name' | 'distance' | 'time')}
                  className="bg-slate-700 text-white text-xs rounded-lg px-3 py-1.5 border-none outline-none"
                >
                  <option value="name">Name</option>
                  <option value="distance">Distance</option>
                  <option value="time">Last Update</option>
                </select>
                <button
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="p-1.5 bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
                  title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
                >
                  <ArrowUpDown className={`w-4 h-4 ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Reset Filters */}
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="ml-auto text-xs text-orange-400 hover:text-orange-300 font-bold flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Reset Filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Visual Map Placeholder - In production, integrate with Leaflet or Google Maps */}
        <div className="relative h-80 bg-slate-950 flex items-center justify-center">
          {/* Store Geofence Circle Visualization */}
          <div className="relative">
            {/* Geofence circle */}
            <div 
              className="w-48 h-48 rounded-full border-2 border-dashed border-indigo-500/50 flex items-center justify-center"
              title={`${storeInfo.geofenceRadiusMeters}m geofence`}
            >
              {/* Store center marker */}
              <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center shadow-lg shadow-indigo-600/30">
                <Navigation className="w-4 h-4 text-white" />
              </div>
            </div>
            
            {/* Employee dots positioned around the circle */}
            {filteredEmployees.map((emp, idx) => {
              const angle = (idx / Math.max(filteredEmployees.length, 1)) * 2 * Math.PI;
              const radius = emp.isWithinGeofence ? 60 : 110; // Inside or outside the visual circle
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;

              return (
                <div
                  key={emp.staffId}
                  className={`absolute w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-125 ${
                    emp.isWithinGeofence ? 'bg-green-500' : 'bg-orange-500'
                  } ${emp.hasActiveViolation ? 'ring-2 ring-red-500 ring-offset-2 ring-offset-slate-950' : ''}`}
                  style={{
                    left: `calc(50% + ${x}px)`,
                    top: `calc(50% + ${y}px)`
                  }}
                  title={`${emp.employeeName} - ${emp.isWithinGeofence ? 'Inside' : `${Math.round(emp.distanceFromStoreMeters)}m away`}`}
                >
                  {emp.employeeName.charAt(0)}
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="absolute bottom-4 left-4 bg-slate-800/80 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-3 h-3 rounded-full bg-indigo-600" />
              <span className="text-slate-300">Store Location</span>
            </div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-slate-300">Inside Geofence</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-500" />
              <span className="text-slate-300">Outside Geofence</span>
            </div>
          </div>

          {/* Geofence radius label */}
          <div className="absolute top-4 right-4 bg-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-300">
            Geofence: {storeInfo.geofenceRadiusMeters}m radius
          </div>
        </div>

        {/* Employee List */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider">
              Tracked Employees
            </h3>
            <span className="text-slate-500 text-xs">
              {hasActiveFilters
                ? `Showing ${filteredEmployees.length} of ${employees.length}`
                : `${employees.length} employees`
              }
            </span>
          </div>

          {employees.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No employees currently being tracked</p>
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No employees match your filters</p>
              <button
                onClick={resetFilters}
                className="text-indigo-400 hover:text-indigo-300 text-sm mt-2"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredEmployees.map(emp => renderEmployeeMarker(emp, storeInfo))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <MapPin className="w-6 h-6 text-white" />
            </div>
            Tracking
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Store operations & real-time staff location monitoring
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Auto-refresh toggle */}
          {topTab === 'staff' && activeTab === 'map' && (
            <div className="flex items-center gap-2 bg-slate-800 rounded-xl px-3 py-2">
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`text-xs font-bold ${autoRefresh ? 'text-green-400' : 'text-slate-400'}`}
              >
                Auto-refresh: {autoRefresh ? 'ON' : 'OFF'}
              </button>
              {autoRefresh && (
                <select
                  value={refreshInterval}
                  onChange={(e) => setRefreshInterval(Number(e.target.value))}
                  className="bg-slate-700 text-white text-xs rounded-lg px-2 py-1 border-none outline-none"
                >
                  <option value={15}>15s</option>
                  <option value={30}>30s</option>
                  <option value={60}>1m</option>
                </select>
              )}
            </div>
          )}

          {/* Manual refresh */}
          {topTab === 'staff' && activeTab === 'map' && (
            <button
              onClick={handleRefresh}
              disabled={isLoading}
              className="bg-slate-800 hover:bg-slate-700 text-white p-2 rounded-xl transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Top-level Tabs: Stores / Staff */}
      <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl w-fit">
        <button
          onClick={() => setTopTab('stores')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold text-sm transition-colors ${
            topTab === 'stores'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Stores
        </button>
        <button
          onClick={() => setTopTab('staff')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold text-sm transition-colors ${
            topTab === 'staff'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          Staff
        </button>
      </div>

      {/* ─── Stores Tab ─── */}
      {topTab === 'stores' && (
        <div className="max-w-2xl">
          <StoreStatusWidget
            stores={stores}
            onStoreClick={(storeId) => {
              onNavigateToStoreOps?.(storeId);
            }}
          />
        </div>
      )}

      {/* ─── Staff Tab ─── */}
      {topTab === 'staff' && (
        <>
          {/* Sub-tabs: Live Map / Anomalies */}
          <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl w-fit">
            <button
              onClick={() => setActiveTab('map')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
                activeTab === 'map'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              <MapPin className="w-4 h-4" />
              Live Map
            </button>
            <button
              onClick={() => setActiveTab('anomalies')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-colors ${
                activeTab === 'anomalies'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              <FileWarning className="w-4 h-4" />
              Anomalies
            </button>
          </div>

      {/* Last refresh indicator */}
      {lastRefresh && (
        <div className="text-slate-500 text-xs flex items-center gap-1">
          <Clock className="w-3 h-3" />
          Last updated: {lastRefresh.toLocaleTimeString()}
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="bg-red-900/20 border border-red-500/30 text-red-400 p-4 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Content */}
      {activeTab === 'map' ? (
        // Live Map Tab
        selectedStoreId && liveData ? (
          renderVisualMap()
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {storeSummaries.length === 0 && !isLoading ? (
              <div className="col-span-full text-center py-12 text-slate-500">
                <MapPin className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-lg font-medium">No store tracking data available</p>
                <p className="text-sm mt-1">Location tracking will appear when employees clock in</p>
              </div>
            ) : (
              storeSummaries.map(renderStoreCard)
            )}
          </div>
        )
      ) : (
        // Anomalies Tab
        selectedStoreId ? (
          <TrackingAnomalies
            storeId={selectedStoreId}
            currentUserId={currentUserId || ''}
          />
        ) : (
          <div className="text-center py-12">
            <FileWarning className="w-12 h-12 mx-auto mb-3 text-slate-500 opacity-50" />
            <p className="text-slate-400 font-medium">Select a store to view anomalies</p>
            <p className="text-slate-500 text-sm mt-1">Choose a store from the Live Map tab first</p>
          </div>
        )
      )}
        </>
      )}
    </div>
  );
};
