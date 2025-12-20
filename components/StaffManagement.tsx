
import React, { useState } from 'react';
import { Employee, Store } from '../types';
import { UserPlus, Search, User, Briefcase, MapPin, BadgeCheck, Shield, Users, Edit2, X, Save, HandCoins } from 'lucide-react';

interface StaffManagementProps {
  staff: Employee[];
  stores: Store[];
  onAddStaff: (employee: Employee) => void;
  onUpdateStaff?: (employee: Employee) => void;
}

export const StaffManagement: React.FC<StaffManagementProps> = ({ staff, stores, onAddStaff, onUpdateStaff }) => {
  const [isAddMode, setIsAddMode] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    id: '',
    roles: ['Barber'], // Default
    role: 'Barber',
    cashAdvanceLimit: ''
  });

  const getStoreName = (storeId?: string) => {
    if (!storeId) return 'Unassigned';
    return stores.find(s => s.id === storeId)?.name || 'Unknown Store';
  };

  const handleOpenAdd = () => {
    setEditingEmployee(null);
    setFormData({ name: '', id: '', roles: ['Barber'], role: 'Barber', cashAdvanceLimit: '' });
    setIsAddMode(true);
  };

  const handleOpenEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    setFormData({
      name: employee.name,
      id: employee.id,
      roles: employee.roles,
      role: employee.role,
      cashAdvanceLimit: employee.cashAdvanceLimit ? employee.cashAdvanceLimit.toString() : ''
    });
    setIsAddMode(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.id) return;

    const limit = formData.cashAdvanceLimit ? parseFloat(formData.cashAdvanceLimit) : undefined;

    if (editingEmployee && onUpdateStaff) {
       // Update existing
       const updatedEmployee: Employee = {
         ...editingEmployee,
         name: formData.name,
         roles: formData.roles,
         role: formData.roles.includes(editingEmployee.role) ? editingEmployee.role : formData.roles[0], // Keep active role if valid, else switch
         cashAdvanceLimit: limit
       };
       onUpdateStaff(updatedEmployee);
    } else {
       // Add new
       const newEmployee: Employee = {
         id: formData.id,
         name: formData.name,
         role: formData.roles[0],
         roles: formData.roles,
         cashAdvanceLimit: limit
       };
       onAddStaff(newEmployee);
    }

    setIsAddMode(false);
    setFormData({ name: '', id: '', roles: ['Barber'], role: 'Barber', cashAdvanceLimit: '' });
  };

  const filteredStaff = staff.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-3">
            <Users className="w-6 h-6 text-indigo-400" /> Staff Directory
          </h2>
          <p className="text-slate-400 text-sm mt-1">Manage all employees across your franchise.</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
        >
          <UserPlus className="w-5 h-5" /> Add New Staff
        </button>
      </div>

      {/* Add/Edit Staff Modal */}
      {isAddMode && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 p-6">
            <div className="flex justify-between items-center mb-6">
               <h3 className="text-xl font-bold text-white flex items-center gap-2">
                 {editingEmployee ? <Edit2 className="w-5 h-5 text-indigo-400" /> : <UserPlus className="w-5 h-5 text-indigo-400" />}
                 {editingEmployee ? 'Edit Employee Profile' : 'Register New Employee'}
               </h3>
               <button onClick={() => setIsAddMode(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Full Name</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                      placeholder="e.g. David Miller"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Employee ID</label>
                    <input
                      type="text"
                      required
                      disabled={!!editingEmployee}
                      value={formData.id}
                      onChange={e => setFormData({...formData, id: e.target.value})}
                      className={`w-full border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none ${editingEmployee ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed' : 'bg-slate-800'}`}
                      placeholder="e.g. EMP-005"
                    />
                  </div>
               </div>
               
               {/* Role Selection */}
               <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">Roles</label>
                  <div className="flex gap-2">
                     {['Barber', 'Manager', 'Owner'].map(role => (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                             const newRoles = formData.roles.includes(role) 
                                ? formData.roles.filter(r => r !== role) 
                                : [...formData.roles, role];
                             // Ensure at least one role is selected
                             if (newRoles.length > 0) setFormData({...formData, roles: newRoles});
                          }}
                          className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${formData.roles.includes(role) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                        >
                          {role}
                        </button>
                     ))}
                  </div>
               </div>

               {/* Cash Advance Limit */}
               <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                  <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider ml-1 mb-1 block flex items-center gap-1">
                     <HandCoins className="w-3 h-3" /> Cash Advance Limit ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.cashAdvanceLimit}
                    onChange={e => setFormData({...formData, cashAdvanceLimit: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                    placeholder="No limit"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Maximum amount this employee can owe in advances at any time.</p>
               </div>

               <button
                 type="submit"
                 className="w-full px-6 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg mt-4"
               >
                 <Save className="w-5 h-5" /> {editingEmployee ? 'Save Changes' : 'Create Profile'}
               </button>
            </form>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
        <input 
          type="text" 
          placeholder="Search staff by name or ID..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-white focus:border-indigo-500 outline-none"
        />
      </div>

      {/* Staff List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredStaff.map(employee => (
          <div key={employee.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-4 hover:border-slate-600 transition-all group relative">
             {/* Edit Button */}
             <button 
                onClick={() => handleOpenEdit(employee)}
                className="absolute top-4 right-4 p-2 bg-slate-700/50 hover:bg-indigo-600 text-slate-400 hover:text-white rounded-lg transition-colors"
             >
                <Edit2 className="w-4 h-4" />
             </button>

             <div className="flex justify-between items-start pr-12">
                <div className="flex items-center gap-4">
                   <div className="w-12 h-12 bg-slate-700 rounded-full flex items-center justify-center text-slate-300 font-bold text-lg">
                      {employee.avatar ? <img src={employee.avatar} alt={employee.name} className="w-full h-full rounded-full object-cover" /> : <User className="w-6 h-6" />}
                   </div>
                   <div>
                      <h3 className="font-bold text-white text-lg">{employee.name}</h3>
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                        <BadgeCheck className="w-3 h-3" /> {employee.id}
                      </p>
                   </div>
                </div>
             </div>
             
             <div className="mt-4 pt-4 border-t border-slate-700/50 flex flex-col gap-2">
                <div className="flex items-center gap-2 mb-2">
                    {employee.roles.map(r => (
                        <span key={r} className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border ${r === 'Owner' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' : r === 'Manager' ? 'bg-orange-500/10 text-orange-500 border-orange-500/20' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}`}>
                           {r}
                        </span>
                    ))}
                </div>
                <div className="flex items-center justify-between text-sm">
                   <span className="text-slate-400 flex items-center gap-2"><Briefcase className="w-4 h-4" /> Store</span>
                   <span className={`font-bold ${employee.storeId ? 'text-white' : 'text-slate-500 italic'}`}>
                     {getStoreName(employee.storeId)}
                   </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                   <span className="text-slate-400 flex items-center gap-2"><HandCoins className="w-4 h-4" /> Advance Limit</span>
                   <span className="text-indigo-300 font-mono font-bold">
                     {employee.cashAdvanceLimit ? `$${employee.cashAdvanceLimit.toLocaleString()}` : 'No Limit'}
                   </span>
                </div>
             </div>
          </div>
        ))}
        
        {filteredStaff.length === 0 && (
           <div className="col-span-1 md:col-span-2 text-center py-10 text-slate-500 bg-slate-800/30 rounded-2xl border border-dashed border-slate-700">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-50" />
              <p>No staff members found matching your search.</p>
           </div>
        )}
      </div>
    </div>
  );
};
