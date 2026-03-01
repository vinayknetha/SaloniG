import React, { useState, useRef, useEffect } from 'react';
import { Employee, Store } from '../types';
import { ArrowLeft, ArrowRight, Check, User, Phone, Mail, Building2, Shield, ShieldCheck, Eye, Copy, CheckCircle2, MapPin, X } from 'lucide-react';

interface StaffQuickRegisterProps {
  stores: Store[];
  onAddStaff: (employee: Employee) => void;
  onClose: () => void;
  currentUser?: { id: string; name: string; businessId?: string };
}

type WizardStep = 'name' | 'contact' | 'store' | 'designation' | 'permissions' | 'review';

const STEPS: WizardStep[] = ['name', 'contact', 'store', 'designation', 'permissions', 'review'];

const STEP_LABELS: Record<WizardStep, string> = {
  name: 'Name',
  contact: 'Contact',
  store: 'Store',
  designation: 'Role',
  permissions: 'Permissions',
  review: 'Review',
};

export default function StaffQuickRegister({ stores, onAddStaff, onClose, currentUser }: StaffQuickRegisterProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>('name');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [skipPhone, setSkipPhone] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [designation, setDesignation] = useState<'Manager' | 'Staff' | ''>('');
  const [canOpenStore, setCanOpenStore] = useState(true);
  const [canCloseStore, setCanCloseStore] = useState(true);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isValidatingPhone, setIsValidatingPhone] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [createdName, setCreatedName] = useState('');
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [copiedPassword, setCopiedPassword] = useState(false);

  const firstNameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const phoneValidationTimeout = useRef<NodeJS.Timeout | null>(null);

  // Focus first input when step changes
  useEffect(() => {
    if (currentStep === 'name') firstNameRef.current?.focus();
    if (currentStep === 'contact') phoneRef.current?.focus();
  }, [currentStep]);

  const activeStores = stores.filter(s => s.isActive);

  // Auto-select if only one store
  useEffect(() => {
    if (activeStores.length === 1 && !selectedStoreId) {
      setSelectedStoreId(activeStores[0].id);
    }
  }, [activeStores, selectedStoreId]);

  const currentStepIndex = STEPS.indexOf(currentStep);

  // Visible steps (skip permissions if Manager)
  const visibleSteps = designation === 'Manager'
    ? STEPS.filter(s => s !== 'permissions')
    : STEPS;

  const visibleIndex = visibleSteps.indexOf(currentStep);
  const progress = ((visibleIndex + 1) / visibleSteps.length) * 100;

  const validatePhone = async (value: string) => {
    if (!value || value.length !== 10) return;
    setIsValidatingPhone(true);
    setPhoneError(null);
    try {
      const response = await fetch(`/api/staff/check-phone?phone=${encodeURIComponent(value)}&businessId=${currentUser?.businessId || ''}`);
      const data = await response.json();
      if (data.exists) {
        setPhoneError('This phone number is already registered');
      }
    } catch {
      // Ignore validation errors
    } finally {
      setIsValidatingPhone(false);
    }
  };

  const handlePhoneChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
    setPhoneError(null);
    setSkipPhone(false);

    if (phoneValidationTimeout.current) clearTimeout(phoneValidationTimeout.current);
    if (digits.length === 10) {
      phoneValidationTimeout.current = setTimeout(() => validatePhone(digits), 500);
    }
  };

  const validateEmail = (value: string): boolean => {
    if (!value) return true; // empty is ok (optional)
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (value && !validateEmail(value)) {
      setEmailError('Enter a valid email address');
    } else {
      setEmailError(null);
    }
  };

  const canGoNext = (): boolean => {
    switch (currentStep) {
      case 'name':
        return firstName.trim().length >= 2 && lastName.trim().length >= 2;
      case 'contact':
        const phoneOk = skipPhone || (phone.length === 10 && !phoneError && !isValidatingPhone);
        const emailOk = !email || (validateEmail(email) && !emailError);
        return phoneOk && emailOk;
      case 'store':
        return !!selectedStoreId;
      case 'designation':
        return !!designation;
      case 'permissions':
        return true;
      case 'review':
        return true;
      default:
        return false;
    }
  };

  const goNext = () => {
    if (!canGoNext()) return;

    const idx = visibleSteps.indexOf(currentStep);
    if (idx < visibleSteps.length - 1) {
      setCurrentStep(visibleSteps[idx + 1]);
    }
  };

  const goBack = () => {
    const idx = visibleSteps.indexOf(currentStep);
    if (idx > 0) {
      setCurrentStep(visibleSteps[idx - 1]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && currentStep !== 'review') {
      e.preventDefault();
      goNext();
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const password = `${firstName.charAt(0).toUpperCase()}${firstName.slice(1).toLowerCase()}@123`;
    const selectedStore = stores.find(s => s.id === selectedStoreId);

    const employeeData: Employee & { password?: string } = {
      id: `staff-${Date.now()}`,
      name: `${firstName.trim()} ${lastName.trim()}`,
      role: designation || 'Staff',
      roles: [designation || 'Staff'],
      storeId: selectedStoreId || undefined,
      storeName: selectedStore?.name,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      displayName: `${firstName.trim()} ${lastName.trim()}`,
      phone: skipPhone ? undefined : (phone || undefined),
      email: email.trim() || undefined,
      designation: designation || 'Staff',
      department: 'hair',
      employmentType: 'full_time',
      hireDate: new Date().toISOString().split('T')[0],
      status: 'active',
      canOpenStore: designation === 'Manager' ? true : canOpenStore,
      canCloseStore: designation === 'Manager' ? true : canCloseStore,
      password,
    };

    setCreatedName(`${firstName.trim()} ${lastName.trim()}`);
    setGeneratedPassword(password);

    onAddStaff(employeeData as Employee);
    setShowSuccess(true);
    setIsSubmitting(false);
  };

  const handleCopyPassword = () => {
    navigator.clipboard.writeText(generatedPassword);
    setCopiedPassword(true);
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  // Success Screen
  if (showSuccess) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 p-8 text-center">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-10 h-10 text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Staff Added!</h2>
          <p className="text-slate-400 mb-6">
            <span className="text-white font-semibold">{createdName}</span> has been registered successfully.
          </p>

          <div className="bg-slate-800/50 rounded-2xl p-5 mb-6 text-left space-y-3">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-bold mb-1">Name</p>
              <p className="text-white font-medium">{createdName}</p>
            </div>
            {(phone || email) && (
              <div className="border-t border-slate-700 pt-3">
                <p className="text-xs text-slate-500 uppercase tracking-wider font-bold mb-1">Login With</p>
                <p className="text-white font-medium">{phone ? `+91 ${phone}` : email}</p>
              </div>
            )}
            <div className="border-t border-slate-700 pt-3">
              <p className="text-xs text-slate-500 uppercase tracking-wider font-bold mb-1">Auto-Generated Password</p>
              <div className="flex items-center gap-2">
                <code className="text-lg font-mono text-amber-400 bg-slate-900 px-3 py-1.5 rounded-lg flex-1">{generatedPassword}</code>
                <button
                  onClick={handleCopyPassword}
                  className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 transition-all"
                  title="Copy password"
                >
                  {copiedPassword ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 italic">Share this password with the employee. They can change it after first login.</p>
          </div>

          <button
            onClick={onClose}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl font-bold transition-all active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  const selectedStore = stores.find(s => s.id === selectedStoreId);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200" onKeyDown={handleKeyDown}>
      <div className="bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-5 border-b border-slate-800">
          <h3 className="text-lg font-bold text-white">Easy Staff Setup</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="px-5 pt-4">
          <div className="flex items-center justify-between mb-2">
            {visibleSteps.map((step, i) => (
              <div key={step} className="flex items-center">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  visibleSteps.indexOf(currentStep) > i
                    ? 'bg-green-500 text-white'
                    : visibleSteps.indexOf(currentStep) === i
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-400/50'
                    : 'bg-slate-800 text-slate-500'
                }`}>
                  {visibleSteps.indexOf(currentStep) > i ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </div>
                {i < visibleSteps.length - 1 && (
                  <div className={`w-6 sm:w-10 h-0.5 mx-1 transition-all ${
                    visibleSteps.indexOf(currentStep) > i ? 'bg-green-500' : 'bg-slate-800'
                  }`} />
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 text-center">Step {visibleIndex + 1} of {visibleSteps.length}: {STEP_LABELS[currentStep]}</p>
        </div>

        {/* Step Content */}
        <div className="p-6 min-h-[280px] flex flex-col">
          {/* Step 1: Name */}
          {currentStep === 'name' && (
            <div className="flex-1 flex flex-col justify-center space-y-5">
              <div className="text-center mb-2">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <User className="w-6 h-6 text-indigo-400" />
                </div>
                <h4 className="text-xl font-bold text-white">What is the employee's name?</h4>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-slate-400 mb-1 block">First Name</label>
                  <input
                    ref={firstNameRef}
                    type="text"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    placeholder="e.g. Rahul"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white text-lg placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    autoFocus
                  />
                  {firstName.length > 0 && firstName.trim().length < 2 && (
                    <p className="text-red-400 text-xs mt-1">At least 2 characters required</p>
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-400 mb-1 block">Last Name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    placeholder="e.g. Sharma"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white text-lg placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  />
                  {lastName.length > 0 && lastName.trim().length < 2 && (
                    <p className="text-red-400 text-xs mt-1">At least 2 characters required</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Contact (Phone + Email) */}
          {currentStep === 'contact' && (
            <div className="flex-1 flex flex-col justify-center space-y-5">
              <div className="text-center mb-2">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Phone className="w-6 h-6 text-indigo-400" />
                </div>
                <h4 className="text-xl font-bold text-white">Contact details</h4>
                <p className="text-sm text-slate-500 mt-1">Phone and email are optional — can be added later</p>
              </div>

              {/* Phone */}
              <div>
                <label className="text-sm font-medium text-slate-400 mb-1 block">Phone Number</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-lg">+91</span>
                  <input
                    ref={phoneRef}
                    type="tel"
                    value={phone}
                    onChange={e => handlePhoneChange(e.target.value)}
                    placeholder="9876543210"
                    disabled={skipPhone}
                    className={`w-full bg-slate-800 border rounded-xl pl-14 pr-4 py-3 text-white text-lg font-mono placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all ${
                      phoneError ? 'border-red-500' : 'border-slate-700'
                    } ${skipPhone ? 'opacity-50' : ''}`}
                    maxLength={10}
                    autoFocus
                  />
                  {isValidatingPhone && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                {phoneError && <p className="text-red-400 text-xs mt-1">{phoneError}</p>}
                {phone.length > 0 && phone.length < 10 && !skipPhone && (
                  <p className="text-slate-500 text-xs mt-1">{10 - phone.length} digits remaining</p>
                )}
                <button
                  type="button"
                  onClick={() => { setSkipPhone(!skipPhone); setPhone(''); setPhoneError(null); }}
                  className={`text-sm font-medium transition-all mt-1 ${
                    skipPhone
                      ? 'text-indigo-400 hover:text-indigo-300'
                      : 'text-slate-500 hover:text-slate-400'
                  }`}
                >
                  {skipPhone ? '+ Add phone number' : 'Skip phone'}
                </button>
              </div>

              {/* Email */}
              <div>
                <label className="text-sm font-medium text-slate-400 mb-1 block">Email Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={e => handleEmailChange(e.target.value)}
                    placeholder="staff@example.com"
                    className={`w-full bg-slate-800 border rounded-xl pl-12 pr-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all ${
                      emailError ? 'border-red-500' : 'border-slate-700'
                    }`}
                  />
                </div>
                {emailError && <p className="text-red-400 text-xs mt-1">{emailError}</p>}
              </div>
            </div>
          )}

          {/* Step 3: Store */}
          {currentStep === 'store' && (
            <div className="flex-1 flex flex-col space-y-4">
              <div className="text-center mb-1">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Building2 className="w-6 h-6 text-indigo-400" />
                </div>
                <h4 className="text-xl font-bold text-white">Which store will they work at?</h4>
              </div>
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {activeStores.map(store => (
                  <button
                    key={store.id}
                    type="button"
                    onClick={() => setSelectedStoreId(store.id)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                      selectedStoreId === store.id
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        selectedStoreId === store.id ? 'bg-indigo-500/30' : 'bg-slate-700/50'
                      }`}>
                        <MapPin className={`w-5 h-5 ${selectedStoreId === store.id ? 'text-indigo-400' : 'text-slate-500'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-bold truncate ${selectedStoreId === store.id ? 'text-white' : 'text-slate-300'}`}>{store.name}</p>
                        {store.address && <p className="text-xs text-slate-500 truncate">{store.address}</p>}
                      </div>
                      {selectedStoreId === store.id && (
                        <Check className="w-5 h-5 text-indigo-400 flex-shrink-0" />
                      )}
                    </div>
                  </button>
                ))}
                {activeStores.length === 0 && (
                  <p className="text-slate-500 text-center py-6">No active stores found. Please create a store first.</p>
                )}
              </div>
            </div>
          )}

          {/* Step 4: Designation */}
          {currentStep === 'designation' && (
            <div className="flex-1 flex flex-col justify-center space-y-5">
              <div className="text-center mb-2">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-6 h-6 text-indigo-400" />
                </div>
                <h4 className="text-xl font-bold text-white">What is their role?</h4>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDesignation('Manager')}
                  className={`p-5 rounded-xl border-2 transition-all text-center ${
                    designation === 'Manager'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                  }`}
                >
                  <ShieldCheck className={`w-8 h-8 mx-auto mb-2 ${designation === 'Manager' ? 'text-amber-400' : 'text-slate-500'}`} />
                  <p className={`font-bold text-lg ${designation === 'Manager' ? 'text-amber-400' : 'text-slate-300'}`}>Manager</p>
                  <p className="text-xs text-slate-500 mt-1">Full store access</p>
                </button>
                <button
                  type="button"
                  onClick={() => setDesignation('Staff')}
                  className={`p-5 rounded-xl border-2 transition-all text-center ${
                    designation === 'Staff'
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                  }`}
                >
                  <User className={`w-8 h-8 mx-auto mb-2 ${designation === 'Staff' ? 'text-indigo-400' : 'text-slate-500'}`} />
                  <p className={`font-bold text-lg ${designation === 'Staff' ? 'text-indigo-400' : 'text-slate-300'}`}>Staff</p>
                  <p className="text-xs text-slate-500 mt-1">Custom permissions</p>
                </button>
              </div>
            </div>
          )}

          {/* Step 5: Permissions (only for Staff) */}
          {currentStep === 'permissions' && (
            <div className="flex-1 flex flex-col justify-center space-y-5">
              <div className="text-center mb-2">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-6 h-6 text-indigo-400" />
                </div>
                <h4 className="text-xl font-bold text-white">Store access permissions</h4>
                <p className="text-sm text-slate-500 mt-1">Can this employee open or close the store?</p>
              </div>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setCanOpenStore(!canOpenStore)}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${
                    canOpenStore
                      ? 'border-green-500/50 bg-green-500/10'
                      : 'border-slate-700 bg-slate-800/50'
                  }`}
                >
                  <div className={`w-11 h-6 rounded-full flex items-center transition-all ${canOpenStore ? 'bg-green-500 justify-end' : 'bg-slate-700 justify-start'}`}>
                    <div className="w-5 h-5 bg-white rounded-full mx-0.5 shadow" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-white">Can Open Store</p>
                    <p className="text-xs text-slate-500">Allow this employee to open the store for the day</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setCanCloseStore(!canCloseStore)}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${
                    canCloseStore
                      ? 'border-green-500/50 bg-green-500/10'
                      : 'border-slate-700 bg-slate-800/50'
                  }`}
                >
                  <div className={`w-11 h-6 rounded-full flex items-center transition-all ${canCloseStore ? 'bg-green-500 justify-end' : 'bg-slate-700 justify-start'}`}>
                    <div className="w-5 h-5 bg-white rounded-full mx-0.5 shadow" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-white">Can Close Store</p>
                    <p className="text-xs text-slate-500">Allow this employee to close the store at end of day</p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Step 6: Review */}
          {currentStep === 'review' && (
            <div className="flex-1 flex flex-col space-y-4">
              <div className="text-center mb-1">
                <div className="w-12 h-12 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Eye className="w-6 h-6 text-indigo-400" />
                </div>
                <h4 className="text-xl font-bold text-white">Review & Confirm</h4>
              </div>
              <div className="bg-slate-800/50 rounded-2xl divide-y divide-slate-700/50">
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Name</p>
                    <p className="text-white font-medium">{firstName} {lastName}</p>
                  </div>
                  <button type="button" onClick={() => setCurrentStep('name')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">Edit</button>
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Phone</p>
                    <p className="text-white font-medium">{skipPhone ? 'Not provided' : (phone ? `+91 ${phone}` : 'Not provided')}</p>
                  </div>
                  <button type="button" onClick={() => setCurrentStep('contact')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">Edit</button>
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Email</p>
                    <p className="text-white font-medium">{email || 'Not provided'}</p>
                  </div>
                  <button type="button" onClick={() => setCurrentStep('contact')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">Edit</button>
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Store</p>
                    <p className="text-white font-medium">{selectedStore?.name || 'Not selected'}</p>
                  </div>
                  <button type="button" onClick={() => setCurrentStep('store')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">Edit</button>
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Role</p>
                    <p className="text-white font-medium">{designation}</p>
                  </div>
                  <button type="button" onClick={() => setCurrentStep('designation')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">Edit</button>
                </div>
                {designation === 'Staff' && (
                  <div className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Permissions</p>
                      <p className="text-white font-medium text-sm">
                        {canOpenStore && canCloseStore ? 'Can open & close store' :
                         canOpenStore ? 'Can open store only' :
                         canCloseStore ? 'Can close store only' :
                         'No store access'}
                      </p>
                    </div>
                    <button type="button" onClick={() => setCurrentStep('permissions')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">Edit</button>
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500 text-center">Password will be auto-generated as <span className="font-mono text-slate-400">{firstName.charAt(0).toUpperCase()}{firstName.slice(1).toLowerCase()}@123</span></p>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="flex justify-between items-center p-5 border-t border-slate-800">
          <button
            type="button"
            onClick={visibleIndex === 0 ? onClose : goBack}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            {visibleIndex === 0 ? 'Cancel' : 'Back'}
          </button>

          {currentStep === 'review' ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-green-600 hover:bg-green-500 disabled:bg-green-800 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Confirm & Add Staff
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              disabled={!canGoNext()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
