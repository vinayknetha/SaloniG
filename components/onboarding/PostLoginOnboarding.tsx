import React, { useState, useEffect } from 'react';
import { CheckCircle, Loader2, ArrowRight, ArrowLeft, Clock, Plus, Trash2, Scissors, Users, Edit2, X, Save } from 'lucide-react';

interface PostLoginOnboardingProps {
  businessId: string;
  storeId: string;
  businessScale: string;
  onComplete: () => void;
}

interface ServiceItem {
  serviceId: string;
  serviceName: string;
  categoryName: string;
  basePrice: number;
  durationMinutes: number;
  enabled: boolean;
  editing: boolean;
}

interface StaffInvite {
  name: string;
  phone: string;
}

interface DayHours {
  open: string;
  close: string;
  isOpen: boolean;
}

type OperatingHours = Record<string, DayHours>;

type WizardStep = 'services' | 'staff' | 'hours';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_LABELS: Record<string, string> = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday',
  thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday'
};

export const PostLoginOnboarding: React.FC<PostLoginOnboardingProps> = ({
  businessId, storeId, businessScale, onComplete
}) => {
  const [currentStep, setCurrentStep] = useState<WizardStep>('services');
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([{ name: '', phone: '' }]);
  const [hours, setHours] = useState<OperatingHours>({});
  const [storeName, setStoreName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isSolo = businessScale === 'solo';
  const steps: WizardStep[] = isSolo ? ['services', 'hours'] : ['services', 'staff', 'hours'];

  const stepLabels: Record<WizardStep, string> = {
    services: 'Review Services',
    staff: 'Invite Staff',
    hours: 'Store Hours'
  };

  // Load data on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch services
      const svcRes = await fetch(`/api/services?businessId=${businessId}&storeId=${storeId}&limit=100`);
      if (svcRes.ok) {
        const svcData = await svcRes.json();
        const svcList = (svcData.data || svcData || []).map((s: any) => ({
          serviceId: s.serviceId || s.service_id,
          serviceName: s.serviceName || s.service_name,
          categoryName: s.categoryName || s.category_name || 'Other',
          basePrice: parseFloat(s.basePrice || s.base_price || 0),
          durationMinutes: parseInt(s.durationMinutes || s.duration_minutes || 30),
          enabled: (s.status || 'active') === 'active',
          editing: false
        }));
        setServices(svcList);
      }

      // Fetch store hours
      const storeRes = await fetch(`/api/stores/${storeId}`);
      if (storeRes.ok) {
        const storeData = await storeRes.json();
        const store = storeData.data || storeData;
        setStoreName(store.storeName || store.store_name || 'Your Store');
        const opHours = store.operatingHours || store.operating_hours;
        if (opHours) {
          const parsed = typeof opHours === 'string' ? JSON.parse(opHours) : opHours;
          setHours(parsed);
        } else {
          // Default hours
          const defaults: OperatingHours = {};
          DAYS.forEach(d => { defaults[d] = { open: '09:00', close: '21:00', isOpen: true }; });
          setHours(defaults);
        }
      }
    } catch (err) {
      console.error('Failed to load onboarding data:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleService = (idx: number) => {
    setServices(prev => prev.map((s, i) => i === idx ? { ...s, enabled: !s.enabled } : s));
  };

  const startEditService = (idx: number) => {
    setServices(prev => prev.map((s, i) => i === idx ? { ...s, editing: true } : s));
  };

  const updateServicePrice = (idx: number, price: string) => {
    const val = parseFloat(price) || 0;
    setServices(prev => prev.map((s, i) => i === idx ? { ...s, basePrice: val } : s));
  };

  const saveServiceEdit = (idx: number) => {
    setServices(prev => prev.map((s, i) => i === idx ? { ...s, editing: false } : s));
  };

  const updateHours = (day: string, field: keyof DayHours, value: string | boolean) => {
    setHours(prev => ({
      ...prev,
      [day]: { ...prev[day], [field]: value }
    }));
  };

  const addStaffInvite = () => {
    setStaffInvites(prev => [...prev, { name: '', phone: '' }]);
  };

  const removeStaffInvite = (idx: number) => {
    setStaffInvites(prev => prev.filter((_, i) => i !== idx));
  };

  const updateStaffInvite = (idx: number, field: keyof StaffInvite, value: string) => {
    setStaffInvites(prev => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s));
  };

  const handleNext = () => {
    const currentIdx = steps.indexOf(currentStep);
    if (currentIdx < steps.length - 1) {
      setCurrentStep(steps[currentIdx + 1]);
    }
  };

  const handleBack = () => {
    const currentIdx = steps.indexOf(currentStep);
    if (currentIdx > 0) {
      setCurrentStep(steps[currentIdx - 1]);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      // 1. Update service statuses (disable toggled-off services)
      for (const svc of services) {
        const newStatus = svc.enabled ? 'active' : 'inactive';
        await fetch(`/api/services/${svc.serviceId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus, basePrice: svc.basePrice })
        });
      }

      // 2. Update store hours
      await fetch(`/api/stores/${storeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operatingHours: hours })
      });

      // 3. Mark onboarding complete
      await fetch('/api/onboarding/complete', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId })
      });

      onComplete();
    } catch (err) {
      console.error('Failed to complete onboarding:', err);
    } finally {
      setSaving(false);
    }
  };

  // Group services by category
  const groupedServices: Record<string, ServiceItem[]> = {};
  services.forEach(s => {
    const cat = s.categoryName || 'Other';
    if (!groupedServices[cat]) groupedServices[cat] = [];
    groupedServices[cat].push(s);
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400 mx-auto mb-4" />
          <p className="text-slate-400">Setting up your workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-indigo-600 rounded-2xl shadow-lg mb-4">
            <Scissors className="text-white w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">Welcome to SalonMate!</h1>
          <p className="text-slate-400 text-sm">Let's set up your business in a few quick steps</p>
        </div>

        {/* Step Indicator */}
        <div className="flex justify-center items-center gap-3 mb-6">
          {steps.map((step, idx) => {
            const isActive = step === currentStep;
            const isPast = steps.indexOf(currentStep) > idx;
            return (
              <React.Fragment key={step}>
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${
                    isActive ? 'bg-indigo-600 text-white' :
                    isPast ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                    'bg-slate-800 text-slate-500 border border-slate-700'
                  }`}>
                    {isPast ? <CheckCircle className="w-4 h-4" /> : idx + 1}
                  </div>
                  <span className={`text-xs font-medium hidden sm:inline ${isActive ? 'text-white' : isPast ? 'text-green-400' : 'text-slate-500'}`}>
                    {stepLabels[step]}
                  </span>
                </div>
                {idx < steps.length - 1 && <div className={`w-8 h-0.5 ${isPast ? 'bg-green-500/50' : 'bg-slate-700'}`} />}
              </React.Fragment>
            );
          })}
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-6">
          {/* Step 1: Services */}
          {currentStep === 'services' && (
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Review Your Services</h2>
              <p className="text-slate-400 text-sm mb-4">We've added common services for your business. Toggle off any you don't offer, and edit prices as needed.</p>

              <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
                {Object.entries(groupedServices).map(([category, catServices]) => (
                  <div key={category}>
                    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">{category}</h3>
                    <div className="space-y-1">
                      {catServices.map((svc) => {
                        const idx = services.findIndex(s => s.serviceId === svc.serviceId);
                        return (
                          <div key={svc.serviceId} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
                            svc.enabled ? 'bg-slate-800/50' : 'bg-slate-800/20 opacity-60'
                          }`}>
                            <button
                              type="button"
                              onClick={() => toggleService(idx)}
                              className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 transition-all ${
                                svc.enabled ? 'bg-indigo-600 text-white' : 'bg-slate-700 border border-slate-600'
                              }`}
                            >
                              {svc.enabled && <CheckCircle className="w-3 h-3" />}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm text-white font-medium truncate">{svc.serviceName}</div>
                              <div className="text-xs text-slate-500">{svc.durationMinutes} min</div>
                            </div>
                            {svc.editing ? (
                              <div className="flex items-center gap-1">
                                <span className="text-slate-400 text-sm">₹</span>
                                <input
                                  type="number"
                                  value={svc.basePrice}
                                  onChange={e => updateServicePrice(idx, e.target.value)}
                                  className="w-20 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white outline-none"
                                  autoFocus
                                />
                                <button onClick={() => saveServiceEdit(idx)} className="p-1 text-green-400 hover:text-green-300">
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-white font-medium">₹{svc.basePrice}</span>
                                {svc.enabled && (
                                  <button onClick={() => startEditService(idx)} className="p-1 text-slate-500 hover:text-slate-300">
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {services.length === 0 && (
                  <div className="text-center py-8 text-slate-500">
                    <p>No services found. You can add services later from your dashboard.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Staff (skipped for solo) */}
          {currentStep === 'staff' && (
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Invite Your Team</h2>
              <p className="text-slate-400 text-sm mb-4">Add team members now or skip and invite them later from the Staff page.</p>

              <div className="space-y-3">
                {staffInvites.map((invite, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={invite.name}
                      onChange={e => updateStaffInvite(idx, 'name', e.target.value)}
                      placeholder="Name"
                      className="flex-1 bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-xl py-2.5 px-3 text-sm outline-none text-white placeholder:text-slate-600"
                    />
                    <input
                      type="tel"
                      value={invite.phone}
                      onChange={e => updateStaffInvite(idx, 'phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="Phone"
                      className="w-32 bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-xl py-2.5 px-3 text-sm outline-none text-white placeholder:text-slate-600"
                    />
                    {staffInvites.length > 1 && (
                      <button onClick={() => removeStaffInvite(idx)} className="p-2 text-slate-500 hover:text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addStaffInvite}
                className="mt-3 flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300"
              >
                <Plus className="w-4 h-4" /> Add another
              </button>

              <p className="text-xs text-slate-500 mt-4">Staff members will be saved for you to invite later from the Staff page.</p>
            </div>
          )}

          {/* Step 3: Store Hours */}
          {currentStep === 'hours' && (
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Set Store Hours</h2>
              <p className="text-slate-400 text-sm mb-4">
                {storeName} - Set your opening and closing times for each day.
              </p>

              <div className="space-y-2">
                {DAYS.map(day => {
                  const dayHours = hours[day] || { open: '09:00', close: '21:00', isOpen: true };
                  return (
                    <div key={day} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
                      dayHours.isOpen ? 'bg-slate-800/50' : 'bg-slate-800/20 opacity-60'
                    }`}>
                      <button
                        type="button"
                        onClick={() => updateHours(day, 'isOpen', !dayHours.isOpen)}
                        className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${
                          dayHours.isOpen ? 'bg-indigo-600 text-white' : 'bg-slate-700 border border-slate-600'
                        }`}
                      >
                        {dayHours.isOpen && <CheckCircle className="w-3 h-3" />}
                      </button>
                      <span className="text-sm text-white font-medium w-24">{DAY_LABELS[day]}</span>
                      {dayHours.isOpen ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="time"
                            value={dayHours.open}
                            onChange={e => updateHours(day, 'open', e.target.value)}
                            className="bg-slate-700 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-white outline-none"
                          />
                          <span className="text-slate-500 text-sm">to</span>
                          <input
                            type="time"
                            value={dayHours.close}
                            onChange={e => updateHours(day, 'close', e.target.value)}
                            className="bg-slate-700 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-white outline-none"
                          />
                        </div>
                      ) : (
                        <span className="text-sm text-slate-500 italic">Closed</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-6">
            {steps.indexOf(currentStep) > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            )}

            {steps.indexOf(currentStep) < steps.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={saving}
                className="flex-1 py-3 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {saving ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
                ) : (
                  <><CheckCircle className="w-4 h-4" /> Finish Setup</>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
