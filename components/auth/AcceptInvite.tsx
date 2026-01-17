import React, { useState, useEffect } from 'react';
import { User, Lock, Eye, EyeOff, Loader2, CheckCircle, AlertCircle, Phone, Building2, MapPin } from 'lucide-react';

interface InvitationDetails {
  invitationId: string;
  email: string;
  businessId: string;
  businessName: string;
  storeId: string | null;
  storeName: string | null;
  designation: string | null;
  department: string;
  employmentType: string;
  invitedByName: string;
  invitationMessage: string | null;
  expiresAt: string;
}

interface AcceptInviteProps {
  token: string;
  onSuccess: () => void;
  onInvalidToken: () => void;
}

export const AcceptInvite: React.FC<AcceptInviteProps> = ({ token, onSuccess, onInvalidToken }) => {
  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    fetchInvitation();
  }, [token]);

  useEffect(() => {
    const errors: string[] = [];
    if (password) {
      if (password.length < 8) errors.push('At least 8 characters');
      if (!/[A-Z]/.test(password)) errors.push('One uppercase letter');
      if (!/[a-z]/.test(password)) errors.push('One lowercase letter');
      if (!/[0-9]/.test(password)) errors.push('One number');
    }
    setValidationErrors(errors);
  }, [password]);

  const fetchInvitation = async () => {
    try {
      const response = await fetch(`/api/staff/invite/${token}`);
      if (response.ok) {
        const result = await response.json();
        setInvitation(result.data);
      } else {
        const data = await response.json();
        setError(data.message || 'Invalid or expired invitation');
        setTimeout(() => onInvalidToken(), 3000);
      }
    } catch (err) {
      setError('Unable to load invitation details');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firstName || !lastName) {
      setError('Please enter your name');
      return;
    }

    if (validationErrors.length > 0) {
      setError('Please fix password requirements');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/staff/accept-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          firstName,
          lastName,
          phone: phone || undefined,
          password,
          confirmPassword
        })
      });

      if (response.ok) {
        setIsSuccess(true);
      } else {
        const data = await response.json();
        setError(data.message || 'Failed to create account');
      }
    } catch (err) {
      setError('Unable to connect to server');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Loading invitation...</p>
        </div>
      </div>
    );
  }

  if (!invitation && error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="w-full max-w-md">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-red-500/20 p-8 rounded-3xl text-center">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="w-8 h-8 text-red-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-4">Invalid Invitation</h2>
            <p className="text-slate-400">{error}</p>
            <p className="text-slate-500 text-sm mt-4">Redirecting to login...</p>
          </div>
        </div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
        <div className="w-full max-w-md">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl text-center">
            <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-4">Welcome to {invitation?.businessName}!</h2>
            <p className="text-slate-400 mb-6">
              Your account has been created successfully. You can now login with your email and password.
            </p>
            <button
              onClick={onSuccess}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-2xl transition-colors"
            >
              Go to Login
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
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-white mb-2">You're Invited!</h1>
          <p className="text-slate-400">
            {invitation?.invitedByName} has invited you to join <span className="text-white font-medium">{invitation?.businessName}</span>
          </p>
        </div>

        {/* Invitation Details Card */}
        <div className="bg-indigo-900/20 border border-indigo-500/30 rounded-2xl p-4 mb-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="bg-indigo-500/20 p-2 rounded-xl">
              <Building2 className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <p className="text-white font-bold">{invitation?.businessName}</p>
              <p className="text-slate-400 text-sm">{invitation?.designation || 'Staff Member'}</p>
            </div>
          </div>
          {invitation?.storeName && (
            <div className="flex items-center gap-2 text-slate-400 text-sm mt-2">
              <MapPin className="w-4 h-4" />
              {invitation.storeName}
            </div>
          )}
          {invitation?.invitationMessage && (
            <p className="text-slate-300 text-sm mt-3 italic">"{invitation.invitationMessage}"</p>
          )}
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl">
          <p className="text-slate-400 text-sm mb-6">Complete your account setup for <span className="text-white">{invitation?.email}</span></p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">First Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 px-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Phone (Optional)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Phone className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit phone number"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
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
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-12 outline-none text-white transition-all placeholder:text-slate-600"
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
              {password && validationErrors.length > 0 && (
                <div className="mt-2 space-y-1">
                  {validationErrors.map((err, i) => (
                    <p key={i} className="text-xs text-amber-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {err}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Confirm Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>
              {password && confirmPassword && password !== confirmPassword && (
                <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3" /> Passwords do not match
                </p>
              )}
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                <p className="text-red-400 text-sm text-center">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || validationErrors.length > 0 || !firstName || !lastName || !password || !confirmPassword}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating Account...
                </>
              ) : (
                'Accept Invitation & Create Account'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
