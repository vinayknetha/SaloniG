import React, { useState, useRef, useEffect } from 'react';
import { Lock, X, CheckCircle, Loader2 } from 'lucide-react';
import { getDeviceFingerprint, getDeviceInfo } from '../../src/utils/deviceFingerprint';
import { markPasscodeSetupSkipped, clearPasscodeSkipStatus, saveRecognizedUser } from '../../src/utils/passcodePersistence';

interface PasscodeSetupProps {
  userId: string;
  displayName: string;
  onComplete: () => void;
  onSkip: () => void;
}

type SetupStep = 'enter' | 'confirm' | 'success';

export const PasscodeSetup: React.FC<PasscodeSetupProps> = ({
  userId,
  displayName,
  onComplete,
  onSkip
}) => {
  const [step, setStep] = useState<SetupStep>('enter');
  const [passcode, setPasscode] = useState(['', '', '', '']);
  const [confirmPasscode, setConfirmPasscode] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const confirmInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Focus first input on mount
  useEffect(() => {
    if (step === 'enter') {
      inputRefs.current[0]?.focus();
    } else if (step === 'confirm') {
      confirmInputRefs.current[0]?.focus();
    }
  }, [step]);

  const handleDigitInput = (
    index: number,
    value: string,
    isConfirm: boolean
  ) => {
    if (!/^\d*$/.test(value)) return;

    const digit = value.slice(-1);
    const refs = isConfirm ? confirmInputRefs : inputRefs;
    const setter = isConfirm ? setConfirmPasscode : setPasscode;
    const current = isConfirm ? confirmPasscode : passcode;

    const newCode = [...current];
    newCode[index] = digit;
    setter(newCode);
    setError('');

    // Auto-advance to next input
    if (digit && index < 3) {
      refs.current[index + 1]?.focus();
    }

    // Check if complete
    if (digit && index === 3) {
      const fullCode = newCode.join('');
      if (!isConfirm) {
        // Move to confirm step
        setTimeout(() => setStep('confirm'), 150);
      } else {
        // Verify match
        const originalCode = passcode.join('');
        if (fullCode === originalCode) {
          handleSetupPasscode(fullCode);
        } else {
          setError('Passcodes do not match');
          setConfirmPasscode(['', '', '', '']);
          setTimeout(() => confirmInputRefs.current[0]?.focus(), 100);
        }
      }
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent,
    isConfirm: boolean
  ) => {
    const refs = isConfirm ? confirmInputRefs : inputRefs;
    const setter = isConfirm ? setConfirmPasscode : setPasscode;
    const current = isConfirm ? confirmPasscode : passcode;

    if (e.key === 'Backspace') {
      if (!current[index] && index > 0) {
        refs.current[index - 1]?.focus();
        const newCode = [...current];
        newCode[index - 1] = '';
        setter(newCode);
      } else {
        const newCode = [...current];
        newCode[index] = '';
        setter(newCode);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 3) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleSetupPasscode = async (code: string) => {
    setIsLoading(true);
    setError('');

    try {
      const deviceFingerprint = await getDeviceFingerprint();
      const deviceInfo = getDeviceInfo();

      const response = await fetch(`/api/auth/passcode/setup?userId=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: code,
          confirmPasscode: code,
          deviceFingerprint,
          deviceInfo
        })
      });

      if (response.ok) {
        clearPasscodeSkipStatus(userId);
        saveRecognizedUser({ userId, displayName, hasPasscode: true });
        setStep('success');
        setTimeout(onComplete, 1500);
      } else {
        const data = await response.json();
        setError(data.message || 'Failed to set up passcode');
        setConfirmPasscode(['', '', '', '']);
        confirmInputRefs.current[0]?.focus();
      }
    } catch (err) {
      setError('Unable to connect to server');
      setConfirmPasscode(['', '', '', '']);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = async () => {
    setIsLoading(true);
    try {
      const deviceFingerprint = await getDeviceFingerprint();

      await fetch(`/api/auth/passcode/skip?userId=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceFingerprint })
      });

      markPasscodeSetupSkipped(userId);
      saveRecognizedUser({ userId, displayName, hasPasscode: false });
    } catch {
      // Still mark as skipped locally
      markPasscodeSetupSkipped(userId);
    } finally {
      setIsLoading(false);
      onSkip();
    }
  };

  const handleBack = () => {
    setStep('enter');
    setConfirmPasscode(['', '', '', '']);
    setError('');
    setTimeout(() => inputRefs.current[0]?.focus(), 100);
  };

  const renderDigitInputs = (
    values: string[],
    refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
    isConfirm: boolean
  ) => (
    <div className="flex justify-center gap-3 sm:gap-4">
      {[0, 1, 2, 3].map((index) => (
        <input
          key={index}
          ref={(el) => { refs.current[index] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={values[index]}
          onChange={(e) => handleDigitInput(index, e.target.value, isConfirm)}
          onKeyDown={(e) => handleKeyDown(index, e, isConfirm)}
          disabled={isLoading}
          className={`w-14 h-16 sm:w-16 sm:h-20 text-center text-2xl sm:text-3xl font-bold
            bg-slate-800/50 border-2 rounded-2xl outline-none transition-all
            ${values[index] ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-400'}
            focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20
            disabled:opacity-50 disabled:cursor-not-allowed`}
        />
      ))}
    </div>
  );

  if (step === 'success') {
    return (
      <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <div className="w-full max-w-md">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl text-center">
            <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Passcode Set!</h2>
            <p className="text-slate-400">
              You can now use your 4-digit passcode for quick login on this device.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />

      <div className="w-full max-w-md relative z-10">
        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-3xl">
          {/* Header */}
          <div className="flex justify-between items-start mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-1">
                {step === 'enter' ? 'Set Up Quick Passcode' : 'Confirm Passcode'}
              </h2>
              <p className="text-slate-400 text-sm">
                {step === 'enter'
                  ? 'Create a 4-digit passcode for faster login'
                  : 'Re-enter your passcode to confirm'}
              </p>
            </div>
            <button
              onClick={step === 'confirm' ? handleBack : onSkip}
              className="text-slate-500 hover:text-slate-300 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center">
              <Lock className="w-8 h-8 text-indigo-400" />
            </div>
          </div>

          {/* Welcome message */}
          {step === 'enter' && (
            <p className="text-center text-slate-300 mb-6">
              Welcome, <span className="font-semibold text-white">{displayName}</span>!
            </p>
          )}

          {/* Digit inputs */}
          <div className="mb-6">
            {step === 'enter'
              ? renderDigitInputs(passcode, inputRefs, false)
              : renderDigitInputs(confirmPasscode, confirmInputRefs, true)}
          </div>

          {/* Error message */}
          {error && (
            <div className="text-red-400 text-sm text-center mb-4 animate-shake">
              {error}
            </div>
          )}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex justify-center mb-4">
              <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
            </div>
          )}

          {/* Progress dots */}
          <div className="flex justify-center gap-2 mb-6">
            <div className={`w-2 h-2 rounded-full ${step === 'enter' ? 'bg-indigo-500' : 'bg-slate-600'}`} />
            <div className={`w-2 h-2 rounded-full ${step === 'confirm' ? 'bg-indigo-500' : 'bg-slate-600'}`} />
          </div>

          {/* Skip button */}
          <button
            onClick={handleSkip}
            disabled={isLoading}
            className="w-full text-slate-500 hover:text-slate-300 text-sm font-medium transition-colors disabled:opacity-50"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
};
