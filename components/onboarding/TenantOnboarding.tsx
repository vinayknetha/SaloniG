import React, { useState, useEffect } from 'react';
import { Building2, User, MapPin, ArrowRight, ArrowLeft, Loader2, CheckCircle, Eye, EyeOff, AlertCircle, Scissors, Store, Users, Armchair } from 'lucide-react';

interface TenantOnboardingProps {
  onSuccess: () => void;
  onBack: () => void;
}

type Step = 'setup' | 'business' | 'owner' | 'store';

interface FormData {
  // Setup info (pre-page)
  businessScale: 'solo' | 'small_team' | 'multi_store';
  numberOfStores: string;
  seatCapacity: string;
  numberOfEmployees: string;

  // Business info
  businessName: string;
  tradingName: string;
  industryType: 'salon' | 'barbershop' | 'spa' | 'beauty_parlor';

  // Owner info
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;

  // Store info (optional)
  storeName: string;
  storeAddress: string;
  storeCity: string;
  storeState: string;
  storePincode: string;
  storePhone: string;

  // Subscription choice
  subscriptionChoice: 'free_trial' | 'paid_subscription';
}

const INDUSTRY_OPTIONS = [
  { value: 'salon', label: 'Salon' },
  { value: 'barbershop', label: 'Barbershop' },
  { value: 'spa', label: 'Spa' },
  { value: 'beauty_parlor', label: 'Beauty Parlor' }
];

interface WebPlan {
  id: string;
  name: string;
  slug: string;
  monthlyPrice: number;
  staffLimit: string;
  description: string;
  features: string[];
  isHighlighted: boolean;
  sortOrder: number;
}

export const TenantOnboarding: React.FC<TenantOnboardingProps> = ({ onSuccess, onBack }) => {
  const [currentStep, setCurrentStep] = useState<Step>('setup');
  const [formData, setFormData] = useState<FormData>({
    businessScale: 'solo',
    numberOfStores: '1',
    seatCapacity: '1',
    numberOfEmployees: '1',
    businessName: '',
    tradingName: '',
    industryType: 'salon',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    storeName: '',
    storeAddress: '',
    storeCity: '',
    storeState: '',
    storePincode: '',
    storePhone: '',
    subscriptionChoice: 'free_trial'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [plans, setPlans] = useState<WebPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  // Fetch plans on mount
  useEffect(() => {
    fetch('/api/website/pricing')
      .then(res => res.json())
      .then(data => {
        if (data.plans) setPlans(data.plans);
      })
      .catch(err => console.error('Failed to fetch plans:', err));
  }, []);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [businessNameStatus, setBusinessNameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [businessNameExisting, setBusinessNameExisting] = useState<string | null>(null);
  const [storeNameStatus, setStoreNameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [storeNameExisting, setStoreNameExisting] = useState<string | null>(null);

  // Debounced business name uniqueness check
  useEffect(() => {
    const name = formData.businessName.trim();
    if (name.length < 2) { setBusinessNameStatus('idle'); return; }
    setBusinessNameStatus('checking');
    const timer = setTimeout(() => {
      fetch(`/api/auth/check-business-name?name=${encodeURIComponent(name)}`)
        .then(r => r.json())
        .then(data => {
          setBusinessNameStatus(data.available ? 'available' : 'taken');
          setBusinessNameExisting(data.existing || null);
        })
        .catch(() => setBusinessNameStatus('idle'));
    }, 500);
    return () => clearTimeout(timer);
  }, [formData.businessName]);

  // Debounced store name uniqueness check
  useEffect(() => {
    const name = formData.storeName.trim();
    if (name.length < 2) { setStoreNameStatus('idle'); return; }
    setStoreNameStatus('checking');
    const timer = setTimeout(() => {
      fetch(`/api/auth/check-store-name?name=${encodeURIComponent(name)}`)
        .then(r => r.json())
        .then(data => {
          setStoreNameStatus(data.available ? 'available' : 'taken');
          setStoreNameExisting(data.existing || null);
        })
        .catch(() => setStoreNameStatus('idle'));
    }, 500);
    return () => clearTimeout(timer);
  }, [formData.storeName]);

  const steps: { key: Step; label: string; icon: React.ReactNode }[] = [
    { key: 'setup', label: 'Setup', icon: <Store className="w-4 h-4" /> },
    { key: 'business', label: 'Business', icon: <Building2 className="w-4 h-4" /> },
    { key: 'owner', label: 'Account', icon: <User className="w-4 h-4" /> },
    { key: 'store', label: 'Store', icon: <MapPin className="w-4 h-4" /> }
  ];

  useEffect(() => {
    const errors: string[] = [];
    if (formData.password) {
      if (formData.password.length < 8) errors.push('At least 8 characters');
      if (!/[A-Z]/.test(formData.password)) errors.push('One uppercase letter');
      if (!/[a-z]/.test(formData.password)) errors.push('One lowercase letter');
      if (!/[0-9]/.test(formData.password)) errors.push('One number');
    }
    setValidationErrors(errors);
  }, [formData.password]);

  // Minimum values per business scale
  const scaleMinimums: Record<string, { stores: number; seats: number; employees: number }> = {
    solo: { stores: 1, seats: 1, employees: 1 },
    small_team: { stores: 1, seats: 2, employees: 2 },
    multi_store: { stores: 2, seats: 2, employees: 2 },
  };

  const updateField = (field: keyof FormData, value: string) => {
    if (field === 'businessScale') {
      const mins = scaleMinimums[value] || scaleMinimums.solo;
      setFormData(prev => ({
        ...prev,
        businessScale: value as FormData['businessScale'],
        numberOfStores: Math.max(parseInt(prev.numberOfStores) || 1, mins.stores).toString(),
        seatCapacity: Math.max(parseInt(prev.seatCapacity) || 1, mins.seats).toString(),
        numberOfEmployees: Math.max(parseInt(prev.numberOfEmployees) || 1, mins.employees).toString(),
      }));
      setError('');
      return;
    }
    setFormData(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const validateBusinessStep = (): boolean => {
    if (!formData.businessName.trim()) {
      setError('Business name is required');
      return false;
    }
    if (formData.businessName.length < 2) {
      setError('Business name must be at least 2 characters');
      return false;
    }
    if (businessNameStatus === 'taken') {
      setError(`Business name "${businessNameExisting}" is already registered. Please choose a different name.`);
      return false;
    }
    if (businessNameStatus === 'checking') {
      setError('Please wait, checking business name availability...');
      return false;
    }
    return true;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  // Recommend plan based on scale
  const getRecommendedSlug = () => {
    if (formData.businessScale === 'multi_store') return 'expand';
    if (formData.businessScale === 'small_team') return 'grow';
    return 'starter';
  };

  const validateOwnerStep = (): boolean => {
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError('First and last name are required');
      return false;
    }
    if (!formData.email.trim()) {
      setError('Email is required');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Please enter a valid email address');
      return false;
    }
    if (validationErrors.length > 0) {
      setError('Please fix password requirements');
      return false;
    }
    if (!formData.phone.trim() || formData.phone.length !== 10) {
      setError('Please enter a valid 10-digit phone number');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return false;
    }
    return true;
  };

  const validateSetupStep = (): boolean => {
    const storeCount = parseInt(formData.numberOfStores);
    if (!formData.numberOfStores || storeCount < 1) {
      setError('Please enter at least 1 store');
      return false;
    }
    if (storeCount > 50) {
      setError('Maximum 50 stores allowed');
      return false;
    }
    const seats = parseInt(formData.seatCapacity);
    if (!formData.seatCapacity || seats < 1) {
      setError('Please enter total seat/chair capacity');
      return false;
    }
    if (seats > 500) {
      setError('Maximum 500 seats allowed');
      return false;
    }
    const employees = parseInt(formData.numberOfEmployees);
    if (!formData.numberOfEmployees || employees < 1) {
      setError('Please enter number of employees');
      return false;
    }
    if (employees > 500) {
      setError('Maximum 500 employees allowed');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    setError('');
    if (currentStep === 'setup') {
      if (validateSetupStep()) {
        setCurrentStep('business');
      }
    } else if (currentStep === 'business') {
      if (validateBusinessStep()) {
        setCurrentStep('owner');
      }
    } else if (currentStep === 'owner') {
      if (validateOwnerStep()) {
        setCurrentStep('store');
      }
    }
  };

  const handleBack = () => {
    setError('');
    if (currentStep === 'business') {
      setCurrentStep('setup');
    } else if (currentStep === 'owner') {
      setCurrentStep('business');
    } else if (currentStep === 'store') {
      setCurrentStep('owner');
    } else {
      onBack();
    }
  };

  const handleSubmit = async () => {
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          selectedPlanId: selectedPlanId || plans.find(p => p.slug === getRecommendedSlug())?.id || null,
          selectedPlanName: selectedPlanId ? plans.find(p => p.id === selectedPlanId)?.name : plans.find(p => p.slug === getRecommendedSlug())?.name || null,
        })
      });

      if (response.ok) {
        setIsSuccess(true);
      } else {
        const data = await response.json();
        // Show detailed validation errors if available
        if (data.details && Array.isArray(data.details)) {
          const errorMessages = data.details.map((d: any) => `${d.field}: ${d.message}`).join(', ');
          setError(errorMessages || data.message || 'Registration failed');
        } else {
          setError(data.message || 'Registration failed');
        }
        console.error('Registration error:', data);
      }
    } catch (err) {
      setError('Unable to connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="w-full max-w-md">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl text-center">
            <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-4">Application Submitted!</h2>
            <p className="text-slate-400 mb-4">
              Your business <span className="text-white font-medium">{formData.businessName}</span> has been registered successfully.
            </p>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-6">
              <p className="text-amber-400 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                Your application is pending approval. You'll be notified once it's approved and you can start using SalonMate.
              </p>
            </div>
            <button
              onClick={onSuccess}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-2xl transition-colors"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-3xl shadow-2xl shadow-indigo-600/20 mb-4 transform -rotate-6">
            <Scissors className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-white">Create Your Business</h1>
          <p className="text-slate-400 text-sm mt-1">Get started with SalonMate in minutes</p>
        </div>

        {/* Step Indicator */}
        <div className="flex justify-between items-center mb-8 px-4">
          {steps.map((step, index) => {
            const isActive = step.key === currentStep;
            const isPast = steps.findIndex(s => s.key === currentStep) > index;

            return (
              <React.Fragment key={step.key}>
                <div className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                    isActive ? 'bg-indigo-600 text-white' :
                    isPast ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                    'bg-slate-800 text-slate-500 border border-slate-700'
                  }`}>
                    {isPast ? <CheckCircle className="w-5 h-5" /> : step.icon}
                  </div>
                  <span className={`text-xs font-bold mt-2 ${
                    isActive ? 'text-white' : isPast ? 'text-green-400' : 'text-slate-500'
                  }`}>{step.label}</span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 ${isPast ? 'bg-green-500/50' : 'bg-slate-700'}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-3xl">
          {/* Setup Step - Business Scale */}
          {currentStep === 'setup' && (
            <div className="space-y-5">
              <div className="text-center mb-6">
                <h2 className="text-lg font-bold text-white mb-2">Tell us about your business</h2>
                <p className="text-slate-400 text-sm">This helps us customize SalonMate for you</p>
              </div>

              {/* Business Scale */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Business Scale *</label>
                <div className="grid grid-cols-3 gap-3">
                  {([
                    { value: 'solo', label: 'Solo', desc: 'Just me', icon: <User className="w-5 h-5" /> },
                    { value: 'small_team', label: 'Small Team', desc: '2-10 staff', icon: <Users className="w-5 h-5" /> },
                    { value: 'multi_store', label: 'Multi-Store', desc: 'Multiple locations', icon: <Building2 className="w-5 h-5" /> },
                  ] as const).map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateField('businessScale', opt.value)}
                      className={`p-3 rounded-xl text-center transition-all ${
                        formData.businessScale === opt.value
                          ? 'bg-indigo-600 text-white border border-indigo-500'
                          : 'bg-slate-800/50 text-slate-300 border border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex justify-center mb-1">{opt.icon}</div>
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className={`text-[10px] mt-0.5 ${formData.businessScale === opt.value ? 'text-indigo-200' : 'text-slate-500'}`}>{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">How many stores do you have? *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Store className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.numberOfStores}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                      const num = parseInt(val);
                      if (val === '' || num <= 50) updateField('numberOfStores', val);
                    }}
                    onBlur={() => {
                      const min = scaleMinimums[formData.businessScale]?.stores || 1;
                      const num = parseInt(formData.numberOfStores) || 0;
                      if (num < min) updateField('numberOfStores', min.toString());
                    }}
                    placeholder="Enter number of stores"
                    className="w-full bg-slate-800\50 border border-slate-700 focus:border-indigo-500 rounded-xl py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Total seat/chair capacity *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Armchair className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.seatCapacity}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                      const num = parseInt(val);
                      if (val === '' || num <= 500) updateField('seatCapacity', val);
                    }}
                    onBlur={() => {
                      const min = scaleMinimums[formData.businessScale]?.seats || 1;
                      const num = parseInt(formData.seatCapacity) || 0;
                      if (num < min) updateField('seatCapacity', min.toString());
                    }}
                    placeholder="Enter number of seats/chairs"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-xl py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
                <p className="text-xs text-slate-500 ml-1">Total seats/chairs across all stores</p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">How many employees? *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Users className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.numberOfEmployees}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                      const num = parseInt(val);
                      if (val === '' || num <= 500) updateField('numberOfEmployees', val);
                    }}
                    onBlur={() => {
                      const min = scaleMinimums[formData.businessScale]?.employees || 1;
                      const num = parseInt(formData.numberOfEmployees) || 0;
                      if (num < min) updateField('numberOfEmployees', min.toString());
                    }}
                    placeholder="Enter number of employees"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-xl py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
                <p className="text-xs text-slate-500 ml-1">Total employees across all stores</p>
              </div>

              {/* Plan Selection */}
              {plans.length > 0 && parseInt(formData.numberOfEmployees) > 0 && (
                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Select a Plan</label>
                    <span className="px-3 py-1 bg-green-500/20 text-green-300 text-xs font-bold rounded-full border border-green-500/30">14 Days Free Trial</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {plans.filter(p => p.monthlyPrice > 0).map(plan => {
                      const isRecommended = plan.slug === getRecommendedSlug();
                      const isSelected = selectedPlanId === plan.id || (!selectedPlanId && isRecommended);
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`relative p-4 rounded-xl text-left transition-all ${
                            isSelected
                              ? 'bg-indigo-600 border-2 border-indigo-400 ring-2 ring-indigo-500/30'
                              : 'bg-slate-800/50 border-2 border-slate-700 hover:border-slate-600'
                          }`}
                        >
                          {isRecommended && (
                            <span className="absolute -top-2.5 left-3 px-2 py-0.5 bg-amber-500 text-black text-[10px] font-bold rounded-full uppercase">Recommended</span>
                          )}
                          <div className={`text-sm font-bold ${isSelected ? 'text-white' : 'text-slate-300'}`}>{plan.name}</div>
                          <div className={`text-lg font-black mt-1 ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                            {formatCurrency(plan.monthlyPrice)}
                            <span className={`text-xs font-normal ${isSelected ? 'text-indigo-200' : 'text-slate-500'}`}>/mo</span>
                          </div>
                          <div className={`text-[10px] mt-1 ${isSelected ? 'text-indigo-200' : 'text-slate-500'}`}>{plan.staffLimit}</div>
                          <ul className={`mt-2 space-y-0.5 ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                            {(plan.features || []).slice(0, 3).map((f, i) => (
                              <li key={i} className="text-[10px] flex items-start gap-1">
                                <span className="mt-0.5">•</span> {f}
                              </li>
                            ))}
                            {(plan.features || []).length > 3 && (
                              <li className="text-[10px] italic">+{plan.features.length - 3} more</li>
                            )}
                          </ul>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-500 ml-1">* GST extra as applicable. You can change your plan anytime.</p>
                </div>
              )}
            </div>
          )}

          {/* Business Info Step */}
          {currentStep === 'business' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Business Name *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Building2 className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    value={formData.businessName}
                    onChange={(e) => updateField('businessName', e.target.value)}
                    placeholder="e.g., Urban Cuts Salon"
                    className={`w-full bg-slate-800/50 border rounded-2xl py-4 pl-12 pr-10 outline-none text-white transition-all placeholder:text-slate-600 ${
                      businessNameStatus === 'taken' ? 'border-red-500 focus:border-red-500' :
                      businessNameStatus === 'available' ? 'border-green-500 focus:border-green-500' :
                      'border-slate-700 focus:border-indigo-500'
                    }`}
                  />
                  {formData.businessName.trim().length >= 2 && (
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                      {businessNameStatus === 'checking' && <Loader2 className="h-4 w-4 text-slate-400 animate-spin" />}
                      {businessNameStatus === 'available' && <CheckCircle className="h-4 w-4 text-green-400" />}
                      {businessNameStatus === 'taken' && <AlertCircle className="h-4 w-4 text-red-400" />}
                    </div>
                  )}
                </div>
                {businessNameStatus === 'taken' && (() => {
                  const base = formData.businessName.trim();
                  const suggestions = [
                    `${base} - Main Branch`,
                    `${base} Studio`,
                    `${base} Salon & Spa`,
                    `${base} Grooming Lounge`,
                  ];
                  return (
                    <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 space-y-2">
                      <p className="text-xs text-red-400">
                        "{businessNameExisting}" is already registered. Try adding your street, area, or branch name to make it unique:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestions.map((s, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => updateField('businessName', s)}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white text-[11px] rounded-lg border border-slate-700 hover:border-indigo-500 transition-colors"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-500">Or add your area/locality, e.g. "{base} - MG Road"</p>
                    </div>
                  );
                })()}
                {businessNameStatus === 'available' && formData.businessName.trim().length >= 2 && (
                  <p className="text-xs text-green-400 ml-1">Name is available!</p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Trading Name (Optional)</label>
                <input
                  type="text"
                  value={formData.tradingName}
                  onChange={(e) => updateField('tradingName', e.target.value)}
                  placeholder="Brand name if different"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-4 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Industry Type</label>
                <div className="grid grid-cols-2 gap-3">
                  {INDUSTRY_OPTIONS.map(option => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => updateField('industryType', option.value as any)}
                      className={`py-3 px-4 rounded-xl text-sm font-bold transition-all ${
                        formData.industryType === option.value
                          ? 'bg-indigo-600 text-white border border-indigo-500'
                          : 'bg-slate-800/50 text-slate-300 border border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Owner Account Step */}
          {currentStep === 'owner' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">First Name *</label>
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={(e) => updateField('firstName', e.target.value)}
                    placeholder="First name"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Last Name *</label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => updateField('lastName', e.target.value)}
                    placeholder="Last name"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="your@email.com"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Phone *</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit phone number"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    placeholder="Create password"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 pr-12 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 text-slate-500 hover:text-slate-300" />
                    ) : (
                      <Eye className="h-5 w-5 text-slate-500 hover:text-slate-300" />
                    )}
                  </button>
                </div>
                {formData.password && validationErrors.length > 0 && (
                  <div className="space-y-1">
                    {validationErrors.map((err, i) => (
                      <p key={i} className="text-xs text-amber-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {err}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Confirm Password *</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirmPassword}
                    onChange={(e) => updateField('confirmPassword', e.target.value)}
                    placeholder="Confirm password"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 pr-12 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-5 w-5 text-slate-500 hover:text-slate-300" />
                    ) : (
                      <Eye className="h-5 w-5 text-slate-500 hover:text-slate-300" />
                    )}
                  </button>
                </div>
                {formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword && (
                  <p className="text-xs text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Passwords do not match
                  </p>
                )}
              </div>
            </div>
          )}

          {/* First Store Step */}
          {currentStep === 'store' && (
            <div className="space-y-4">
              <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 mb-4">
                <p className="text-slate-400 text-sm">
                  You can add your first store now, or skip this step and add stores later from your dashboard.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Store Name</label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.storeName}
                    onChange={(e) => updateField('storeName', e.target.value)}
                    placeholder="e.g., Main Branch"
                    className={`w-full bg-slate-800/50 border rounded-2xl py-3 px-4 pr-10 outline-none text-white transition-all placeholder:text-slate-600 ${
                      storeNameStatus === 'taken' ? 'border-red-500 focus:border-red-500' :
                      storeNameStatus === 'available' ? 'border-green-500 focus:border-green-500' :
                      'border-slate-700 focus:border-indigo-500'
                    }`}
                  />
                  {formData.storeName.trim().length >= 2 && (
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                      {storeNameStatus === 'checking' && <Loader2 className="h-4 w-4 text-slate-400 animate-spin" />}
                      {storeNameStatus === 'available' && <CheckCircle className="h-4 w-4 text-green-400" />}
                      {storeNameStatus === 'taken' && <AlertCircle className="h-4 w-4 text-red-400" />}
                    </div>
                  )}
                </div>
                {storeNameStatus === 'taken' && (() => {
                  const base = formData.storeName.trim();
                  const suggestions = [
                    `${base} - Main Branch`,
                    `${base} - ${formData.storeCity || 'City'}`,
                    `${base} Studio`,
                    `${base} Salon`,
                  ];
                  return (
                    <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 space-y-2">
                      <p className="text-xs text-red-400">
                        "{storeNameExisting}" is already registered. Try adding your area or branch:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestions.map((s, i) => (
                          <button key={i} type="button" onClick={() => updateField('storeName', s)}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white text-[11px] rounded-lg border border-slate-700 hover:border-indigo-500 transition-colors">
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {storeNameStatus === 'available' && formData.storeName.trim().length >= 2 && (
                  <p className="text-xs text-green-400 ml-1">Name is available!</p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Address</label>
                <input
                  type="text"
                  value={formData.storeAddress}
                  onChange={(e) => updateField('storeAddress', e.target.value)}
                  placeholder="Street address"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">City</label>
                  <input
                    type="text"
                    value={formData.storeCity}
                    onChange={(e) => updateField('storeCity', e.target.value)}
                    placeholder="City"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">State</label>
                  <input
                    type="text"
                    value={formData.storeState}
                    onChange={(e) => updateField('storeState', e.target.value)}
                    placeholder="State"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Pincode</label>
                  <input
                    type="text"
                    value={formData.storePincode}
                    onChange={(e) => updateField('storePincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Pincode"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Store Phone</label>
                  <input
                    type="tel"
                    value={formData.storePhone}
                    onChange={(e) => updateField('storePhone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Phone"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Subscription Choice - shown on store step */}
          {currentStep === 'store' && (
            <div className="mt-6 space-y-4">
              <div className="border-t border-slate-700 pt-6">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Choose Your Plan</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Free Trial Option */}
                  <button
                    type="button"
                    onClick={() => updateField('subscriptionChoice', 'free_trial')}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      formData.subscriptionChoice === 'free_trial'
                        ? 'border-green-500 bg-green-500/10'
                        : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        formData.subscriptionChoice === 'free_trial'
                          ? 'border-green-500 bg-green-500'
                          : 'border-slate-500'
                      }`}>
                        {formData.subscriptionChoice === 'free_trial' && (
                          <CheckCircle className="w-3 h-3 text-white" />
                        )}
                      </div>
                      <span className="font-bold text-white">Free Trial</span>
                      <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs font-bold rounded-full">
                        14 Days
                      </span>
                    </div>
                    <p className="text-slate-400 text-sm pl-8">
                      Try all features free for 14 days. No credit card required.
                    </p>
                  </button>

                  {/* Paid Subscription Option */}
                  <button
                    type="button"
                    onClick={() => updateField('subscriptionChoice', 'paid_subscription')}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      formData.subscriptionChoice === 'paid_subscription'
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        formData.subscriptionChoice === 'paid_subscription'
                          ? 'border-indigo-500 bg-indigo-500'
                          : 'border-slate-500'
                      }`}>
                        {formData.subscriptionChoice === 'paid_subscription' && (
                          <CheckCircle className="w-3 h-3 text-white" />
                        )}
                      </div>
                      <span className="font-bold text-white">Paid Subscription</span>
                    </div>
                    <p className="text-slate-400 text-sm pl-8">
                      Start with full access. {selectedPlanId && plans.find(p => p.id === selectedPlanId) ? `${formatCurrency(plans.find(p => p.id === selectedPlanId)!.monthlyPrice)}/month` : 'Select a plan in Setup step.'}
                    </p>
                  </button>
                </div>

                {formData.subscriptionChoice === 'paid_subscription' && (
                  <div className="mt-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4">
                    <p className="text-indigo-300 text-sm">
                      Our team will contact you for payment setup after your registration is approved.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mt-4">
              <p className="text-red-400 text-sm text-center">{error}</p>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={handleBack}
              className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {currentStep === 'setup' ? 'Cancel' : 'Back'}
            </button>

            {currentStep === 'store' ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isLoading}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    Complete Setup
                    <CheckCircle className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Already have an account */}
        <p className="text-center text-slate-500 text-sm mt-6">
          Already have an account?{' '}
          <button onClick={onBack} className="text-indigo-400 font-bold hover:underline">
            Sign In
          </button>
        </p>
      </div>
    </div>
  );
};
