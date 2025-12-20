
import React, { useState } from 'react';
import { Store, Employee } from '../types';
import { Store as StoreIcon, MapPin, Phone, Plus, Edit2, Power, X, Save, Building2, User, Users, Check, Search } from 'lucide-react';

interface StoreManagementProps {
  stores: Store[];
  staff: Employee[];
  onAddStore: (store: Omit<Store, 'id'>) => void;
  onUpdateStore: (store: Store) => void;
  onUpdateStaffStore: (employeeId: string, storeId: string | undefined) => void;
}

export const StoreManagement: React.FC<StoreManagementProps> = ({ stores, staff, onAddStore, onUpdateStore, onUpdateStaffStore }) => {
  // Store Modal State
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [storeFormData, setStoreFormData] = useState({
    name: '',
    address: '',
    phone: '',
    managerName: '',
    isActive: true
  });

  // Staff Assignment Modal State
  const [assigningStore, setAssigningStore] = useState<Store | null>(null);
  const [staffSearch, setStaffSearch] = useState('');

  // --- Store Handlers ---

  const handleOpenAddStore = () => {
    setEditingStore(null);
    setStoreFormData({ name: '', address: '', phone: '', managerName: '', isActive: true });
    setIsStoreModalOpen(true);
  };

  const handleOpenEditStore = (store: Store) => {
    setEditingStore(store);
    setStoreFormData({
      name: store.name,
      address: store.address,
      phone: store.phone,
      managerName: store.managerName || '',
      isActive: store.isActive
    });
    setIsStoreModalOpen(true);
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

  const handleOpenAssignStaff = (store: Store) => {
    setAssigningStore(store);
    setStaffSearch('');
  };

  const toggleStaffAssignment = (employee: Employee) => {
     if (!assigningStore) return;

     // If already assigned to THIS store, unassign.
     // If assigned to ANOTHER store, move to THIS store.
     // If unassigned, assign to THIS store.
     
     if (employee.storeId === assigningStore.id) {
         onUpdateStaffStore(employee.id, undefined); // Unassign
     } else {
         if (employee.storeId) {
             const confirmMove = window.confirm(`${employee.name} is currently assigned to another store. Move them here?`);
             if (!confirmMove) return;
         }
         onUpdateStaffStore(employee.id, assigningStore.id);
     }
  };

  const filteredStaffForAssignment = staff.filter(s => 
     s.name.toLowerCase().includes(staffSearch.toLowerCase()) || 
     s.role.toLowerCase().includes(staffSearch.toLowerCase())
  );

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
          const storeStaffCount = staff.filter(s => s.storeId === store.id).length;
          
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
                    {store.managerName && (
                      <p className="text-slate-500 text-xs flex items-center gap-2 pt-1">
                        <User className="w-3 h-3" /> Managed by {store.managerName}
                      </p>
                    )}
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

      {/* Add/Edit Store Modal */}
      {isStoreModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {editingStore ? <Edit2 className="w-5 h-5 text-indigo-400" /> : <Plus className="w-5 h-5 text-indigo-400" />}
                {editingStore ? 'Edit Store Profile' : 'Add New Store'}
              </h3>
              <button onClick={() => setIsStoreModalOpen(false)} className="p-2 hover:bg-slate-700 rounded-full text-slate-400"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleStoreSubmit} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Store Name</label>
                <input type="text" required value={storeFormData.name} onChange={(e) => setStoreFormData({...storeFormData, name: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder="e.g. Downtown Barber Club" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Address</label>
                <input type="text" required value={storeFormData.address} onChange={(e) => setStoreFormData({...storeFormData, address: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" placeholder="123 Main St" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Phone</label><input type="tel" required value={storeFormData.phone} onChange={(e) => setStoreFormData({...storeFormData, phone: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" /></div>
                <div><label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Manager</label><input type="text" value={storeFormData.managerName} onChange={(e) => setStoreFormData({...storeFormData, managerName: e.target.value})} className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none" /></div>
              </div>
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-xl flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/20 active:scale-95 transition-all mt-4"><Save className="w-5 h-5" /> {editingStore ? 'Save Changes' : 'Create Store'}</button>
            </form>
          </div>
        </div>
      )}

      {/* Staff Assignment Modal */}
      {assigningStore && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
           <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-6 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
                 <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                       <Users className="w-5 h-5 text-indigo-400" /> Manage Team
                    </h3>
                    <p className="text-sm text-slate-400">for {assigningStore.name}</p>
                 </div>
                 <button onClick={() => setAssigningStore(null)} className="p-2 hover:bg-slate-700 rounded-full text-slate-400"><X className="w-5 h-5" /></button>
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
                 {filteredStaffForAssignment.map(employee => {
                    const isAssignedHere = employee.storeId === assigningStore.id;
                    const isAssignedElsewhere = employee.storeId && !isAssignedHere;
                    
                    return (
                       <div key={employee.id} onClick={() => toggleStaffAssignment(employee)} className={`p-3 m-1 rounded-xl flex items-center justify-between cursor-pointer border transition-all ${isAssignedHere ? 'bg-indigo-600/10 border-indigo-500/50' : 'bg-slate-800/50 border-slate-800 hover:bg-slate-800'}`}>
                          <div className="flex items-center gap-3">
                             <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${isAssignedHere ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-400'}`}>
                                {employee.avatar ? <img src={employee.avatar} className="w-full h-full rounded-full" /> : <User className="w-5 h-5" />}
                             </div>
                             <div>
                                <p className={`font-bold text-sm ${isAssignedHere ? 'text-indigo-200' : 'text-slate-300'}`}>{employee.name}</p>
                                <p className="text-xs text-slate-500">{employee.role}</p>
                             </div>
                          </div>
                          
                          <div className="flex items-center gap-2">
                             {isAssignedElsewhere && (
                                <span className="text-[10px] text-slate-500 bg-slate-900 px-2 py-1 rounded border border-slate-700">
                                   At other store
                                </span>
                             )}
                             <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isAssignedHere ? 'bg-indigo-500 border-indigo-500' : 'border-slate-600'}`}>
                                {isAssignedHere && <Check className="w-3.5 h-3.5 text-white" />}
                             </div>
                          </div>
                       </div>
                    );
                 })}
                 {filteredStaffForAssignment.length === 0 && (
                    <p className="text-center text-slate-500 py-8 text-sm">No staff found matching search.</p>
                 )}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};
