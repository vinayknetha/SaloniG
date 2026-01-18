import React, { useState } from 'react';
import { Scissors, Lock, User, ArrowRight, Globe, Loader2, KeyRound } from 'lucide-react';
import { Employee } from '../types';
import { useToast } from '../src/contexts';

interface RecognizedUser {
  userId: string;
  displayName: string;
  hasPasscode: boolean;
}

interface LoginPageProps {
  onLogin: (employee: Employee) => void;
  onEnterClientPortal: () => void;
  onForgotPassword?: () => void;
  onSignup?: () => void;
  recognizedUser?: RecognizedUser | null;
  onPasscodeLogin?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onEnterClientPortal, onForgotPassword, onSignup, recognizedUser, onPasscodeLogin }) => {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast.warning('Missing Fields', 'Please enter email and password');
      return;
    }

    setIsLoading(true);

    try {
      // Authenticate against the API
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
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
        const error = await response.json();
        toast.error('Login Failed', error.message || 'Invalid credentials');
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Login Failed', 'Unable to connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-950">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-6 sm:mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 bg-indigo-600 rounded-3xl shadow-2xl shadow-indigo-600/20 mb-6 transform -rotate-6">
            <Scissors className="text-white w-8 h-8 sm:w-10 sm:h-10" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tighter text-white mb-2">
            SalonMate
          </h1>
          <p className="text-slate-400 font-medium text-sm sm:text-base">
            Professional Salon Management
          </p>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl">
          {/* Quick Passcode Login Option */}
          {recognizedUser && recognizedUser.hasPasscode && onPasscodeLogin && (
            <div className="mb-6">
              <button
                onClick={onPasscodeLogin}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-3"
              >
                <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                  <span className="text-lg font-bold">
                    {recognizedUser.displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="text-left">
                  <div className="text-sm opacity-80">Welcome back</div>
                  <div className="font-black">{recognizedUser.displayName}</div>
                </div>
                <KeyRound className="w-5 h-5 ml-auto" />
              </button>
              <div className="flex items-center gap-4 my-4">
                <div className="flex-1 h-px bg-slate-700" />
                <span className="text-slate-500 text-xs font-medium">or sign in with email</span>
                <div className="flex-1 h-px bg-slate-700" />
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 sm:space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Email</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 sm:py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 sm:py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>
            </div>

            {onForgotPassword && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={onForgotPassword}
                  className="text-sm text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black py-3 sm:py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Signing In...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {onSignup && (
            <div className="mt-4 pt-4 border-t border-slate-800">
              <p className="text-center text-slate-500 text-sm">
                New business?{' '}
                <button
                  onClick={onSignup}
                  className="text-indigo-400 font-bold hover:text-indigo-300 transition-colors"
                >
                  Create an account
                </button>
              </p>
            </div>
          )}

          <div className="mt-6">
            <button
              onClick={onEnterClientPortal}
              className="w-full py-4 border-2 border-slate-700 hover:border-indigo-500 hover:bg-slate-800/50 rounded-2xl text-slate-300 font-bold flex items-center justify-center gap-3 transition-all group"
            >
              <div className="bg-indigo-500/20 p-2 rounded-full group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                <Globe className="w-4 h-4 text-indigo-400 group-hover:text-white" />
              </div>
              Are you a Customer? Book Online
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
