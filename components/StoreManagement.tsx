
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Store, Employee } from '../types';
import { Store as StoreIcon, MapPin, Phone, Plus, Edit2, Power, X, Save, Building2, User, Users, Check, Search, Clock, Settings, Scissors, Loader2, IndianRupee, Navigation, RefreshCw, ExternalLink, Package, AlertTriangle, Minus, KeyRound } from 'lucide-react';
import { useToast } from '../src/contexts';
import { geocodeAddress, getStaticMapUrl, isValidCoordinate, GEOCODE_DEBOUNCE_MS } from '../src/utils/geocoding';
import { isGoogleMapsUrl, isShortMapsUrl, parseCoordsFromMapsUrl } from '../src/utils/parseGoogleMapsUrl';
import { useTimezone } from '../src/hooks';

interface Service {
  id: string;
  name: string;
  price: number;
  duration?: number;
  category?: string;
  description?: string;
}

interface StoreService {
  serviceId: string;
  isAvailable: boolean;
  customPrice?: number;
}

interface Product {
  id: string;
  name: string;
  category: string;
  brand: string;
  sku: string;
  unit: string;
  mrp: number;
  sellingPrice: number;
  isActive: boolean;
}

interface StoreProductInventory {
  productId: string;
  currentStock: number;
  reorderLevel: number;
  maxStockLevel: number;
}

interface StoreManagementProps {
  stores: Store[];
  staff: Employee[];
  businessId?: string;
  onAddStore: (store: Omit<Store, 'id'>) => void;
  onUpdateStore: (store: Store) => void;
  onUpdateStaffStore: (employeeId: string, storeId: string | undefined) => void;
  onViewEmployee?: (employee: Employee) => void;
}

type EditTab = 'profile' | 'timings' | 'config' | 'services' | 'products' | 'manager' | 'openclose';

interface StaffPermission {
  staffId: string;
  userId: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
  designation: string;
  canOpenStore: boolean;
  canCloseStore: boolean;
}

interface AvailableManager {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  userType: string;
  staffId: string;
  employeeCode: string;
  designation: string;
  isCurrentManager: boolean;
}

export const StoreManagement: React.FC<StoreManagementProps> = ({ stores, staff, businessId, onAddStore, onUpdateStore, onUpdateStaffStore, onViewEmployee }) => {
  const toast = useToast();
  const { tz } = useTimezone();
  // Store Modal State
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [activeEditTab, setActiveEditTab] = useState<EditTab>('profile');
  const [storeFormData, setStoreFormData] = useState({
    name: '',
    address: '',
    phone: '',
    isActive: true,
    latitude: undefined as number | undefined,
    longitude: undefined as number | undefined,
    city: '',
    state: '',
    pincode: '',
    googleMapsUrl: ''
  });

  // Geocoding state
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const geocodeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Google Maps URL import state
  const [mapsUrl, setMapsUrl] = useState('');
  const [mapsUrlStatus, setMapsUrlStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [mapsUrlMessage, setMapsUrlMessage] = useState('');

  // Store Timings State - per day
  const DAYS_OF_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const DAY_LABELS: Record<string, string> = {
    monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday',
    friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday'
  };

  const defaultDayHours = {
    monday: { open: '09:00', close: '21:00', isOpen: true },
    tuesday: { open: '09:00', close: '21:00', isOpen: true },
    wednesday: { open: '09:00', close: '21:00', isOpen: true },
    thursday: { open: '09:00', close: '21:00', isOpen: true },
    friday: { open: '09:00', close: '21:00', isOpen: true },
    saturday: { open: '09:00', close: '21:00', isOpen: true },
    sunday: { open: '10:00', close: '18:00', isOpen: true }
  };

  const [storeTimings, setStoreTimings] = useState<Record<string, { open: string; close: string; isOpen: boolean }>>(defaultDayHours);

  // Store Config State
  const [storeConfig, setStoreConfig] = useState({
    autoCloseEnabled: true,
    autoCloseAfterMinutes: 120
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Services State
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [storeServices, setStoreServices] = useState<StoreService[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [serviceSearch, setServiceSearch] = useState('');
  const [savingServices, setSavingServices] = useState(false);

  // Products State
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [storeProductInventory, setStoreProductInventory] = useState<Record<string, StoreProductInventory>>({});
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [savingProducts, setSavingProducts] = useState(false);
  const [editingProductStock, setEditingProductStock] = useState<string | null>(null);
  const [stockInputValue, setStockInputValue] = useState('');

  // Staff Assignment Modal State
  const [assigningStore, setAssigningStore] = useState<Store | null>(null);
  const [staffSearch, setStaffSearch] = useState('');
  const [clockedInStaff, setClockedInStaff] = useState<{ staffId: string; clockInTime: string }[]>([]);
  const [teamTab, setTeamTab] = useState<'store' | 'all'>('store');

  // Manager Assignment State
  const [availableManagers, setAvailableManagers] = useState<AvailableManager[]>([]);
  const [loadingManagers, setLoadingManagers] = useState(false);
  const [savingManager, setSavingManager] = useState(false);

  // Open/Close Permissions State
  const [staffPermissions, setStaffPermissions] = useState<StaffPermission[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);

  // Fetch all services - requires businessId for tenant isolation
  const fetchAllServices = async () => {
    if (!businessId) {
      setAllServices([]);
      return;
    }
    try {
      const url = `/api/services?businessId=${businessId}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setAllServices(data);
      }
    } catch (error) {
      console.error('Failed to fetch services:', error);
    }
  };

  // Fetch store services (returns all services with isEnabled status)
  const fetchStoreServices = async (storeId: string) => {
    setLoadingServices(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/services`);
      if (response.ok) {
        const data = await response.json();
        // API returns all services with isEnabled field
        setAllServices(data);
        // Set storeServices to track which are enabled
        setStoreServices(data.filter((s: any) => s.isEnabled).map((s: any) => ({
          serviceId: s.id,
          isAvailable: true,
          customPrice: s.customPrice
        })));
      } else {
        setStoreServices([]);
      }
    } catch (error) {
      console.error('Failed to fetch store services:', error);
      setStoreServices([]);
    } finally {
      setLoadingServices(false);
    }
  };

  // Fetch store products with inventory
  const fetchStoreProducts = async (storeId: string) => {
    if (!businessId) {
      setAllProducts([]);
      setStoreProductInventory({});
      return;
    }
    setLoadingProducts(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/products?businessId=${businessId}`);
      if (response.ok) {
        const data = await response.json();
        setAllProducts(data.products || []);
        const inventoryMap: Record<string, StoreProductInventory> = {};
        (data.inventory || []).forEach((inv: any) => {
          inventoryMap[inv.productId] = {
            productId: inv.productId,
            currentStock: inv.currentStock || 0,
            reorderLevel: inv.reorderLevel || 5,
            maxStockLevel: inv.maxStockLevel || 100
          };
        });
        setStoreProductInventory(inventoryMap);
      }
    } catch (error) {
      console.error('Failed to fetch store products:', error);
    } finally {
      setLoadingProducts(false);
    }
  };

  // Update store product stock
  const updateProductStock = async (storeId: string, productId: string, quantity: number) => {
    try {
      const response = await fetch(`/api/stores/${storeId}/products/${productId}/stock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, businessId })
      });
      if (response.ok) {
        setStoreProductInventory(prev => ({
          ...prev,
          [productId]: {
            ...prev[productId],
            productId,
            currentStock: quantity,
            reorderLevel: prev[productId]?.reorderLevel || 5,
            maxStockLevel: prev[productId]?.maxStockLevel || 100
          }
        }));
        toast.success('Stock Updated', `Stock updated to ${quantity}`);
      } else {
        toast.error('Update Failed', 'Failed to update stock');
      }
    } catch (error) {
      toast.error('Error', 'Failed to update stock');
    }
    setEditingProductStock(null);
    setStockInputValue('');
  };

  // Fetch available managers for a store
  const fetchAvailableManagers = async (storeId: string) => {
    setLoadingManagers(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/available-managers`);
      if (response.ok) {
        const data = await response.json();
        setAvailableManagers(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch available managers:', error);
    } finally {
      setLoadingManagers(false);
    }
  };

  // Fetch staff open/close permissions
  const fetchStaffPermissions = async (storeId: string) => {
    setLoadingPermissions(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/staff-permissions`);
      if (response.ok) {
        const data = await response.json();
        setStaffPermissions(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch staff permissions:', error);
    } finally {
      setLoadingPermissions(false);
    }
  };

  // Save staff open/close permissions
  const saveStaffPermissions = async (storeId: string) => {
    setSavingPermissions(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/staff-permissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          permissions: staffPermissions.map(p => ({
            staffId: p.staffId,
            canOpenStore: p.canOpenStore,
            canCloseStore: p.canCloseStore,
          }))
        }),
      });
      if (response.ok) {
        toast.success('Permissions saved');
      } else {
        toast.error('Failed to save permissions');
      }
    } catch (error) {
      toast.error('Failed to save permissions');
    } finally {
      setSavingPermissions(false);
    }
  };

  // Assign manager to store
  const assignManager = async (storeId: string, userId: string) => {
    setSavingManager(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/manager`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      if (response.ok) {
        const data = await response.json();
        toast.success('Manager Assigned', `Manager added to this store`);
        // Refresh the managers list
        await fetchAvailableManagers(storeId);
        // Update both local state and parent with new managers list
        if (editingStore) {
          const managers = data.data?.managers || [];
          const managerName = data.data.managerName || managers.map((m: any) => m.name).join(', ');
          const updated = { ...editingStore, managerName, managerId: data.data.managerId, managers };
          setEditingStore(updated);
          onUpdateStore(updated);
        }
      } else {
        toast.error('Error', 'Failed to assign manager');
      }
    } catch (error) {
      console.error('Failed to assign manager:', error);
      toast.error('Error', 'Failed to assign manager');
    } finally {
      setSavingManager(false);
    }
  };

  // Remove a specific manager from store
  const removeManager = async (storeId: string, userId: string, demoteToEmployee: boolean = false) => {
    setSavingManager(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/manager?userId=${userId}&demoteToEmployee=${demoteToEmployee}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        const data = await response.json();
        toast.success('Manager Removed', 'Manager has been removed from this store');
        // Refresh the managers list
        await fetchAvailableManagers(storeId);
        // Update both local state and parent with new managers list
        if (editingStore) {
          const managers = data.data?.managers || [];
          const managerName = managers.map((m: any) => m.name).join(', ');
          const updated = { ...editingStore, managerName: managerName || '', managerId: managers[0]?.userId, managers };
          setEditingStore(updated);
          onUpdateStore(updated);
        }
      } else {
        toast.error('Error', 'Failed to remove manager');
      }
    } catch (error) {
      console.error('Failed to remove manager:', error);
      toast.error('Error', 'Failed to remove manager');
    } finally {
      setSavingManager(false);
    }
  };

  // Toggle service for store
  const toggleServiceForStore = (serviceId: string) => {
    const existing = storeServices.find(s => s.serviceId === serviceId);
    if (existing) {
      setStoreServices(storeServices.map(s =>
        s.serviceId === serviceId ? { ...s, isAvailable: !s.isAvailable } : s
      ));
    } else {
      setStoreServices([...storeServices, { serviceId, isAvailable: true }]);
    }
  };

  // Save store services
  const saveStoreServices = async () => {
    if (!editingStore) return;
    setSavingServices(true);
    try {
      // Map all services to their enabled/disabled state
      const servicesToSave = allServices.map(service => {
        const storeService = storeServices.find(s => s.serviceId === service.id);
        return {
          serviceId: service.id,
          isEnabled: storeService?.isAvailable || false,
          customPrice: storeService?.customPrice
        };
      });

      const response = await fetch(`/api/stores/${editingStore.storeId || editingStore.id}/services`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ services: servicesToSave, businessId })
      });
      if (response.ok) {
        toast.success('Success', 'Services updated successfully!');
      } else {
        const errData = await response.json().catch(() => ({}));
        toast.error('Error', errData.error || 'Failed to save services');
      }
    } catch (error) {
      console.error('Failed to save store services:', error);
      toast.error('Error', 'Failed to save services');
    } finally {
      setSavingServices(false);
    }
  };

  // --- Store Handlers ---

  const handleOpenAddStore = () => {
    setEditingStore(null);
    setActiveEditTab('profile');
    setStoreFormData({
      name: '',
      address: '',
      phone: '',
      isActive: true,
      latitude: undefined,
      longitude: undefined,
      city: '',
      state: '',
      pincode: ''
    });
    setGeocodeError(null);
    setIsStoreModalOpen(true);
  };

  // Debounced geocoding when address changes
  const handleAddressChange = useCallback((address: string) => {
    setStoreFormData(prev => ({ ...prev, address }));
    setGeocodeError(null);

    // Clear any pending geocode request
    if (geocodeTimeoutRef.current) {
      clearTimeout(geocodeTimeoutRef.current);
    }

    // Only geocode if address is long enough
    if (address.length < 10) {
      return;
    }

    // Debounce the geocoding request
    geocodeTimeoutRef.current = setTimeout(async () => {
      setIsGeocoding(true);
      try {
        const result = await geocodeAddress(address);
        if (result) {
          setStoreFormData(prev => ({
            ...prev,
            latitude: result.latitude,
            longitude: result.longitude,
            city: result.city || prev.city,
            state: result.state || prev.state,
            pincode: result.postcode || prev.pincode
          }));
          setGeocodeError(null);
        } else {
          setGeocodeError('Could not find coordinates for this address. You can enter them manually.');
        }
      } catch (error) {
        setGeocodeError('Geocoding failed. Please enter coordinates manually.');
      } finally {
        setIsGeocoding(false);
      }
    }, GEOCODE_DEBOUNCE_MS);
  }, []);

  // Manual geocode trigger
  const handleManualGeocode = async () => {
    if (!storeFormData.address || storeFormData.address.length < 10) {
      setGeocodeError('Please enter a complete address first.');
      return;
    }

    setIsGeocoding(true);
    setGeocodeError(null);
    try {
      const result = await geocodeAddress(storeFormData.address);
      if (result) {
        setStoreFormData(prev => ({
          ...prev,
          latitude: result.latitude,
          longitude: result.longitude,
          city: result.city || prev.city,
          state: result.state || prev.state,
          pincode: result.postcode || prev.pincode
        }));
        toast.success('Location Found', `Coordinates: ${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)}`);
      } else {
        setGeocodeError('Could not find coordinates for this address.');
      }
    } catch (error) {
      setGeocodeError('Geocoding failed. Please try again or enter coordinates manually.');
    } finally {
      setIsGeocoding(false);
    }
  };

  // Handle Google Maps URL paste → extract coords and reverse geocode
  const handleMapsUrlChange = useCallback(async (url: string) => {
    setMapsUrl(url);
    setMapsUrlStatus('idle');
    setMapsUrlMessage('');

    if (!url.trim()) return;
    if (!isGoogleMapsUrl(url)) {
      setMapsUrlStatus('error');
      setMapsUrlMessage('Not a valid Google Maps URL');
      return;
    }

    setMapsUrlStatus('loading');
    setMapsUrlMessage('Extracting location...');

    try {
      let fullUrl = url.trim();

      // Resolve short URLs via server proxy
      if (isShortMapsUrl(fullUrl)) {
        const res = await fetch(`/api/utils/resolve-url?url=${encodeURIComponent(fullUrl)}`);
        if (!res.ok) throw new Error('Failed to resolve short URL');
        const data = await res.json();
        fullUrl = data.data?.resolvedUrl || data.resolvedUrl || fullUrl;
      }

      const coords = parseCoordsFromMapsUrl(fullUrl);
      if (!coords) {
        setMapsUrlStatus('error');
        setMapsUrlMessage('Could not extract coordinates from this URL');
        return;
      }

      // Reverse geocode to get address details
      let address = '';
      let city = '';
      let state = '';
      let pincode = '';
      try {
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&addressdetails=1`,
          { headers: { 'User-Agent': 'SalonMate/1.0', 'Accept-Language': 'en' } }
        );
        if (geoRes.ok) {
          const geoData = await geoRes.json();
          address = geoData.display_name || '';
          const addr = geoData.address || {};
          city = addr.city || addr.town || addr.village || addr.suburb || '';
          state = addr.state || '';
          pincode = addr.postcode || '';
        }
      } catch {}

      setStoreFormData(prev => ({
        ...prev,
        latitude: coords.lat,
        longitude: coords.lng,
        address: address || prev.address,
        city: city || prev.city,
        state: state || prev.state,
        pincode: pincode || prev.pincode,
        googleMapsUrl: url.trim()
      }));

      setMapsUrlStatus('success');
      setMapsUrlMessage(`Location set: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      setGeocodeError(null);
    } catch (error) {
      setMapsUrlStatus('error');
      setMapsUrlMessage('Failed to process Google Maps URL');
    }
  }, []);

  const handleOpenEditStore = async (store: Store) => {
    setEditingStore(store);
    setActiveEditTab('profile');
    setStoreFormData({
      name: store.name,
      address: store.address,
      phone: store.phone,
      isActive: store.isActive,
      latitude: store.latitude,
      longitude: store.longitude,
      city: store.city || '',
      state: store.state || '',
      pincode: store.pincode || '',
      googleMapsUrl: (store as any).googleMapsUrl || ''
    });
    setGeocodeError(null);
    setMapsUrl((store as any).googleMapsUrl || '');
    setMapsUrlStatus('idle');
    setMapsUrlMessage('');
    // Load per-day operating hours from store or use defaults
    const storeHours = (store as any).operatingHours;
    if (storeHours && typeof storeHours === 'object') {
      setStoreTimings({
        monday: storeHours.monday || defaultDayHours.monday,
        tuesday: storeHours.tuesday || defaultDayHours.tuesday,
        wednesday: storeHours.wednesday || defaultDayHours.wednesday,
        thursday: storeHours.thursday || defaultDayHours.thursday,
        friday: storeHours.friday || defaultDayHours.friday,
        saturday: storeHours.saturday || defaultDayHours.saturday,
        sunday: storeHours.sunday || defaultDayHours.sunday
      });
    } else {
      setStoreTimings(defaultDayHours);
    }
    setStoreConfig({
      autoCloseEnabled: (store as any).autoCloseEnabled ?? true,
      autoCloseAfterMinutes: (store as any).autoCloseAfterMinutes ?? 120
    });
    setIsStoreModalOpen(true);

    // Fetch services for this store (includes all services with enabled status)
    await fetchStoreServices(store.storeId || store.id);
  };

  const handleStoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingStore) {
      onUpdateStore({ ...editingStore, ...storeFormData });
    } else {
      onAddStore(storeFormData);
    }
    setIsStoreModalOpen(false);
  };

  const toggleStoreStatus = (store: Store) => {
    const action = store.isActive ? "deactivate" : "activate";
    if (window.confirm(`Are you sure you want to ${action} ${store.name}?`)) {
      onUpdateStore({ ...store, isActive: !store.isActive });
    }
  };

  // --- Staff Assignment Handlers ---

  const handleOpenAssignStaff = async (store: Store) => {
    setAssigningStore(store);
    setStaffSearch('');
    setClockedInStaff([]);

    // Fetch clocked-in staff for this store
    try {
      const response = await fetch(`/api/store-operations/clocked-in-staff/${store.storeId || store.id}`);
      if (response.ok) {
        const data = await response.json();
        setClockedInStaff(data);
      }
    } catch (error) {
      console.error('Failed to fetch clocked-in staff:', error);
    }
  };

  const toggleStaffAssignment = (employee: Employee) => {
     if (!assigningStore) return;

     // One Staff One Store Policy:
     // - If assigned to THIS store, unassign
     // - If assigned to ANOTHER store, move here with toast
     // - If unassigned, assign to THIS store
     
     // Use storeId (UUID) for database operations, fall back to id if storeId not available
     const storeUUID = assigningStore.storeId || assigningStore.id;
     const isAssignedHere = employee.storeId === assigningStore.id || employee.storeId === assigningStore.storeId;

     if (isAssignedHere) {
         // Show confirmation toast with action button
         toast.showToast({
           type: 'warning',
           title: 'Remove Staff?',
           message: `Remove ${employee.name} from ${assigningStore.name}?`,
           duration: 5000,
           action: {
             label: 'Confirm',
             onClick: () => {
               onUpdateStaffStore(employee.id, undefined);
               toast.success('Staff Unassigned', `${employee.name} removed from ${assigningStore.name}`);
             }
           }
         });
         return;
     } else if (employee.storeId) {
         // Staff is assigned to another store - move them here
         const previousStore = stores.find(s => s.id === employee.storeId || s.storeId === employee.storeId)?.name || 'previous store';
         onUpdateStaffStore(employee.id, storeUUID);
         toast.success('Staff Moved', `${employee.name} moved from ${previousStore} to ${assigningStore.name}`);
     } else {
         // Unassigned - assign to this store
         onUpdateStaffStore(employee.id, storeUUID);
         toast.success('Staff Assigned', `${employee.name} assigned to ${assigningStore.name}`);
     }
  };

  const filteredStaffForAssignment = staff
    .filter(s =>
       s.name.toLowerCase().includes(staffSearch.toLowerCase()) ||
       s.role.toLowerCase().includes(staffSearch.toLowerCase())
    )
    .sort((a, b) => {
       // Sort order:
       // 1. Assigned to this store + clocked-in (top)
       // 2. Assigned to this store + not clocked-in
       // 3. Unassigned
       // 4. Assigned elsewhere
       if (!assigningStore) return 0;

       const aAssignedHere = a.storeId === assigningStore.id || a.storeId === assigningStore.storeId;
       const bAssignedHere = b.storeId === assigningStore.id || b.storeId === assigningStore.storeId;
       const aAssignedElsewhere = a.storeId && !aAssignedHere;
       const bAssignedElsewhere = b.storeId && !bAssignedHere;
       const aClockedIn = clockedInStaff.some(c => c.staffId === a.id);
       const bClockedIn = clockedInStaff.some(c => c.staffId === b.id);

       // Assigned here vs elsewhere/unassigned
       if (aAssignedHere && !bAssignedHere) return -1;
       if (!aAssignedHere && bAssignedHere) return 1;

       // Both assigned here - clocked in first
       if (aAssignedHere && bAssignedHere) {
         if (aClockedIn && !bClockedIn) return -1;
         if (!aClockedIn && bClockedIn) return 1;
       }

       // Unassigned vs assigned elsewhere
       if (!aAssignedElsewhere && bAssignedElsewhere) return -1;
       if (aAssignedElsewhere && !bAssignedElsewhere) return 1;

       return 0;
    });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-3">
            <StoreIcon className="w-6 h-6 text-indigo-400" /> My Stores
          </h2>
          <p className="text-slate-400 text-sm mt-1">Manage locations and assign teams.</p>
        </div>
        <button
          onClick={handleOpenAddStore}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
        >
          <Plus className="w-5 h-5" /> Add New Store
        </button>
      </div>

      {/* Stores Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stores.map((store) => {
          const storeStaffCount = staff.filter(s => s.storeId === store.id || s.storeId === store.storeId).length;
          
          return (
            <div 
              key={store.id} 
              className={`group relative overflow-hidden rounded-3xl border transition-all duration-300 flex flex-col ${
                store.isActive 
                  ? 'bg-slate-800 border-slate-700 hover:border-indigo-500/50' 
                  : 'bg-slate-900 border-slate-800 opacity-75 grayscale-[0.5]'
              }`}
            >
              <div className={`h-1.5 w-full ${store.isActive ? 'bg-indigo-500' : 'bg-slate-700'}`} />
              
              <div className="p-5 space-y-4 flex-1">
                <div className="flex justify-between items-start">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-bold ${store.isActive ? 'bg-indigo-500/10 text-indigo-400' : 'bg-slate-800 text-slate-500'}`}>
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    store.isActive 
                      ? 'bg-green-500/10 text-green-400 border-green-500/20' 
                      : 'bg-red-500/10 text-red-400 border-red-500/20'
                  }`}>
                    {store.isActive ? 'Active' : 'Inactive'}
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-white mb-1 group-hover:text-indigo-300 transition-colors">{store.name}</h3>
                  <div className="space-y-1.5">
                    <p className="text-slate-400 text-sm flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5" /> {store.address}
                    </p>
                    <p className="text-slate-400 text-sm flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5" /> {store.phone}
                    </p>
                    {(store.managers?.length || store.managerName) ? (
                      <p className="text-slate-500 text-xs flex items-center gap-2 pt-1">
                        <User className="w-3 h-3" /> Managed by {store.managers?.length ? store.managers.map(m => m.name).join(', ') : store.managerName}
                      </p>
                    ) : null}
                  </div>
                </div>
                
                {/* Staff Count Pill */}
                <div className="inline-flex items-center gap-2 bg-slate-900/50 px-3 py-1.5 rounded-lg border border-slate-700/50">
                    <Users className="w-3 h-3 text-slate-400" />
                    <span className="text-xs font-bold text-slate-300">{storeStaffCount} Staff Assigned</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-4 pt-2 border-t border-slate-700/50 grid grid-cols-2 gap-2 mt-auto">
                <button
                  onClick={() => handleOpenAssignStaff(store)}
                  className="col-span-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/10"
                >
                  <Users className="w-3.5 h-3.5" /> Manage Team
                </button>
                <button
                  onClick={() => handleOpenEditStore(store)}
                  className="py-2 rounded-xl bg-slate-700/50 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => toggleStoreStatus(store)}
                  className={`py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                    store.isActive 
                      ? 'bg-slate-700/50 hover:bg-red-500/20 hover:text-red-400 text-slate-300' 
                      : 'bg-green-600 hover:bg-green-500 text-white'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" /> {store.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          );
        })}

        {stores.length < 5 && (
            <button
            onClick={handleOpenAddStore}
            className="rounded-3xl border-2 border-dashed border-slate-700 hover:border-indigo-500/50 hover:bg-slate-800/30 p-5 flex flex-col items-center justify-center gap-3 text-slate-500 hover:text-indigo-400 transition-all min-h-[220px] group"
            >
            <div className="w-12 h-12 rounded-full bg-slate-800 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center transition-colors">
                <Plus className="w-6 h-6" />
            </div>
            <p className="font-bold text-sm">Add Store Location</p>
            </button>
        )}
      </div>

      {/* Add/Edit Store Modal - Tabbed */}
      {isStoreModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-6 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {editingStore ? <Edit2 className="w-5 h-5 text-indigo-400" /> : <Plus className="w-5 h-5 text-indigo-400" />}
                {editingStore ? `Edit: ${editingStore.name}` : 'Add New Store'}
              </h3>
              <button onClick={() => setIsStoreModalOpen(false)} className="p-2 hover:bg-slate-700 rounded-full text-slate-400"><X className="w-5 h-5" /></button>
            </div>

            {/* Tabs - Only show for editing */}
            {editingStore && (
              <div className="flex border-b border-slate-800 bg-slate-800/30">
                <button
                  onClick={() => setActiveEditTab('profile')}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'profile' ? 'text-indigo-400 border-b-2 border-indigo-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Building2 className="w-4 h-4" /> Profile
                </button>
                <button
                  onClick={() => setActiveEditTab('timings')}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'timings' ? 'text-indigo-400 border-b-2 border-indigo-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Clock className="w-4 h-4" /> Timings
                </button>
                <button
                  onClick={() => {
                    setActiveEditTab('config');
                    if (editingStore) {
                      fetchStaffPermissions(editingStore.storeId || editingStore.id);
                    }
                  }}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'config' ? 'text-indigo-400 border-b-2 border-indigo-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Settings className="w-4 h-4" /> Config
                </button>
                <button
                  onClick={() => setActiveEditTab('services')}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'services' ? 'text-indigo-400 border-b-2 border-indigo-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Scissors className="w-4 h-4" /> Services
                </button>
                <button
                  onClick={() => {
                    setActiveEditTab('products');
                    if (editingStore) {
                      fetchStoreProducts(editingStore.storeId || editingStore.id);
                    }
                  }}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'products' ? 'text-violet-400 border-b-2 border-violet-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Package className="w-4 h-4" /> Products
                </button>
                <button
                  onClick={() => {
                    setActiveEditTab('manager');
                    if (editingStore) {
                      fetchAvailableManagers(editingStore.storeId || editingStore.id);
                    }
                  }}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'manager' ? 'text-indigo-400 border-b-2 border-indigo-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <User className="w-4 h-4" /> Manager
                </button>
                <button
                  onClick={() => {
                    setActiveEditTab('openclose');
                    if (editingStore) {
                      fetchStaffPermissions(editingStore.storeId || editingStore.id);
                    }
                  }}
                  className={`flex-1 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeEditTab === 'openclose' ? 'text-amber-400 border-b-2 border-amber-400 bg-slate-800/50' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-4 h-4" /> Open/Close
                </button>
              </div>
            )}

            {/* Tab Content */}
            <div className="overflow-y-auto flex-1">
              {/* Profile Tab */}
              {(activeEditTab === 'profile' || !editingStore) && (
                <form onSubmit={handleStoreSubmit} className="p-6 space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Store Name</label>
                    <input type="text" required value={storeFormData.name} onChange={(e) => setStoreFormData({...storeFormData, name: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder="e.g. Downtown Barber Club" />
                  </div>

                  {/* Google Maps URL Import */}
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Import from Google Maps</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <MapPin className="w-4 h-4 text-indigo-400" />
                      </div>
                      <input
                        type="text"
                        value={mapsUrl}
                        onChange={(e) => handleMapsUrlChange(e.target.value)}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData('text');
                          if (isGoogleMapsUrl(pasted)) {
                            e.preventDefault();
                            setMapsUrl(pasted);
                            handleMapsUrlChange(pasted);
                          }
                        }}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-10 pr-10 text-white text-sm focus:border-indigo-500 outline-none placeholder-slate-500"
                        placeholder="Paste Google Maps URL to auto-fill address & coordinates"
                      />
                      {mapsUrl && (
                        <button
                          type="button"
                          onClick={() => { setMapsUrl(''); setMapsUrlStatus('idle'); setMapsUrlMessage(''); }}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {mapsUrlStatus === 'loading' && (
                      <p className="text-xs text-indigo-400 mt-1 ml-1 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> {mapsUrlMessage}</p>
                    )}
                    {mapsUrlStatus === 'success' && (
                      <p className="text-xs text-green-400 mt-1 ml-1 flex items-center gap-1"><Check className="w-3 h-3" /> {mapsUrlMessage}</p>
                    )}
                    {mapsUrlStatus === 'error' && (
                      <p className="text-xs text-red-400 mt-1 ml-1 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {mapsUrlMessage}</p>
                    )}
                  </div>

                  {/* Address with auto-geocoding */}
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Address</label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={storeFormData.address}
                        onChange={(e) => handleAddressChange(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 pr-12 text-white focus:border-indigo-500 outline-none"
                        placeholder="Enter full address for auto-location"
                      />
                      {isGeocoding && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                        </div>
                      )}
                    </div>
                    {geocodeError && (
                      <p className="text-amber-400 text-xs mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {geocodeError}
                      </p>
                    )}
                    {storeFormData.latitude && storeFormData.longitude && !geocodeError && (
                      <p className="text-green-400 text-xs mt-1 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Location found: {Number(storeFormData.latitude).toFixed(4)}, {Number(storeFormData.longitude).toFixed(4)}
                      </p>
                    )}
                  </div>

                  {/* City, State, Pincode */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">City</label>
                      <input type="text" value={storeFormData.city} onChange={(e) => setStoreFormData({...storeFormData, city: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white text-sm focus:border-indigo-500 outline-none" placeholder="City" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">State</label>
                      <input type="text" value={storeFormData.state} onChange={(e) => setStoreFormData({...storeFormData, state: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white text-sm focus:border-indigo-500 outline-none" placeholder="State" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Pincode</label>
                      <input type="text" value={storeFormData.pincode} onChange={(e) => setStoreFormData({...storeFormData, pincode: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-3 text-white text-sm focus:border-indigo-500 outline-none" placeholder="Pincode" />
                    </div>
                  </div>

                  {/* Location Coordinates Section */}
                  <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Navigation className="w-4 h-4 text-indigo-400" />
                        <span className="text-sm font-bold text-white">Store Location</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleManualGeocode}
                        disabled={isGeocoding}
                        className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isGeocoding ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                        {isGeocoding ? 'Finding...' : 'Find Location'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="text-xs text-slate-500 ml-1 mb-1 block">Latitude</label>
                        <input
                          type="number"
                          step="any"
                          value={storeFormData.latitude ?? ''}
                          onChange={(e) => setStoreFormData({...storeFormData, latitude: e.target.value ? parseFloat(e.target.value) : undefined})}
                          className="w-full bg-slate-900 border border-slate-600 rounded-lg py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none font-mono"
                          placeholder="e.g. 9.9674"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-slate-500 ml-1 mb-1 block">Longitude</label>
                        <input
                          type="number"
                          step="any"
                          value={storeFormData.longitude ?? ''}
                          onChange={(e) => setStoreFormData({...storeFormData, longitude: e.target.value ? parseFloat(e.target.value) : undefined})}
                          className="w-full bg-slate-900 border border-slate-600 rounded-lg py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none font-mono"
                          placeholder="e.g. 76.2924"
                        />
                      </div>
                    </div>

                    {/* Map Preview */}
                    {storeFormData.latitude && storeFormData.longitude && isValidCoordinate(storeFormData.latitude, storeFormData.longitude) && (
                      <div className="mt-3">
                        <div className="rounded-lg overflow-hidden border border-slate-600 relative">
                          <img
                            src={getStaticMapUrl(storeFormData.latitude, storeFormData.longitude, 15, 400, 150)}
                            alt="Store location preview"
                            className="w-full h-[150px] object-cover bg-slate-900"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                          <a
                            href={`https://www.google.com/maps?q=${storeFormData.latitude},${storeFormData.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="absolute bottom-2 right-2 bg-slate-900/90 text-white text-xs px-2 py-1 rounded flex items-center gap-1 hover:bg-slate-800"
                          >
                            <ExternalLink className="w-3 h-3" /> Open in Maps
                          </a>
                        </div>
                        <p className="text-xs text-slate-500 mt-2 text-center">
                          Adjust coordinates above if the pin is not accurate
                        </p>
                      </div>
                    )}

                    {!storeFormData.latitude && !storeFormData.longitude && (
                      <p className="text-xs text-slate-500 text-center py-4">
                        Enter an address above to automatically find coordinates, or enter them manually
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Phone</label><input type="tel" required value={storeFormData.phone} onChange={(e) => setStoreFormData({...storeFormData, phone: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" /></div>
                    <div><label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Manager(s)</label><div className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 min-h-[48px] flex items-center flex-wrap gap-1.5">{(editingStore?.managers?.length) ? editingStore.managers.map(m => (<span key={m.userId} className="inline-flex items-center gap-1.5 bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-lg text-sm font-bold"><User className="w-3.5 h-3.5" />{m.name}</span>)) : editingStore?.managerName ? (<span className="inline-flex items-center gap-1.5 bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-lg text-sm font-bold"><User className="w-3.5 h-3.5" />{editingStore.managerName}</span>) : (<span className="text-slate-500 text-sm">No manager assigned</span>)}</div></div>
                  </div>
                  <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-xl flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/20 active:scale-95 transition-all mt-4"><Save className="w-5 h-5" /> {editingStore ? 'Save Profile' : 'Create Store'}</button>
                </form>
              )}

              {/* Timings Tab */}
              {activeEditTab === 'timings' && editingStore && (
                <div className="p-6 space-y-4">
                  <p className="text-sm text-slate-400 mb-4">Set operating hours for each day of the week. Toggle off days when the store is closed.</p>

                  <div className="space-y-3">
                    {DAYS_OF_WEEK.map((day) => {
                      const dayHours = storeTimings[day];
                      const isOpen = dayHours?.isOpen ?? true;

                      return (
                        <div
                          key={day}
                          className={`rounded-xl p-4 border transition-all ${
                            isOpen
                              ? 'bg-slate-800/50 border-slate-700'
                              : 'bg-slate-900/50 border-slate-800 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            {/* Day name and toggle */}
                            <div className="flex items-center gap-3 min-w-[140px]">
                              <button
                                type="button"
                                onClick={() => {
                                  setStoreTimings({
                                    ...storeTimings,
                                    [day]: { ...dayHours, isOpen: !isOpen }
                                  });
                                }}
                                className={`w-10 h-5 rounded-full transition-colors flex items-center ${
                                  isOpen ? 'bg-indigo-600' : 'bg-slate-700'
                                }`}
                              >
                                <div className={`w-4 h-4 rounded-full bg-white shadow transform transition-transform mx-0.5 ${
                                  isOpen ? 'translate-x-5' : 'translate-x-0'
                                }`} />
                              </button>
                              <span className={`font-bold text-sm ${isOpen ? 'text-white' : 'text-slate-500'}`}>
                                {DAY_LABELS[day]}
                              </span>
                            </div>

                            {/* Time inputs */}
                            {isOpen ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="time"
                                  value={dayHours?.open || '09:00'}
                                  onChange={(e) => {
                                    setStoreTimings({
                                      ...storeTimings,
                                      [day]: { ...dayHours, open: e.target.value }
                                    });
                                  }}
                                  className="bg-slate-900 border border-slate-600 rounded-lg py-1.5 px-3 text-white text-sm focus:border-indigo-500 outline-none w-[130px]"
                                />
                                <span className="text-slate-500 text-sm">to</span>
                                <input
                                  type="time"
                                  value={dayHours?.close || '21:00'}
                                  onChange={(e) => {
                                    setStoreTimings({
                                      ...storeTimings,
                                      [day]: { ...dayHours, close: e.target.value }
                                    });
                                  }}
                                  className="bg-slate-900 border border-slate-600 rounded-lg py-1.5 px-3 text-white text-sm focus:border-indigo-500 outline-none w-[130px]"
                                />
                              </div>
                            ) : (
                              <span className="text-slate-500 text-sm italic">Closed</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        const response = await fetch(`/api/stores/${editingStore.storeId || editingStore.id}/hours`, {
                          method: 'PUT',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ operatingHours: storeTimings, businessId })
                        });
                        if (response.ok) {
                          toast.success('Success', 'Operating hours saved!');
                        } else {
                          toast.error('Error', 'Failed to save operating hours');
                        }
                      } catch (error) {
                        console.error('Failed to save operating hours:', error);
                        toast.error('Error', 'Failed to save operating hours');
                      }
                    }}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-xl flex items-center justify-center gap-2 mt-4"
                  >
                    <Save className="w-5 h-5" /> Save Operating Hours
                  </button>
                </div>
              )}

              {/* Config Tab */}
              {activeEditTab === 'config' && editingStore && (
                <div className="p-6 space-y-4">
                  <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                    <label className="flex items-center justify-between cursor-pointer">
                      <div>
                        <p className="font-bold text-white">Require Geofence for Store Open</p>
                        <p className="text-sm text-slate-400">Staff must be at store location to open</p>
                      </div>
                      <div className="w-12 h-6 rounded-full bg-indigo-600">
                        <div className="w-5 h-5 rounded-full bg-white shadow transform translate-x-6 mt-0.5 ml-0.5" />
                      </div>
                    </label>
                  </div>

                  <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-white">Overnight Auto-Close</p>
                        <p className="text-sm text-slate-400">Auto-close at midnight if store is left open from previous day</p>
                      </div>
                      <button
                        onClick={() => setStoreConfig({...storeConfig, autoCloseEnabled: !storeConfig.autoCloseEnabled})}
                        className={`w-12 h-6 rounded-full transition-colors ${storeConfig.autoCloseEnabled ? 'bg-indigo-600' : 'bg-slate-700'}`}
                      >
                        <div className={`w-5 h-5 rounded-full bg-white shadow transform transition-transform mt-0.5 ${storeConfig.autoCloseEnabled ? 'translate-x-6 ml-0.5' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">Store will only receive closing reminders during the day. If disabled, stale records must be resolved manually during next-day opening.</p>
                  </div>

                  <button
                    onClick={async () => {
                      setSavingConfig(true);
                      try {
                        const response = await fetch(`/api/stores/${editingStore.storeId || editingStore.id}/config`, {
                          method: 'PUT',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ ...storeConfig, businessId })
                        });
                        if (response.ok) {
                          toast.success('Success', 'Store configuration saved!');
                        } else {
                          toast.error('Error', 'Failed to save configuration');
                        }
                      } catch (error) {
                        toast.error('Error', 'Failed to save configuration');
                      } finally {
                        setSavingConfig(false);
                      }
                    }}
                    disabled={savingConfig}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {savingConfig ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    Save Configuration
                  </button>

                  {/* Open/Close Permissions Summary */}
                  {(() => {
                    const canOpen = staffPermissions.filter(p => p.canOpenStore);
                    const canClose = staffPermissions.filter(p => p.canCloseStore);
                    if (canOpen.length === 0 && canClose.length === 0) return null;
                    return (
                      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 mt-4">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Open / Close Responsibilities</p>
                        {canOpen.length > 0 && (
                          <div className="mb-3">
                            <p className="text-[11px] font-semibold text-green-400 mb-1.5">Can Open Store</p>
                            <div className="flex flex-wrap gap-1.5">
                              {canOpen.map(p => (
                                <span key={p.staffId} className="inline-flex items-center gap-1 px-2 py-1 bg-green-900/30 border border-green-700/40 rounded-lg text-xs text-green-300">
                                  {p.firstName} {p.lastName}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {canClose.length > 0 && (
                          <div>
                            <p className="text-[11px] font-semibold text-red-400 mb-1.5">Can Close Store</p>
                            <div className="flex flex-wrap gap-1.5">
                              {canClose.map(p => (
                                <span key={p.staffId} className="inline-flex items-center gap-1 px-2 py-1 bg-red-900/30 border border-red-700/40 rounded-lg text-xs text-red-300">
                                  {p.firstName} {p.lastName}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        <p className="text-[10px] text-slate-500 mt-3">Manage in the Open/Close tab</p>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Services Tab */}
              {activeEditTab === 'services' && editingStore && (
                <div className="p-6">
                  {/* Search */}
                  <div className="relative mb-4">
                    <Search className="absolute left-4 top-3 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search services..."
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white focus:border-indigo-500 outline-none"
                    />
                  </div>

                  {/* Services List */}
                  {loadingServices ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[400px] overflow-y-auto">
                      {allServices
                        .filter(s => s.name.toLowerCase().includes(serviceSearch.toLowerCase()) || s.price?.toString().includes(serviceSearch.trim()))
                        .map(service => {
                          const storeService = storeServices.find(ss => ss.serviceId === service.id);
                          const isEnabled = storeService?.isAvailable ?? false;

                          return (
                            <div
                              key={service.id}
                              onClick={() => toggleServiceForStore(service.id)}
                              className={`p-4 rounded-xl border cursor-pointer transition-all ${
                                isEnabled
                                  ? 'bg-indigo-600/10 border-indigo-500/50'
                                  : 'bg-slate-800/50 border-slate-700 hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <p className={`font-bold ${isEnabled ? 'text-indigo-200' : 'text-slate-300'}`}>
                                    {service.name}
                                  </p>
                                  {service.category && (
                                    <p className="text-xs text-slate-500">{service.category}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                                    <IndianRupee className="w-3 h-3" />
                                    {service.price}
                                  </span>
                                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                                    isEnabled ? 'bg-indigo-500 border-indigo-500' : 'border-slate-600'
                                  }`}>
                                    {isEnabled && <Check className="w-3.5 h-3.5 text-white" />}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                      {allServices.length === 0 && (
                        <p className="text-center text-slate-500 py-8">No services available. Add services first.</p>
                      )}
                    </div>
                  )}

                  {/* Save Button */}
                  <button
                    onClick={saveStoreServices}
                    disabled={savingServices}
                    className="w-full mt-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {savingServices ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    Save Services ({storeServices.filter(s => s.isAvailable).length} selected)
                  </button>
                </div>
              )}

              {/* Products Tab */}
              {activeEditTab === 'products' && editingStore && (
                <div className="p-6">
                  {/* Search */}
                  <div className="relative mb-4">
                    <Search className="absolute left-4 top-3 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search products..."
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white focus:border-violet-500 outline-none"
                    />
                  </div>

                  <p className="text-sm text-slate-400 mb-4">
                    Manage product inventory for this store. Set stock levels for each product.
                  </p>

                  {/* Products List */}
                  {loadingProducts ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[400px] overflow-y-auto">
                      {allProducts
                        .filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
                          p.sku?.toLowerCase().includes(productSearch.toLowerCase()))
                        .map(product => {
                          const inventory = storeProductInventory[product.id];
                          const currentStock = inventory?.currentStock || 0;
                          const reorderLevel = inventory?.reorderLevel || 5;
                          const isLowStock = currentStock <= reorderLevel;
                          const isEditing = editingProductStock === product.id;

                          return (
                            <div
                              key={product.id}
                              className={`p-4 rounded-xl border transition-all ${
                                isLowStock
                                  ? 'bg-amber-900/20 border-amber-500/50'
                                  : 'bg-slate-800/50 border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <p className="font-bold text-white">{product.name}</p>
                                  <div className="flex items-center gap-2 text-xs text-slate-500">
                                    {product.brand && <span>{product.brand}</span>}
                                    {product.sku && <span>SKU: {product.sku}</span>}
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                                    <IndianRupee className="w-3 h-3" />
                                    {product.sellingPrice}
                                  </span>
                                  {isEditing ? (
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="number"
                                        value={stockInputValue}
                                        onChange={(e) => setStockInputValue(e.target.value)}
                                        className="w-20 px-2 py-1 bg-slate-900 border border-violet-500 rounded-lg text-white text-center text-sm"
                                        placeholder="0"
                                        autoFocus
                                      />
                                      <button
                                        onClick={() => updateProductStock(
                                          editingStore.storeId || editingStore.id,
                                          product.id,
                                          parseInt(stockInputValue) || 0
                                        )}
                                        className="p-1.5 bg-violet-600 hover:bg-violet-500 rounded-lg text-white"
                                      >
                                        <Check className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => {
                                          setEditingProductStock(null);
                                          setStockInputValue('');
                                        }}
                                        className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-white"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div
                                      onClick={() => {
                                        setEditingProductStock(product.id);
                                        setStockInputValue(currentStock.toString());
                                      }}
                                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                                        isLowStock
                                          ? 'bg-amber-600/30 hover:bg-amber-600/50'
                                          : 'bg-slate-700 hover:bg-slate-600'
                                      }`}
                                    >
                                      {isLowStock && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
                                      <span className={`font-bold ${isLowStock ? 'text-amber-400' : 'text-white'}`}>
                                        {currentStock}
                                      </span>
                                      <span className="text-slate-500 text-xs">{product.unit || 'pcs'}</span>
                                      <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                      {allProducts.length === 0 && (
                        <div className="text-center py-8">
                          <Package className="w-12 h-12 mx-auto mb-4 text-slate-600" />
                          <p className="text-slate-500">No products available.</p>
                          <p className="text-slate-600 text-sm">Add products in the global Product Inventory first.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Manager Tab */}
              {activeEditTab === 'manager' && editingStore && (
                <div className="p-6 space-y-4">
                  <p className="text-sm text-slate-400 mb-4">
                    Manage store managers. You can assign multiple managers to a single store.
                  </p>

                  {/* Current Managers Display */}
                  {(() => {
                    const currentManagers = availableManagers.filter(m => m.isCurrentManager);
                    if (currentManagers.length === 0) return null;
                    return (
                      <div className="space-y-2 mb-4">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Current Managers</h4>
                        {currentManagers.map(manager => {
                          const fullName = `${manager.firstName || ''} ${manager.lastName || ''}`.trim() || manager.email;
                          return (
                            <div key={manager.userId} className="bg-indigo-600/10 border border-indigo-500/30 rounded-xl p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-sm font-bold text-white">
                                    {fullName.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="text-white font-bold">{fullName}</p>
                                    <p className="text-indigo-300 text-xs">{manager.designation || 'Staff'} • {manager.employeeCode}</p>
                                  </div>
                                </div>
                                <button
                                  onClick={() => {
                                    if (window.confirm(`Remove ${fullName} as manager of this store?`)) {
                                      removeManager(editingStore.storeId || editingStore.id, manager.userId, true);
                                    }
                                  }}
                                  disabled={savingManager}
                                  className="bg-red-500/20 hover:bg-red-500/30 text-red-400 px-3 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                                >
                                  {savingManager ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                                  Remove
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Available Staff List — click to add as manager */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Add Manager
                    </h4>

                    {loadingManagers ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                      </div>
                    ) : availableManagers.length === 0 ? (
                      <div className="text-center py-8 text-slate-500">
                        <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>No staff assigned to this store yet.</p>
                        <p className="text-xs mt-1">Assign staff to this store first, then you can promote them to manager.</p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[350px] overflow-y-auto">
                        {availableManagers.filter(m => !m.isCurrentManager).map(manager => {
                          const fullName = `${manager.firstName || ''} ${manager.lastName || ''}`.trim() || manager.email;

                          return (
                            <div
                              key={manager.userId}
                              onClick={() => {
                                if (!savingManager) {
                                  assignManager(editingStore.storeId || editingStore.id, manager.userId);
                                }
                              }}
                              className="p-4 rounded-xl border cursor-pointer transition-all bg-slate-800/50 border-slate-700 hover:bg-slate-800 hover:border-indigo-500/30"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold bg-slate-700 text-slate-300">
                                    {fullName.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="font-bold text-slate-300">{fullName}</p>
                                    <p className="text-xs text-slate-500">
                                      {manager.designation || 'Staff'} • {manager.employeeCode}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-xs bg-slate-700/50 text-slate-400 px-3 py-1.5 rounded-lg font-bold hover:bg-indigo-600/20 hover:text-indigo-300 transition-colors">
                                  + Add
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        {availableManagers.filter(m => !m.isCurrentManager).length === 0 && (
                          <p className="text-center text-slate-500 text-sm py-4">All assigned staff are already managers.</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Info Note */}
                  <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 mt-4">
                    <p className="text-xs text-slate-400">
                      <strong className="text-slate-300">Note:</strong> When you assign someone as a manager, their user type will be updated to "manager" automatically.
                      If you remove them and they don't manage any other store, they'll be demoted back to "employee".
                    </p>
                  </div>
                </div>
              )}

              {/* ===== OPEN/CLOSE TAB ===== */}
              {activeEditTab === 'openclose' && (
                <div className="p-6 space-y-4">
                  <p className="text-sm text-slate-400">Assign which employees can open or close this store.</p>

                  {loadingPermissions ? (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                    </div>
                  ) : staffPermissions.length === 0 ? (
                    <div className="text-center py-10">
                      <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                      <p className="text-sm text-slate-400">No staff assigned to this store</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Header */}
                      <div className="flex items-center gap-3 px-4 py-2 text-xs font-bold text-slate-500 uppercase">
                        <span className="flex-1">Employee</span>
                        <span className="w-20 text-center">Can Open</span>
                        <span className="w-20 text-center">Can Close</span>
                      </div>

                      {staffPermissions.map((sp) => (
                        <div key={sp.staffId} className="flex items-center gap-3 px-4 py-3 bg-slate-800/50 rounded-xl border border-slate-700">
                          {/* Employee info */}
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-amber-600/20 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold text-sm flex-shrink-0">
                              {sp.firstName?.charAt(0)?.toUpperCase() || '?'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">{sp.firstName} {sp.lastName}</p>
                              <p className="text-xs text-slate-500 truncate">{sp.designation || 'Staff'} {sp.employeeCode ? `\u2022 ${sp.employeeCode}` : ''}</p>
                            </div>
                          </div>

                          {/* Can Open checkbox */}
                          <div className="w-20 flex justify-center">
                            <button
                              onClick={() => setStaffPermissions(prev => prev.map(p => p.staffId === sp.staffId ? { ...p, canOpenStore: !p.canOpenStore } : p))}
                              className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
                                sp.canOpenStore ? 'bg-green-600 border-green-500' : 'border-slate-600 hover:border-slate-400'
                              }`}
                            >
                              {sp.canOpenStore && <Check className="w-4 h-4 text-white" />}
                            </button>
                          </div>

                          {/* Can Close checkbox */}
                          <div className="w-20 flex justify-center">
                            <button
                              onClick={() => setStaffPermissions(prev => prev.map(p => p.staffId === sp.staffId ? { ...p, canCloseStore: !p.canCloseStore } : p))}
                              className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
                                sp.canCloseStore ? 'bg-red-600 border-red-500' : 'border-slate-600 hover:border-slate-400'
                              }`}
                            >
                              {sp.canCloseStore && <Check className="w-4 h-4 text-white" />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Save Button */}
                  {staffPermissions.length > 0 && (
                    <button
                      onClick={() => editingStore && saveStaffPermissions(editingStore.storeId || editingStore.id)}
                      disabled={savingPermissions}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-600 hover:bg-amber-500 disabled:bg-amber-600/50 text-white rounded-xl text-sm font-bold transition-colors mt-4"
                    >
                      {savingPermissions ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Permissions
                    </button>
                  )}

                  <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                    <p className="text-xs text-slate-400">
                      <strong className="text-slate-300">Note:</strong> Employees with "Can Open" permission can open the store for the day.
                      Employees with "Can Close" can perform end-of-day closing. Both can be assigned to the same person.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Staff Assignment Modal */}
      {assigningStore && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
           <div className="bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-6 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
                 <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                       <Users className="w-5 h-5 text-indigo-400" /> Manage Team
                    </h3>
                    <p className="text-sm text-slate-400">for {assigningStore.name}</p>
                 </div>
                 <button onClick={() => { setAssigningStore(null); setTeamTab('store'); }} className="p-2 hover:bg-slate-700 rounded-full text-slate-400"><X className="w-5 h-5" /></button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-800">
                 <button
                    onClick={() => setTeamTab('store')}
                    className={`flex-1 py-3 text-sm font-bold transition-colors ${
                       teamTab === 'store' 
                          ? 'text-indigo-400 border-b-2 border-indigo-500 bg-indigo-500/5' 
                          : 'text-slate-400 hover:text-slate-300'
                    }`}
                 >
                    <Building2 className="w-4 h-4 inline mr-2" />
                    Store Team ({staff.filter(s => s.storeId === assigningStore.id || s.storeId === assigningStore.storeId).length})
                 </button>
                 <button
                    onClick={() => setTeamTab('all')}
                    className={`flex-1 py-3 text-sm font-bold transition-colors ${
                       teamTab === 'all' 
                          ? 'text-indigo-400 border-b-2 border-indigo-500 bg-indigo-500/5' 
                          : 'text-slate-400 hover:text-slate-300'
                    }`}
                 >
                    <Users className="w-4 h-4 inline mr-2" />
                    All Employees ({staff.length})
                 </button>
              </div>

              {/* Search in Modal */}
              <div className="p-4 border-b border-slate-800">
                 <div className="relative">
                    <Search className="absolute left-4 top-3 w-4 h-4 text-slate-500" />
                    <input 
                      type="text" 
                      placeholder="Search staff..." 
                      value={staffSearch} 
                      onChange={(e) => setStaffSearch(e.target.value)} 
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-sm text-white focus:border-indigo-500 outline-none"
                    />
                 </div>
              </div>

              <div className="overflow-y-auto p-2">
                 {(() => {
                    // Filter based on active tab (check both id and storeId since formats may differ)
                    const isAssignedToThisStore = (e: Employee) => 
                       e.storeId === assigningStore.id || e.storeId === assigningStore.storeId;
                    const tabFilteredStaff = teamTab === 'store'
                       ? filteredStaffForAssignment.filter(isAssignedToThisStore)
                       : filteredStaffForAssignment.filter(e => !isAssignedToThisStore(e));
                    
                    // Sort: clocked-in first for store tab
                    const sortedStaff = teamTab === 'store'
                       ? [...tabFilteredStaff].sort((a, b) => {
                            const aClockedIn = clockedInStaff.some(c => c.staffId === a.id);
                            const bClockedIn = clockedInStaff.some(c => c.staffId === b.id);
                            if (aClockedIn && !bClockedIn) return -1;
                            if (!aClockedIn && bClockedIn) return 1;
                            return 0;
                         })
                       : tabFilteredStaff;

                    if (sortedStaff.length === 0) {
                       return (
                          <p className="text-center text-slate-500 py-8 text-sm">
                             {teamTab === 'store' 
                                ? 'No staff assigned to this store yet.' 
                                : 'No unassigned staff found.'}
                          </p>
                       );
                    }

                    return sortedStaff.map(employee => {
                       const isAssignedHere = employee.storeId === assigningStore.id || employee.storeId === assigningStore.storeId;
                       const isAssignedElsewhere = employee.storeId && !isAssignedHere;
                       const assignedStoreName = isAssignedElsewhere
                          ? stores.find(s => s.id === employee.storeId || s.storeId === employee.storeId)?.name || 'Another store'
                          : null;
                       const clockInInfo = clockedInStaff.find(c => c.staffId === employee.id);
                       const isClockedIn = !!clockInInfo;
                       const clockInTimeFormatted = clockInInfo
                          ? new Date(clockInInfo.clockInTime).toLocaleTimeString('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true })
                          : null;

                       return (
                          <div
                             key={employee.id}
                             className={`p-3 m-1 rounded-xl flex items-center justify-between border transition-all ${
                                isAssignedHere
                                   ? isClockedIn
                                      ? 'bg-emerald-600/10 border-emerald-500/50'
                                      : 'bg-indigo-600/10 border-indigo-500/50'
                                   : isAssignedElsewhere
                                      ? 'bg-amber-500/5 border-amber-500/20'
                                      : 'bg-slate-800/50 border-slate-800'
                             }`}
                          >
                             <div 
                                className="flex items-center gap-3 flex-1 cursor-pointer hover:opacity-80"
                                onClick={(e) => {
                                   e.stopPropagation();
                                   if (onViewEmployee) {
                                      setAssigningStore(null);
                                      onViewEmployee(employee);
                                   }
                                }}
                             >
                                <div className={`relative w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                                   isAssignedHere
                                      ? isClockedIn ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'
                                      : isAssignedElsewhere ? 'bg-amber-600/20 text-amber-400' : 'bg-slate-700 text-slate-400'
                                }`}>
                                   {employee.avatar ? <img src={employee.avatar} className="w-full h-full rounded-full" /> : <User className="w-5 h-5" />}
                                   {isClockedIn && (
                                      <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-slate-900">
                                         <Clock className="w-2.5 h-2.5 text-white" />
                                      </div>
                                   )}
                                </div>
                                <div>
                                   <div className="flex items-center gap-2">
                                      <p className={`font-bold text-sm ${
                                         isAssignedHere
                                            ? isClockedIn ? 'text-emerald-200' : 'text-indigo-200'
                                            : isAssignedElsewhere ? 'text-amber-200' : 'text-slate-300'
                                      }`}>{employee.name}</p>
                                      {isClockedIn && (
                                         <span className="text-[10px] text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <Clock className="w-2.5 h-2.5" /> {clockInTimeFormatted}
                                         </span>
                                      )}
                                   </div>
                                   <p className="text-xs text-slate-500">{employee.role}</p>
                                </div>
                             </div>

                             <div 
                                className="flex items-center gap-2 cursor-pointer hover:opacity-80"
                                onClick={(e) => {
                                   e.stopPropagation();
                                   toggleStaffAssignment(employee);
                                }}
                             >
                                {teamTab === 'store' ? (
                                   <span className="text-[10px] text-slate-400 bg-slate-700/50 px-2 py-1 rounded">
                                      Tap to remove
                                   </span>
                                ) : isAssignedElsewhere ? (
                                   <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20">
                                      @ {assignedStoreName} • Tap to move
                                   </span>
                                ) : !employee.storeId ? (
                                   <span className="text-[10px] text-slate-400 bg-slate-700/50 px-2 py-1 rounded border border-slate-600">
                                      Not Assigned • Tap to add
                                   </span>
                                ) : (
                                   <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
                                      Tap to add
                                   </span>
                                )}
                                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                                   isAssignedHere
                                      ? isClockedIn ? 'bg-emerald-500 border-emerald-500' : 'bg-indigo-500 border-indigo-500'
                                      : isAssignedElsewhere ? 'border-amber-500/50 bg-amber-500/10' : 'border-slate-600'
                                }`}>
                                   {isAssignedHere && <Check className="w-3.5 h-3.5 text-white" />}
                                </div>
                             </div>
                          </div>
                       );
                    });
                 })()}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};
