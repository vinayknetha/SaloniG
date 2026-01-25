import React, { useState, useRef, useEffect } from 'react';
import { Scissors, Lock, KeyRound, Loader2, AlertCircle } from 'lucide-react';
import { getDeviceFingerprint } from '../../src/utils/deviceFingerprint';
import { clearRecognizedUser } from '../../src/utils/passcodePersistence';
import { Employee } from '../../types';

interface PasscodeLoginProps {
  userId: string;
  displayName: string;
  onLogin: (employee: Employee) => void;
  onUsePassword: () => void;
}

export const PasscodeLogin: React.FC<PasscodeLoginProps> = ({
  userId,
  displayName,
  onLogin,
  onUsePassword
}) => {
  const [passcode, setPasscode] = useState(['', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [shake, setShake] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleDigitInput = async (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const digit = value.slice(-1);
    const newCode = [...passcode];
    newCode[index] = digit;
    setPasscode(newCode);
    setError('');

    // Auto-advance to next input
    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Check if complete and verify
    if (digit && index === 3) {
      const fullCode = newCode.join('');
      await verifyPasscode(fullCode);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace') {
      if (!passcode[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        const newCode = [...passcode];
        newCode[index - 1] = '';
        setPasscode(newCode);
      } else {
        const newCode = [...passcode];
        newCode[index] = '';
        setPasscode(newCode);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const verifyPasscode = async (code: string) => {
    setIsLoading(true);
    setError('');

    try {
      const deviceFingerprint = await getDeviceFingerprint();

      const response = await fetch('/api/auth/passcode/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          passcode: code,
          deviceFingerprint
        })
      });

      if (response.ok) {
        const result = await response.json();
        const user = result.data;

        onLogin({
          id: user.staffId || user.id,
          staffId: user.staffId || user.id,
          userId: user.userId,  // Add userId for passcode setup
          name: user.displayName || user.name,
          email: user.email,
          role: user.role || user.designation || 'Staff',
          roles: user.roles || [user.role || 'Staff'],
          storeId: user.storeId,
          storeName: user.storeName,
          businessId: user.businessId,
          canOpenStore: user.canOpenStore || false,
          canCloseStore: user.canCloseStore || false
        });
      } else {
        const data = await response.json();

        // Trigger shake animation
        setShake(true);
        setTimeout(() => setShake(false), 500);

        if (data.locked) {
          setIsLocked(true);
          setError('Too many failed attempts. Please use your password.');
        } else {
          setError(data.error || 'Invalid passcode');
          if (typeof data.remainingAttempts === 'number') {
            setRemainingAttempts(data.remainingAttempts);
          }
        }

        // Clear passcode
        setPasscode(['', '', '', '']);
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      }
    } catch (err) {
      setError('Unable to connect to server');
      setPasscode(['', '', '', '']);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwitchUser = () => {
    clearRecognizedUser();
    onUsePassword();
  };

  // Get initials for avatar
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-950">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />

      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-indigo-600 rounded-2xl shadow-2xl shadow-indigo-600/20 mb-4 transform -rotate-6">
            <Scissors className="text-white w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tighter text-white mb-1">
            SalonMate
          </h1>
          <p className="text-slate-400 text-sm">Quick Login</p>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl">
          {/* User Avatar */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-20 h-20 bg-indigo-500/20 rounded-full flex items-center justify-center mb-3">
              <span className="text-2xl font-bold text-indigo-400">{initials}</span>
            </div>
            <h2 className="text-xl font-bold text-white">Welcome back,</h2>
            <p className="text-indigo-400 font-medium">{displayName}</p>
          </div>

          {/* Locked state */}
          {isLocked ? (
            <div className="text-center">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-8 h-8 text-red-400" />
              </div>
              <p className="text-red-400 mb-6">{error}</p>
              <button
                onClick={onUsePassword}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 sm:py-4 rounded-2xl transition-all"
              >
                Use Password
              </button>
            </div>
          ) : (
            <>
              {/* Passcode label */}
              <div className="flex items-center justify-center gap-2 mb-4">
                <KeyRound className="w-4 h-4 text-slate-500" />
                <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Enter Passcode
                </span>
              </div>

              {/* Passcode inputs */}
              <div className={`flex justify-center gap-3 sm:gap-4 mb-4 ${shake ? 'animate-shake' : ''}`}>
                {[0, 1, 2, 3].map((index) => (
                  <input
                    key={index}
                    ref={(el) => { inputRefs.current[index] = el; }}
                    type="password"
                    inputMode="numeric"
                    maxLength={1}
                    value={passcode[index]}
                    onChange={(e) => handleDigitInput(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    disabled={isLoading}
                    className={`w-14 h-16 sm:w-16 sm:h-20 text-center text-2xl sm:text-3xl font-bold
                      bg-slate-800/50 border-2 rounded-2xl outline-none transition-all
                      ${passcode[index] ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-400'}
                      focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20
                      disabled:opacity-50 disabled:cursor-not-allowed`}
                  />
                ))}
              </div>

              {/* Error message */}
              {error && !isLocked && (
                <div className="text-red-400 text-sm text-center mb-2">
                  {error}
                </div>
              )}

              {/* Remaining attempts */}
              {remainingAttempts !== null && remainingAttempts > 0 && (
                <div className="text-amber-400 text-xs text-center mb-4">
                  {remainingAttempts} attempt{remainingAttempts !== 1 ? 's' : ''} remaining
                </div>
              )}

              {/* Loading indicator */}
              {isLoading && (
                <div className="flex justify-center mb-4">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                </div>
              )}
            </>
          )}

          {/* Use password instead */}
          {!isLocked && (
            <div className="mt-6 pt-4 border-t border-slate-800">
              <button
                onClick={onUsePassword}
                disabled={isLoading}
                className="w-full text-slate-400 hover:text-slate-300 text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                Use password instead
              </button>
            </div>
          )}

          {/* Not you link */}
          <div className="mt-4 text-center">
            <button
              onClick={handleSwitchUser}
              disabled={isLoading}
              className="text-slate-500 hover:text-slate-400 text-xs transition-colors disabled:opacity-50"
            >
              Not {displayName}? Switch user
            </button>
          </div>
        </div>
      </div>

      {/* CSS for shake animation */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
          20%, 40%, 60%, 80% { transform: translateX(4px); }
        }
        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
};
