import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Smartphone,
  User,
  MapPin,
  Calendar,
  Mail,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Delete,
  Loader2,
  RefreshCw,
  UserPlus,
  Star,
  UserCheck,
  Clock,
  Lightbulb,
  LightbulbOff
} from 'lucide-react';

interface CustomerKioskProps {
  businessId: string;
  storeId: string;
  storeName: string;
  onComplete?: (customerCode: string, isNewCustomer: boolean) => void;
  onCheckIn?: (appointmentId: string, customerName: string) => void;
  onExit?: () => void;
}

type KioskStep = 'welcome' | 'phone' | 'name' | 'place' | 'gender' | 'dob' | 'email' | 'confirm' | 'success';

interface CustomerData {
  phone: string;
  name: string;
  place: string;
  gender: string;
  dob: string;
  email: string;
}

// Inactivity timeout in seconds
const INACTIVITY_TIMEOUT = 60;

export const CustomerKiosk: React.FC<CustomerKioskProps> = ({
  businessId,
  storeId,
  storeName,
  onComplete,
  onCheckIn,
  onExit
}) => {
  const { t } = useTranslation(['kiosk', 'common']);
  const [step, setStep] = useState<KioskStep>('welcome');
  const [customerData, setCustomerData] = useState<CustomerData>({
    phone: '',
    name: '',
    place: '',
    gender: '',
    dob: '',
    email: ''
  });
  const [isExistingCustomer, setIsExistingCustomer] = useState(false);
  const [existingCustomerData, setExistingCustomerData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customerCode, setCustomerCode] = useState('');
  const [inactivityTimer, setInactivityTimer] = useState(INACTIVITY_TIMEOUT);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [checkInSuccess, setCheckInSuccess] = useState(false);
  const [appointmentNumber, setAppointmentNumber] = useState('');
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  
  // Theme state
  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    const savedTheme = localStorage.getItem('salonmate-theme');
    return savedTheme !== 'light';
  });

  // Apply theme class
  useEffect(() => {
    if (isDarkTheme) {
      document.documentElement.classList.remove('light-theme');
    } else {
      document.documentElement.classList.add('light-theme');
    }
    localStorage.setItem('salonmate-theme', isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);

  // Reset inactivity timer on any interaction
  const resetInactivityTimer = useCallback(() => {
    setInactivityTimer(INACTIVITY_TIMEOUT);

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
    }

    // Start countdown
    countdownRef.current = setInterval(() => {
      setInactivityTimer(prev => {
        if (prev <= 1) {
          // Auto-reset to welcome screen
          setStep('welcome');
          setCustomerData({ phone: '', name: '', place: '', gender: '', dob: '', email: '' });
          setIsExistingCustomer(false);
          setExistingCustomerData(null);
          setError(null);
          return INACTIVITY_TIMEOUT;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // Setup inactivity timer
  useEffect(() => {
    if (step !== 'welcome' && step !== 'success') {
      resetInactivityTimer();
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [step, resetInactivityTimer]);

  // Handle touch/click to reset timer
  const handleInteraction = () => {
    if (step !== 'welcome' && step !== 'success') {
      resetInactivityTimer();
    }
  };

  // Check if phone exists - returns true if existing customer found
  const checkPhoneExists = async (phone: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/clients/${phone}?businessId=${businessId}`);

      if (response.ok) {
        const result = await response.json();
        const client = result.data;

        if (client && (client.client_phone || client.clientPhone)) {
          // Existing customer found - populate their data (handle both snake_case and camelCase)
          setIsExistingCustomer(true);
          setExistingCustomerData(client);
          const clientName = client.client_name || client.clientName || '';
          const clientPlace = client.place || '';
          const clientEmail = client.client_email || client.clientEmail || '';
          const clientDob = client.date_of_birth || client.dateOfBirth || '';
          const clientGender = client.gender || '';
          setCustomerData(prev => ({
            ...prev,
            name: clientName,
            place: clientPlace,
            gender: clientGender,
            email: clientEmail,
            dob: clientDob
          }));
          // Use existing customer code from database
          let code = client.customer_code || client.customerCode || '';

          // If no customer code exists (e.g. profile from service_history only),
          // call register endpoint to create/upsert profile and generate a code
          if (!code) {
            try {
              const regResponse = await fetch('/api/kiosk/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  businessId,
                  storeId,
                  phone: client.client_phone || client.clientPhone,
                  name: clientName,
                  place: clientPlace || null,
                  email: clientEmail || null,
                  dob: clientDob || null,
                  registrationSource: 'kiosk'
                })
              });
              if (regResponse.ok) {
                const regResult = await regResponse.json();
                code = regResult.customerCode || '';
              }
            } catch (regErr) {
              console.error('Error generating customer code for existing client:', regErr);
            }
          }

          setCustomerCode(code);
          return true;
        }
      }
      return false;
    } catch (err) {
      console.error('Error checking phone:', err);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Submit registration
  const submitRegistration = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/kiosk/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          storeId,
          phone: customerData.phone,
          name: customerData.name,
          place: customerData.place,
          gender: customerData.gender,
          dob: customerData.dob || null,
          email: customerData.email || null,
          registrationSource: 'kiosk'
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Registration failed');
      }

      const result = await response.json();
      const code = result.customerCode;
      setCustomerCode(code);

      setStep('success');
      onComplete?.(code, result.isNewCustomer);

      // Don't auto-reset - let user choose to check-in or exit

    } catch (err: any) {
      console.error('Registration error:', err);
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle check-in to join the queue
  const handleCheckIn = async () => {
    setIsCheckingIn(true);
    setError(null);

    try {
      const response = await fetch('/api/kiosk/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          storeId,
          customerPhone: customerData.phone,
          customerName: customerData.name,
          customerEmail: customerData.email || null
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Check-in failed');
      }

      const data = await response.json();
      setAppointmentNumber(data.appointmentNumber);
      setCheckInSuccess(true);
      onCheckIn?.(data.appointmentId, customerData.name);

    } catch (err: any) {
      console.error('Check-in error:', err);
      setError(err.message || 'Check-in failed. Please try again.');
    } finally {
      setIsCheckingIn(false);
    }
  };

  // Reset everything back to welcome screen
  const resetToWelcome = () => {
    setStep('welcome');
    setCustomerData({ phone: '', name: '', place: '', gender: '', dob: '', email: '' });
    setIsExistingCustomer(false);
    setExistingCustomerData(null);
    setCustomerCode('');
    setCheckInSuccess(false);
    setAppointmentNumber('');
  };

  // Reference for the Continue button's click handler on phone step
  const phoneSubmitRef = useRef<(() => void) | null>(null);

  // Keyboard input handler for all steps
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      handleInteraction();

      if (step === 'welcome') {
        if (e.key === 'Enter') {
          e.preventDefault();
          setStep('phone');
          resetInactivityTimer();
        }
      } else if (step === 'phone') {
        // Digit keys 0-9
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          handleNumpadPress(e.key);
        }
        // Backspace
        else if (e.key === 'Backspace') {
          e.preventDefault();
          handleNumpadPress('backspace');
        }
        // Delete or Escape = clear
        else if (e.key === 'Delete' || e.key === 'Escape') {
          e.preventDefault();
          handleNumpadPress('clear');
        }
        // Enter = submit if phone is 10 digits
        else if (e.key === 'Enter' && customerData.phone.length === 10) {
          e.preventDefault();
          phoneSubmitRef.current?.();
        }
      } else if (step === 'name') {
        if (e.key === 'Enter' && customerData.name.trim()) {
          e.preventDefault();
          goToNextStep();
        }
      } else if (step === 'place') {
        if (e.key === 'Enter' && customerData.place.trim()) {
          e.preventDefault();
          goToNextStep();
        }
      } else if (step === 'gender') {
        if (e.key === 'Enter' && customerData.gender) {
          e.preventDefault();
          goToNextStep();
        }
      } else if (step === 'dob') {
        if (e.key === 'Enter') {
          e.preventDefault();
          goToNextStep();
        }
      } else if (step === 'confirm') {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitRegistration();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, customerData.phone, customerData.name, customerData.place]);

  // Numpad handler
  const handleNumpadPress = (value: string) => {
    handleInteraction();

    if (value === 'backspace') {
      setCustomerData(prev => ({
        ...prev,
        phone: prev.phone.slice(0, -1)
      }));
    } else if (value === 'clear') {
      setCustomerData(prev => ({ ...prev, phone: '' }));
    } else if (customerData.phone.length < 10) {
      setCustomerData(prev => ({
        ...prev,
        phone: prev.phone + value
      }));
    }
  };

  // Navigation
  const goToNextStep = () => {
    handleInteraction();
    const steps: KioskStep[] = ['phone', 'name', 'place', 'gender', 'dob', 'confirm'];

    const currentIndex = steps.indexOf(step);
    if (currentIndex < steps.length - 1) {
      setStep(steps[currentIndex + 1]);
    }
  };

  const goToPrevStep = () => {
    handleInteraction();
    const steps: KioskStep[] = ['phone', 'name', 'place', 'gender', 'dob', 'confirm'];

    const currentIndex = steps.indexOf(step);
    if (currentIndex > 0) {
      setStep(steps[currentIndex - 1]);
    } else {
      setStep('welcome');
    }
  };

  // Render Welcome Screen
  const renderWelcome = () => (
    <div className="flex flex-col items-center justify-center h-full p-8 text-center">
      <div className="mb-8">
        <div className="w-32 h-32 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl">
          <UserPlus className="w-16 h-16 text-white" />
        </div>
        <h1 className="text-5xl font-black text-white mb-4">
          {t('kiosk:welcome.title', `Welcome to ${storeName}`)}
        </h1>
        <p className="text-2xl text-slate-400">
          {t('kiosk:welcome.subtitle', 'Register yourself to get started')}
        </p>
      </div>

      <button
        onClick={() => {
          setStep('phone');
          resetInactivityTimer();
        }}
        className="px-16 py-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-3xl font-bold rounded-2xl shadow-lg transition-all transform hover:scale-105 active:scale-95"
      >
        <div className="flex items-center gap-4">
          <Smartphone className="w-10 h-10" />
          {t('kiosk:welcome.startButton', 'Start Registration')}
        </div>
      </button>

      <div className="mt-8 flex items-center gap-6">
        {onExit && (
          <button
            onClick={onExit}
            className="text-slate-500 hover:text-slate-300 text-sm"
          >
            Exit Kiosk Mode
          </button>
        )}
        
        {/* Theme Toggle */}
        <button
          onClick={() => setIsDarkTheme(!isDarkTheme)}
          className="p-3 rounded-full bg-slate-800 hover:bg-slate-700 transition-colors"
          title={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDarkTheme ? (
            <Lightbulb className="w-5 h-5 text-yellow-400" />
          ) : (
            <LightbulbOff className="w-5 h-5 text-slate-400" />
          )}
        </button>
      </div>
    </div>
  );

  // Render Phone Entry Screen
  const renderPhoneEntry = () => (
    <div className="flex flex-col items-center justify-between h-full p-8">
      <div className="text-center mb-4">
        <Smartphone className="w-16 h-16 text-indigo-400 mx-auto mb-4" />
        <h2 className="text-4xl font-bold text-white mb-2">
          {t('kiosk:phone.title', 'Enter Your Mobile Number')}
        </h2>
        <p className="text-xl text-slate-400">
          {t('kiosk:phone.subtitle', '10-digit mobile number')}
        </p>
      </div>

      {/* Phone Display */}
      <div className="bg-slate-900 rounded-2xl p-6 mb-6 w-full max-w-md">
        <div className="flex items-center gap-3 text-5xl font-mono text-white text-center justify-center">
          <span className="text-slate-500">+91</span>
          <span className={customerData.phone.length === 0 ? 'text-slate-600' : 'text-white'}>
            {customerData.phone || '_ _ _ _ _ _ _ _ _ _'.replace(/ /g, '')}
          </span>
        </div>
        {customerData.phone.length === 10 && (
          <p className="text-center text-green-400 text-lg mt-2">
            <CheckCircle2 className="w-5 h-5 inline mr-2" />
            Valid number
          </p>
        )}
      </div>

      {/* Numpad */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-md mb-6">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
          <button
            key={num}
            onClick={() => handleNumpadPress(num.toString())}
            className="h-20 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-white text-4xl font-bold rounded-xl transition-colors"
          >
            {num}
          </button>
        ))}
        <button
          onClick={() => handleNumpadPress('clear')}
          className="h-20 bg-slate-700 hover:bg-slate-600 text-slate-300 text-lg font-bold rounded-xl transition-colors"
        >
          Clear
        </button>
        <button
          onClick={() => handleNumpadPress('0')}
          className="h-20 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-white text-4xl font-bold rounded-xl transition-colors"
        >
          0
        </button>
        <button
          onClick={() => handleNumpadPress('backspace')}
          className="h-20 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl transition-colors flex items-center justify-center"
        >
          <Delete className="w-8 h-8" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex gap-4 w-full max-w-md">
        <button
          onClick={goToPrevStep}
          className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-6 h-6" />
          Back
        </button>
        <button
          onClick={async () => {
            if (customerData.phone.length === 10) {
              const existingFound = await checkPhoneExists(customerData.phone);
              if (existingFound) {
                setStep('success');
              } else {
                goToNextStep();
              }
            }
          }}
          ref={(el) => {
            // Store the click handler so keyboard Enter can trigger it
            phoneSubmitRef.current = el ? () => el.click() : null;
          }}
          disabled={customerData.phone.length !== 10 || isLoading}
          className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:opacity-50 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <>
              Continue
              <ArrowRight className="w-6 h-6" />
            </>
          )}
        </button>
      </div>

      {/* Inactivity indicator */}
      {inactivityTimer < 30 && (
        <p className="text-amber-400 text-sm mt-4">
          Session resets in {inactivityTimer}s
        </p>
      )}
    </div>
  );

  // Render Name Entry Screen
  const renderNameEntry = () => (
    <div className="flex flex-col items-center justify-between h-full p-8">
      <div className="text-center mb-4">
        <User className="w-16 h-16 text-indigo-400 mx-auto mb-4" />
        <h2 className="text-4xl font-bold text-white mb-2">
          {isExistingCustomer ? 'Welcome Back!' : 'Enter Your Name'}
        </h2>
        {isExistingCustomer && existingCustomerData && (
          <p className="text-xl text-green-400">
            <Star className="w-5 h-5 inline mr-2" />
            We found your profile!
          </p>
        )}
      </div>

      <div className="w-full max-w-lg">
        <input
          type="text"
          value={customerData.name}
          onChange={(e) => {
            handleInteraction();
            setCustomerData(prev => ({
              ...prev,
              name: e.target.value.replace(/[^a-zA-Z\s]/g, '')
            }));
          }}
          placeholder="Your full name"
          autoFocus
          className="w-full text-3xl text-center p-6 bg-slate-900 border-2 border-slate-700 focus:border-indigo-500 rounded-2xl text-white placeholder-slate-500 outline-none"
        />
        <p className="text-center text-slate-500 mt-2">Tap to use keyboard</p>
      </div>

      {/* Navigation */}
      <div className="flex gap-4 w-full max-w-md mt-8">
        <button
          onClick={goToPrevStep}
          className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-6 h-6" />
          Back
        </button>
        <button
          onClick={goToNextStep}
          disabled={!customerData.name.trim()}
          className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:opacity-50 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          Continue
          <ArrowRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );

  // Render Place Entry Screen
  const renderPlaceEntry = () => {
    const commonPlaces = ['Nearby', 'Kochi', 'Thrissur', 'Kozhikode', 'Trivandrum', 'Kollam', 'Other'];

    return (
      <div className="flex flex-col items-center justify-between h-full p-8">
        <div className="text-center mb-4">
          <MapPin className="w-16 h-16 text-indigo-400 mx-auto mb-4" />
          <h2 className="text-4xl font-bold text-white mb-2">
            Where are you from?
          </h2>
          <p className="text-xl text-slate-400">Select or type your location</p>
        </div>

        <div className="w-full max-w-lg">
          <input
            type="text"
            value={customerData.place}
            onChange={(e) => {
              handleInteraction();
              setCustomerData(prev => ({ ...prev, place: e.target.value }));
            }}
            placeholder="Enter your place"
            className="w-full text-2xl text-center p-5 bg-slate-900 border-2 border-slate-700 focus:border-indigo-500 rounded-2xl text-white placeholder-slate-500 outline-none mb-4"
          />

          <div className="flex flex-wrap gap-3 justify-center">
            {commonPlaces.map(place => (
              <button
                key={place}
                onClick={() => {
                  handleInteraction();
                  setCustomerData(prev => ({ ...prev, place }));
                }}
                className={`px-6 py-3 rounded-xl text-lg font-bold transition-colors ${
                  customerData.place === place
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                {place}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation */}
        <div className="flex gap-4 w-full max-w-md mt-8">
          <button
            onClick={goToPrevStep}
            className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-6 h-6" />
            Back
          </button>
          <button
            onClick={goToNextStep}
            disabled={!customerData.place.trim()}
            className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:opacity-50 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            Continue
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  };

  // Render Gender Selection Screen (Mandatory)
  const renderGenderEntry = () => {
    const genderOptions = [
      { value: 'male', label: 'Male', emoji: '👨' },
      { value: 'female', label: 'Female', emoji: '👩' },
    ];

    return (
      <div className="flex flex-col items-center justify-between h-full p-8">
        <div className="text-center mb-4">
          <User className="w-16 h-16 text-indigo-400 mx-auto mb-4" />
          <h2 className="text-4xl font-bold text-white mb-2">
            Select Gender
          </h2>
          <p className="text-xl text-slate-400">This helps us serve you better</p>
        </div>

        <div className="w-full max-w-lg flex gap-4 justify-center">
          {genderOptions.map(option => (
            <button
              key={option.value}
              onClick={() => {
                handleInteraction();
                setCustomerData(prev => ({ ...prev, gender: option.value }));
              }}
              className={`flex-1 max-w-[200px] py-8 rounded-2xl text-center transition-all transform hover:scale-105 active:scale-95 ${
                customerData.gender === option.value
                  ? 'bg-indigo-600 ring-4 ring-indigo-400/50 shadow-lg shadow-indigo-500/30'
                  : 'bg-slate-800 hover:bg-slate-700 border-2 border-slate-700'
              }`}
            >
              <span className="text-5xl block mb-3">{option.emoji}</span>
              <span className={`text-2xl font-bold ${
                customerData.gender === option.value ? 'text-white' : 'text-slate-300'
              }`}>
                {option.label}
              </span>
            </button>
          ))}
        </div>

        {/* Navigation */}
        <div className="flex gap-4 w-full max-w-md mt-8">
          <button
            onClick={goToPrevStep}
            className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-6 h-6" />
            Back
          </button>
          <button
            onClick={goToNextStep}
            disabled={!customerData.gender}
            className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:opacity-50 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            Continue
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  };

  // Render Date of Birth Entry (Optional)
  const renderDobEntry = () => {
    return (
      <div className="flex flex-col items-center justify-between h-full p-8">
        <div className="text-center mb-4">
          <Calendar className="w-16 h-16 text-indigo-400 mx-auto mb-4" />
          <h2 className="text-4xl font-bold text-white mb-2">
            Date of Birth
          </h2>
          <p className="text-xl text-slate-400">Optional - for birthday wishes!</p>
        </div>

        <div className="w-full max-w-lg">
          <input
            type="date"
            value={customerData.dob}
            onChange={(e) => {
              handleInteraction();
              setCustomerData(prev => ({ ...prev, dob: e.target.value }));
            }}
            max={new Date().toISOString().split('T')[0]}
            className="w-full text-2xl text-center p-5 bg-slate-900 border-2 border-slate-700 focus:border-indigo-500 rounded-2xl text-white placeholder-slate-500 outline-none mb-4"
            style={{ colorScheme: 'dark' }}
          />
          <p className="text-center text-slate-500 text-sm">
            We'll send you special offers on your birthday! 🎂
          </p>
        </div>

        {/* Navigation */}
        <div className="flex gap-4 w-full max-w-md mt-8">
          <button
            onClick={goToPrevStep}
            className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-6 h-6" />
            Back
          </button>
          <button
            onClick={goToNextStep}
            className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {customerData.dob ? 'Continue' : 'Skip'}
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    );
  };

  // Render Confirmation Screen
  const renderConfirmation = () => {
    return (
      <div className="flex flex-col items-center justify-between h-full p-8">
        <div className="text-center mb-4">
          <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto mb-4" />
          <h2 className="text-4xl font-bold text-white mb-2">
            Confirm Your Details
          </h2>
        </div>

        <div className="w-full max-w-md bg-slate-900 rounded-2xl p-6 space-y-4">
          <div className="flex justify-between items-center py-3 border-b border-slate-700">
            <span className="text-slate-400">Mobile</span>
            <span className="text-white text-xl font-bold">+91 {customerData.phone}</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b border-slate-700">
            <span className="text-slate-400">Name</span>
            <span className="text-white text-xl font-bold">{customerData.name}</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b border-slate-700">
            <span className="text-slate-400">Place</span>
            <span className="text-white text-xl font-bold">{customerData.place}</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b border-slate-700">
            <span className="text-slate-400">Gender</span>
            <span className="text-white text-xl font-bold capitalize">{customerData.gender}</span>
          </div>
          {customerData.dob && (
            <div className="flex justify-between items-center py-3 border-b border-slate-700">
              <span className="text-slate-400">Birthday</span>
              <span className="text-white text-xl font-bold">
                {new Date(customerData.dob).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
            </div>
          )}
          <div className="flex justify-between items-center py-3">
            <span className="text-slate-400">Your Code</span>
            <span className="text-sm text-slate-500 italic">
              Will be generated after registration
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400">
            {error}
          </div>
        )}

        {/* Navigation */}
        <div className="flex gap-4 w-full max-w-md mt-8">
          <button
            onClick={goToPrevStep}
            className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-6 h-6" />
            Edit
          </button>
          <button
            onClick={submitRegistration}
            disabled={isLoading}
            className="flex-1 py-4 bg-green-600 hover:bg-green-500 text-white text-xl font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="w-6 h-6" />
                Confirm
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  // Auto-reset after check-in success
  useEffect(() => {
    if (checkInSuccess) {
      const timer = setTimeout(() => {
        resetToWelcome();
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [checkInSuccess]);

  // Render Success Screen
  const renderSuccess = () => {
    // Show check-in success state
    if (checkInSuccess) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in zoom-in-95 duration-500">
          <div className="w-32 h-32 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-8">
            <UserCheck className="w-20 h-20 text-green-400" />
          </div>

          <h1 className="text-5xl font-black text-white mb-4">
            You're Checked In!
          </h1>

          <p className="text-2xl text-slate-300 mb-8">
            Please have a seat, {customerData.name}. We'll call you shortly.
          </p>

          <div className="bg-slate-900 rounded-2xl p-8 mb-8">
            <p className="text-slate-400 mb-2">Your Token</p>
            <p className="text-5xl font-mono font-black text-green-400">
              {appointmentNumber}
            </p>
            <div className="flex items-center justify-center gap-2 mt-4 text-slate-400">
              <Clock className="w-5 h-5" />
              <span>Estimated wait: ~15 mins</span>
            </div>
          </div>

          <button
            onClick={resetToWelcome}
            className="mb-4 px-8 py-3 bg-slate-700 hover:bg-slate-600 text-white text-lg font-semibold rounded-xl transition-colors"
          >
            Done
          </button>

          <p className="text-slate-500 text-sm">
            <RefreshCw className="w-4 h-4 inline mr-2 animate-spin" />
            Auto-returning in 8 seconds...
          </p>
        </div>
      );
    }

    // Show registration success with check-in option
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in zoom-in-95 duration-500">
        <div className="w-32 h-32 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-8">
          <CheckCircle2 className="w-20 h-20 text-green-400" />
        </div>

        <h1 className="text-5xl font-black text-white mb-4">
          {isExistingCustomer ? 'Welcome Back!' : 'Registration Complete!'}
        </h1>

        <p className="text-2xl text-slate-300 mb-6">
          {isExistingCustomer
            ? `Good to see you again, ${customerData.name}!`
            : `Thank you for registering, ${customerData.name}!`}
        </p>

        <div className="bg-slate-900 rounded-2xl p-6 mb-6">
          <p className="text-slate-400 mb-2">Your Customer Code</p>
          <p className="text-5xl font-mono font-black text-indigo-400">
            {customerCode}
          </p>
          <p className="text-slate-500 text-sm mt-3">
            Use this code for quick check-in next time
          </p>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 max-w-md">
            {error}
          </div>
        )}

        {/* Check-in Now Button */}
        <button
          onClick={handleCheckIn}
          disabled={isCheckingIn}
          className="w-full max-w-md py-5 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 disabled:from-slate-700 disabled:to-slate-700 text-white text-2xl font-bold rounded-2xl shadow-lg transition-all transform hover:scale-105 active:scale-95 mb-4 flex items-center justify-center gap-3"
        >
          {isCheckingIn ? (
            <>
              <Loader2 className="w-8 h-8 animate-spin" />
              Checking In...
            </>
          ) : (
            <>
              <UserCheck className="w-8 h-8" />
              Check-in Now
            </>
          )}
        </button>

        <p className="text-slate-400 text-sm mb-4">
          Join the queue and we'll call you when it's your turn
        </p>

        {/* Done / Exit Button */}
        <button
          onClick={resetToWelcome}
          className="text-slate-500 hover:text-slate-300 text-lg transition-colors"
        >
          Done - Return to Home
        </button>
      </div>
    );
  };

  // Main render
  return (
    <div
      className="fixed inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col"
      onClick={handleInteraction}
      onTouchStart={handleInteraction}
    >
      {/* Header */}
      {step !== 'welcome' && step !== 'success' && (
        <div className="p-4 flex justify-between items-center border-b border-slate-700">
          <div className="text-white font-bold text-lg">{storeName}</div>
          <div className="flex items-center gap-4">
            {/* Step indicator */}
            <div className="flex gap-2">
              {['phone', 'name', 'place', 'gender', 'dob', 'confirm'].map((s, i) => (
                <div
                  key={s}
                  className={`w-3 h-3 rounded-full ${
                    ['phone', 'name', 'place', 'gender', 'dob', 'confirm'].indexOf(step) >= i
                      ? 'bg-indigo-500'
                      : 'bg-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {step === 'welcome' && renderWelcome()}
        {step === 'phone' && renderPhoneEntry()}
        {step === 'name' && renderNameEntry()}
        {step === 'place' && renderPlaceEntry()}
        {step === 'gender' && renderGenderEntry()}
        {step === 'dob' && renderDobEntry()}
        {step === 'confirm' && renderConfirmation()}
        {step === 'success' && renderSuccess()}
      </div>
    </div>
  );
};

export default CustomerKiosk;
