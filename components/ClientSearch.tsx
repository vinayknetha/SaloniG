import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Client, ActiveSession, SessionService, SessionType, ClientGender, ClientCategory } from '../types';
import { MOCK_CLIENTS, formatCurrency } from '../constants';
import { Search, UserPlus, Phone, Mail, X, Calendar, Clock, FileText, ChevronRight, History as HistoryIcon, StickyNote, Play, Smartphone, Globe, Footprints, User, Baby, Users, Save, Check, AlertCircle, Scissors, ExternalLink, Loader2 } from 'lucide-react';

interface ClientSearchProps {
  onSelectClient: (client: Client, type: SessionType) => void;
  history: ActiveSession[];
  businessId?: string;
}

// Mask phone: show first 3 and last 2 digits (e.g., 974****67)
const maskPhone = (phone: string): string => {
  if (!phone || phone.length < 6) return phone;
  return phone.slice(0, 3) + '****' + phone.slice(-2);
};

// Mask email: show first 2 chars and domain (e.g., vi****@gmail.com)
const maskEmail = (email: string): string => {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 2) return email;
  return local.slice(0, 2) + '****@' + domain;
};

export const ClientSearch: React.FC<ClientSearchProps> = ({ onSelectClient, history, businessId }) => {
  const { t } = useTranslation(['session', 'common']);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [viewingClient, setViewingClient] = useState<Client | null>(null);
  const [sessionType, setSessionType] = useState<SessionType>(SessionType.WALK_IN);
  const [apiResults, setApiResults] = useState<Client[]>([]);
  const [searchingApi, setSearchingApi] = useState(false);

  // Search API for clients when query changes (debounced)
  useEffect(() => {
    if (query.length < 2) {
      setApiResults([]);
      setSearchingApi(false);
      return;
    }
    setSearchingApi(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ search: query, limit: '20' });
        if (businessId) params.set('businessId', businessId);
        const res = await fetch(`/api/clients?${params}`);
        if (res.ok) {
          const data = await res.json();
          const clients: Client[] = (data.data || []).map((row: any) => ({
            id: row.client_id || row.id,
            name: row.client_name || row.name || '',
            phone: row.client_phone || row.phone || '',
            email: row.client_email || row.email || '',
            gender: row.gender,
            category: row.category,
            notes: row.notes,
            isVip: row.is_vip,
          }));
          setApiResults(clients);
        }
      } catch (error) {
        console.error('Client search API error:', error);
      } finally {
        setSearchingApi(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, businessId]);

  // Guest Check-in Handler
  const handleGuestCheckIn = () => {
    const guestClient: Client = {
      id: `guest_${Date.now()}`,
      name: 'Guest',
      phone: '',
      email: '',
      isGuest: true
    };
    onSelectClient(guestClient, SessionType.WALK_IN);
  };
  
  // Add Client Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newClientData, setNewClientData] = useState<Partial<Client>>({
    name: '',
    phone: '',
    email: '',
    gender: ClientGender.MALE,
    category: ClientCategory.ADULT,
    notes: ''
  });
  
  // Validation State
  const [errors, setErrors] = useState<{name?: string; phone?: string; email?: string}>({});

  // Combine default mock clients with any distinct clients found in history
  const allClients = useMemo(() => {
    if (!Array.isArray(history)) return MOCK_CLIENTS;
    const historyClients = history.map(h => h.client).filter((c): c is Client => !!c);
    const combined = [...MOCK_CLIENTS, ...historyClients];
    const unique = new Map();
    combined.forEach(c => {
        if (c && c.id) unique.set(c.id, c);
    });
    return Array.from(unique.values());
  }, [history]);

  const results = useMemo(() => {
    if (query.length < 2) return [];
    const lowerQ = query.toLowerCase();
    // Search local clients (history + mock)
    const localResults = allClients.filter(c =>
      c.phone.includes(query) ||
      (c.email && c.email.toLowerCase().includes(lowerQ)) ||
      c.name.toLowerCase().includes(lowerQ)
    );
    // Merge with API results, deduplicating by phone or id
    const seen = new Set<string>();
    const merged: Client[] = [];
    [...apiResults, ...localResults].forEach(c => {
      const key = c.phone || c.id;
      if (key && !seen.has(key)) {
        seen.add(key);
        merged.push(c);
      }
    });
    return merged;
  }, [query, allClients, apiResults]);

  const openAddModal = () => {
    const isPhone = query.match(/^\d+$/);
    const isEmail = query.includes('@');
    
    setNewClientData({
      name: !isPhone && !isEmail ? query : '',
      phone: isPhone ? query : '',
      email: isEmail ? query : '',
      gender: ClientGender.MALE,
      category: ClientCategory.ADULT,
      notes: ''
    });
    setErrors({});
    setShowAddModal(true);
  };

  const handleInputChange = (field: keyof Client, value: any) => {
    setNewClientData(prev => ({ ...prev, [field]: value }));
    // Clear error for the specific field when user types
    if (errors[field as keyof typeof errors]) {
        setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSaveClient = () => {
    const newErrors: {name?: string; phone?: string; email?: string} = {};
    let isValid = true;

    // 1. Name Validation (Letters and spaces only)
    const nameRegex = /^[a-zA-Z\s]+$/;
    if (!newClientData.name || !newClientData.name.trim()) {
      newErrors.name = t('newClient.nameRequired');
      isValid = false;
    } else if (!nameRegex.test(newClientData.name.trim())) {
      newErrors.name = t('common:validation.nameLettersOnly');
      isValid = false;
    }

    // 2. Phone Validation (Exactly 10 digits)
    const cleanInputPhone = (newClientData.phone || '').replace(/\D/g, '');
    const phoneRegex = /^\d{10}$/;
    
    if (!cleanInputPhone) {
        newErrors.phone = t('newClient.phoneRequired');
        isValid = false;
    } else if (!phoneRegex.test(cleanInputPhone)) {
        newErrors.phone = t('common:validation.invalidPhone');
        isValid = false;
    } else {
        // Duplication Check (Phone)
        const duplicatePhone = allClients.find(c => c.phone.replace(/\D/g, '') === cleanInputPhone);
        if (duplicatePhone) {
            newErrors.phone = t('newClient.phoneAlreadyExists', { name: duplicatePhone.name });
            isValid = false;
        }
    }

    // 3. Email Validation (if provided)
    if (newClientData.email && newClientData.email.trim() !== '') {
       const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
       const cleanEmail = newClientData.email.trim().toLowerCase();
       
       if (!emailRegex.test(cleanEmail)) {
         newErrors.email = t('common:validation.invalidEmail');
         isValid = false;
       } else {
         // Duplication Check (Email)
         const duplicateEmail = allClients.find(c => c.email && c.email.toLowerCase() === cleanEmail && c.email !== 'None');
         if (duplicateEmail) {
             newErrors.email = t('newClient.emailAlreadyExists', { name: duplicateEmail.name });
             isValid = false;
         }
       }
    }

    setErrors(newErrors);

    if (!isValid) return;

    const newClient: Client = {
      id: `c${Date.now()}`,
      name: newClientData.name!.trim(),
      phone: cleanInputPhone, // Storing clean 10 digit number
      email: newClientData.email?.trim() || '',
      gender: newClientData.gender,
      category: newClientData.category,
      notes: newClientData.notes
    };

    setShowAddModal(false);
    onSelectClient(newClient, SessionType.WALK_IN);
    setQuery('');
  };

  const getClientHistory = (clientId: string) => {
    return history.filter(h => h.clientId === clientId).sort((a, b) => b.startTime - a.startTime);
  };

  const getClientStats = (clientHistory: ActiveSession[]) => {
      const totalVisits = clientHistory.length;
      const totalSpend = clientHistory.reduce((acc, session) => acc + session.totalAmount + (session.tipAmount || 0), 0);
      const lastVisit = clientHistory.length > 0 ? new Date(clientHistory[0].startTime).toLocaleDateString() : 'N/A';
      return { totalVisits, totalSpend, lastVisit };
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-2 sm:p-4">
      {/* Search Bar */}
      <div className="relative mb-6">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <Search className="h-5 w-5 text-slate-500" />
        </div>
        <input
          type="text"
          placeholder={t('clientSearch.searchPlaceholder')}
          className="block w-full pl-12 pr-4 py-4 bg-slate-800 border-2 border-slate-700 focus:border-indigo-500 rounded-2xl text-lg transition-colors outline-none text-white placeholder-slate-500"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* Guest Check-in Button - Visible when no search query */}
      {query.length === 0 && (
        <button
          onClick={handleGuestCheckIn}
          className="w-full mb-6 p-4 border-2 border-dashed border-orange-500/50 hover:border-orange-400 rounded-2xl flex items-center justify-between gap-4 bg-orange-500/5 hover:bg-orange-500/10 transition-all group"
        >
          <div className="flex items-center gap-4">
            <div className="bg-orange-500/20 group-hover:bg-orange-500 p-3 rounded-xl transition-colors">
              <UserPlus className="w-6 h-6 text-orange-400 group-hover:text-white" />
            </div>
            <div className="text-left">
              <span className="font-bold text-lg text-orange-300 group-hover:text-orange-200 block">{t('clientSearch.quickGuestCheckIn')}</span>
              <span className="text-sm text-slate-500">{t('clientSearch.startServiceNow')}</span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-orange-400 group-hover:text-orange-200" />
        </button>
      )}

      <div className="space-y-3">
        {results.map(client => (
          <button
            key={client.id}
            onClick={() => { setViewingClient(client); setSessionType(SessionType.WALK_IN); }}
            className="w-full p-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl flex items-center justify-between transition-all group"
          >
            <div className="text-left">
              <p className="font-bold text-lg group-hover:text-indigo-400">{client.name}</p>
              <div className="flex gap-4 text-sm text-slate-400">
                <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {maskPhone(client.phone)}</span>
                {client.email && client.email !== 'None' && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {maskEmail(client.email)}</span>}
              </div>
            </div>
            <div className="flex items-center gap-3">
               {client.category === ClientCategory.CHILD && (
                  <span className="bg-blue-500/20 text-blue-300 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider">{t('common:clientCategory.child')}</span>
               )}
               <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-slate-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                  <ChevronRight className="w-5 h-5" />
               </div>
            </div>
          </button>
        ))}

        {query.length >= 2 && searchingApi && results.length === 0 && (
          <div className="w-full p-6 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
            <span className="text-sm">Searching...</span>
          </div>
        )}

        {query.length >= 2 && !searchingApi && results.length === 0 && (
          <button
            onClick={openAddModal}
            className="w-full p-6 border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-xl flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-indigo-400 transition-all bg-slate-800/30 group"
          >
            <div className="bg-slate-800 group-hover:bg-indigo-600 p-3 rounded-full transition-colors">
                <UserPlus className="w-8 h-8 group-hover:text-white" />
            </div>
            <span className="font-medium text-lg">{t('clientSearch.addNewClient')}</span>
            <span className="text-sm opacity-60">{t('clientSearch.notFoundInDatabase', { query })}</span>
          </button>
        )}
      </div>

      {/* Add Client Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <UserPlus className="w-6 h-6 text-indigo-500" /> {t('newClient.title')}
              </h3>
              <button 
                onClick={() => setShowAddModal(false)} 
                className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-6">
               <div className="space-y-4">
                  {/* Basic Info */}
                  <div className="space-y-3">
                    <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('newClient.fullName')} <span className="text-red-500">*</span></label>
                        <div className="relative">
                            <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                            <input
                                type="text"
                                value={newClientData.name}
                                onChange={(e) => handleInputChange('name', e.target.value)}
                                placeholder={t('newClient.namePlaceholder')}
                                className={`w-full bg-slate-800 border rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none transition-colors ${errors.name ? 'border-red-500 focus:border-red-500' : 'border-slate-700 focus:border-indigo-500'}`}
                                autoFocus
                            />
                        </div>
                        {errors.name && (
                            <div className="flex items-center gap-1.5 mt-1.5 text-red-400 animate-in slide-in-from-left-1">
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span className="text-xs font-bold">{errors.name}</span>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('common:labels.phone')} <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <Phone className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                                <input
                                    type="tel"
                                    value={newClientData.phone}
                                    onChange={(e) => handleInputChange('phone', e.target.value)}
                                    placeholder={t('newClient.phonePlaceholder')}
                                    className={`w-full bg-slate-800 border rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none transition-colors ${errors.phone ? 'border-red-500 focus:border-red-500' : 'border-slate-700 focus:border-indigo-500'}`}
                                    maxLength={10}
                                />
                            </div>
                            {errors.phone && (
                                <div className="flex items-center gap-1.5 mt-1.5 text-red-400 animate-in slide-in-from-left-1">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span className="text-xs font-bold">{errors.phone}</span>
                                </div>
                            )}
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('common:labels.email')}</label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                                <input
                                    type="email"
                                    value={newClientData.email}
                                    onChange={(e) => handleInputChange('email', e.target.value)}
                                    placeholder={t('common:labels.optional')}
                                    className={`w-full bg-slate-800 border rounded-xl py-3 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none transition-colors ${errors.email ? 'border-red-500 focus:border-red-500' : 'border-slate-700 focus:border-indigo-500'}`}
                                />
                            </div>
                            {errors.email && (
                                <div className="flex items-center gap-1.5 mt-1.5 text-red-400 animate-in slide-in-from-left-1">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    <span className="text-xs font-bold">{errors.email}</span>
                                </div>
                            )}
                        </div>
                    </div>
                  </div>

                  {/* Category & Gender */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                     <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">{t('common:labels.category')}</label>
                        <div className="flex bg-slate-800 rounded-xl p-1 border border-slate-700">
                           <button
                             onClick={() => handleInputChange('category', ClientCategory.ADULT)}
                             className={`flex-1 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${newClientData.category === ClientCategory.ADULT ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
                           >
                             <Users className="w-4 h-4" /> {t('common:clientCategory.adult')}
                           </button>
                           <button
                             onClick={() => handleInputChange('category', ClientCategory.CHILD)}
                             className={`flex-1 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${newClientData.category === ClientCategory.CHILD ? 'bg-blue-500 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
                           >
                             <Baby className="w-4 h-4" /> {t('common:clientCategory.child')}
                           </button>
                        </div>
                     </div>

                     <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">{t('common:labels.type')}</label>
                        <div className="flex bg-slate-800 rounded-xl p-1 border border-slate-700">
                           {[ClientGender.MALE, ClientGender.FEMALE, ClientGender.OTHER].map((g) => (
                             <button
                               key={g}
                               onClick={() => handleInputChange('gender', g)}
                               className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${newClientData.gender === g ? 'bg-slate-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
                             >
                               {g === ClientGender.MALE ? t('common:gender.male') : g === ClientGender.FEMALE ? t('common:gender.female') : t('common:gender.other')}
                             </button>
                           ))}
                        </div>
                     </div>
                  </div>

                  {/* Profile Notes */}
                  <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">{t('newClient.profileNotes')}</label>
                      <textarea
                          value={newClientData.notes || ''}
                          onChange={(e) => handleInputChange('notes', e.target.value)}
                          placeholder={t('newClient.notesPlaceholder')}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white placeholder-slate-500 focus:border-indigo-500 outline-none transition-colors min-h-[80px] text-sm"
                      />
                  </div>
               </div>

               <button
                 onClick={handleSaveClient}
                 className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/20 active:scale-95 transition-all mt-4"
               >
                 <Save className="w-5 h-5" /> {t('newClient.saveAndStartSession')}
               </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Profile Modal (Existing View) */}
      {viewingClient && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-800 flex justify-between items-start bg-slate-800/50">
              <div>
                <div className="flex items-center gap-2 mb-1">
                   <h3 className="text-2xl font-bold text-white">{viewingClient.name}</h3>
                   {viewingClient.category === ClientCategory.CHILD && <span className="bg-blue-500/20 text-blue-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border border-blue-500/20">{t('common:clientCategory.child')}</span>}
                   {viewingClient.gender && <span className="bg-slate-700 text-slate-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">{viewingClient.gender === ClientGender.MALE ? t('common:gender.male') : viewingClient.gender === ClientGender.FEMALE ? t('common:gender.female') : t('common:gender.other')}</span>}
                </div>
                <div className="flex flex-col gap-1 text-sm text-slate-400">
                  <span className="flex items-center gap-2"><Phone className="w-3 h-3" /> {maskPhone(viewingClient.phone)}</span>
                  {viewingClient.email && viewingClient.email !== 'None' && <span className="flex items-center gap-2"><Mail className="w-3 h-3" /> {maskEmail(viewingClient.email)}</span>}
                </div>
              </div>
              <button 
                onClick={() => setViewingClient(null)} 
                className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="overflow-y-auto p-6 space-y-6">
               
               {viewingClient.notes && (
                  <div className="bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-xl">
                      <p className="text-[10px] uppercase font-bold text-indigo-400 mb-1 flex items-center gap-1"><StickyNote className="w-3 h-3" /> {t('newClient.profileNotes')}</p>
                      <p className="text-sm text-indigo-100">{viewingClient.notes}</p>
                  </div>
               )}

               {/* Quick Action */}
               <div className="space-y-4">
                 <div className="bg-slate-800 p-2 rounded-xl flex gap-1">
                    {[
                      { type: SessionType.WALK_IN, label: t('sessionType.walkIn'), icon: Footprints },
                      { type: SessionType.ONLINE_BOOKING, label: t('sessionType.online'), icon: Globe },
                      { type: SessionType.PHONE_BOOKING, label: t('sessionType.phone'), icon: Smartphone },
                    ].map(opt => (
                      <button
                        key={opt.type}
                        onClick={() => setSessionType(opt.type)}
                        className={`flex-1 py-2 px-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${sessionType === opt.type ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
                      >
                        <opt.icon className="w-4 h-4" /> {opt.label}
                      </button>
                    ))}
                 </div>

                 <button
                   onClick={() => {
                     onSelectClient(viewingClient, sessionType);
                     setViewingClient(null);
                   }}
                   className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 active:scale-95 transition-all"
                 >
                   <Play className="w-5 h-5" /> {t('clientProfile.startNewSession')}
                 </button>

                 {viewingClient.phone ? (
                   <button
                     onClick={() => {
                       setViewingClient(null);
                       navigate(`/client/${encodeURIComponent(viewingClient.phone)}`);
                     }}
                     className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 border border-slate-700 transition-all"
                   >
                     <ExternalLink className="w-4 h-4" /> {t('clientProfile.viewFullProfile')}
                   </button>
                 ) : (
                   <div className="w-full bg-slate-800/50 text-slate-500 font-bold py-3 rounded-xl flex items-center justify-center gap-2 border border-slate-700/50 cursor-not-allowed">
                     <ExternalLink className="w-4 h-4" /> {t('clientProfile.noProfileGuest')}
                   </div>
                 )}
               </div>

               {/* Stats */}
               {(() => {
                 const clientHistory = getClientHistory(viewingClient.id);
                 const stats = getClientStats(clientHistory);

                 return (
                   <div className="grid grid-cols-3 gap-3">
                     <div className="bg-slate-800 p-3 rounded-xl text-center border border-slate-700">
                        <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">{t('common:labels.visits')}</p>
                        <p className="text-xl font-black text-white">{stats.totalVisits}</p>
                     </div>
                     <div className="bg-slate-800 p-3 rounded-xl text-center border border-slate-700">
                        <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">{t('common:labels.spent')}</p>
                        <p className="text-xl font-black text-indigo-400">{formatCurrency(stats.totalSpend)}</p>
                     </div>
                     <div className="bg-slate-800 p-3 rounded-xl text-center border border-slate-700">
                        <p className="text-[10px] uppercase font-bold text-slate-500 mb-1">{t('common:labels.last')}</p>
                        <p className="text-sm font-bold text-white mt-1">{stats.lastVisit}</p>
                     </div>
                   </div>
                 );
               })()}

               {/* History List */}
               <div>
                  <h4 className="flex items-center gap-2 font-bold text-slate-300 mb-4 uppercase text-xs tracking-wider">
                    <HistoryIcon className="w-4 h-4" /> {t('clientSearch.serviceHistory')}
                  </h4>

                  <div className="space-y-4">
                    {getClientHistory(viewingClient.id).length === 0 ? (
                      <p className="text-center text-slate-500 py-8 italic">{t('clientSearch.noPreviousHistory')}</p>
                    ) : (
                      getClientHistory(viewingClient.id).map(session => (
                        <div key={session.id} className="bg-slate-800/50 border border-slate-800 rounded-2xl p-4">
                           <div className="flex justify-between items-center mb-2">
                              <span className="text-sm font-bold text-slate-300 flex items-center gap-2">
                                <Calendar className="w-3 h-3 text-indigo-400" />
                                {new Date(session.startTime).toLocaleDateString()}
                              </span>
                              <span className="text-sm font-mono text-slate-400">
                                {formatCurrency(session.totalAmount + (session.tipAmount || 0))}
                              </span>
                           </div>
                           {session.employeeName && (
                             <p className="text-xs text-slate-500 mb-3 flex items-center gap-1">
                               <Scissors className="w-3 h-3" /> {t('clientSearch.stylist')}: <span className="text-indigo-400 font-medium">{session.employeeName}</span>
                             </p>
                           )}
                           
                           <div className="space-y-2">
                             {session.services.map((s, idx) => (
                               <div key={idx} className="text-sm">
                                  <div className="flex justify-between text-slate-400">
                                    <span>{s.name}</span>
                                  </div>
                                  {s.notes && (
                                    <div className="mt-1 flex gap-2 items-start bg-yellow-500/10 p-2 rounded-lg border border-yellow-500/10">
                                      <StickyNote className="w-3 h-3 text-yellow-500 shrink-0 mt-0.5" />
                                      <p className="text-xs text-yellow-200/80 italic leading-relaxed">{s.notes}</p>
                                    </div>
                                  )}
                               </div>
                             ))}
                           </div>
                        </div>
                      ))
                    )}
                  </div>
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
