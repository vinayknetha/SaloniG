
import React, { useState } from 'react';
import { Scissors, Lock, User, Sparkles, ArrowRight, UserPlus, ArrowLeft, BadgeCheck, Briefcase, Check, Crown, Globe } from 'lucide-react';
import { Employee } from '../types';

interface LoginPageProps {
  onLogin: (employee: Employee) => void;
  onEnterClientPortal: () => void;
}

const DEMO_EMPLOYEE: Employee = {
  id: 'EMP-001',
  name: 'Vijayan Nambiar',
  role: 'Manager',
  roles: ['Owner', 'Manager', 'Barber'],
  storeId: 'dbf75943-4457-4e8d-b211-d4143b1b4893'
};

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onEnterClientPortal }) => {
  const [employeeId, setEmployeeId] = useState('');
  const [pin, setPin] = useState('');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoRoleLoading, setDemoRoleLoading] = useState<string | null>(null);

  // Sign Up State
  const [isSignUp, setIsSignUp] = useState(false);
  const [signUpData, setSignUpData] = useState<{
    name: string;
    id: string;
    roles: string[];
    pin: string;
    confirmPin: string;
  }>({
    name: '',
    id: '',
    roles: [],
    pin: '',
    confirmPin: ''
  });

  const availableRoles = ['Owner', 'Manager', 'Barber'];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (employeeId && pin) {
      // For standard login, we assign a default role based on ID for simulation
      const roles = employeeId === 'EMP-001' ? ['Owner', 'Manager', 'Barber'] : ['Barber'];
      onLogin({
        id: employeeId,
        name: employeeId === 'EMP-001' ? 'Vijayan Nambiar' : 'Staff Member',
        role: roles[0], // Default to first role
        roles: roles
      });
    }
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!signUpData.name || !signUpData.id || signUpData.roles.length === 0 || !signUpData.pin) {
        alert("Please fill in all fields and select at least one role");
        return;
    }

    if (signUpData.pin !== signUpData.confirmPin) {
        alert("PINs do not match");
        return;
    }

    // In a real app, this would save to a database. 
    // Here we immediately log the user in with the new profile.
    onLogin({
        id: signUpData.id,
        name: signUpData.name,
        role: signUpData.roles[0], // Default active role is the first selected one
        roles: signUpData.roles
    });
  };

  const toggleRole = (role: string) => {
    setSignUpData(prev => {
      const isSelected = prev.roles.includes(role);
      if (isSelected) {
        return { ...prev, roles: prev.roles.filter(r => r !== role) };
      } else {
        return { ...prev, roles: [...prev.roles, role] };
      }
    });
  };

  const startDemo = (targetRole: string) => {
    setIsDemoMode(true);
    setDemoRoleLoading(targetRole);
    setEmployeeId(DEMO_EMPLOYEE.id);
    setPin('1234');
    
    // Aesthetic delay for demo feel
    setTimeout(() => {
      onLogin({
          ...DEMO_EMPLOYEE,
          name: targetRole === 'Owner' ? 'Vivek Anand' : DEMO_EMPLOYEE.name,
          role: targetRole
      });
    }, 800);
  };

  const toggleView = () => {
      setIsSignUp(!isSignUp);
      // Reset forms
      setEmployeeId('');
      setPin('');
      setSignUpData({ name: '', id: '', roles: [], pin: '', confirmPin: '' });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-950">
      {/* Background Decor */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-6 sm:mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 bg-indigo-600 rounded-3xl shadow-2xl shadow-indigo-600/20 mb-6 transform -rotate-6">
            <Scissors className="text-white w-8 h-8 sm:w-10 sm:h-10" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tighter text-white mb-2">
            {isSignUp ? 'Join SalonMate' : 'SalonMate'}
          </h1>
          <p className="text-slate-400 font-medium text-sm sm:text-base">
            {isSignUp ? 'Create your professional profile' : 'Professional Barber Management'}
          </p>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl transition-all duration-500">
          
          {isSignUp ? (
             <form onSubmit={handleSignUp} className="space-y-4 animate-in fade-in slide-in-from-right-8 duration-500">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={signUpData.name}
                      onChange={(e) => setSignUpData({...signUpData, name: e.target.value})}
                      placeholder="John Doe"
                      className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">ID Code</label>
                    <div className="relative">
                    <BadgeCheck className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                    <input
                        type="text"
                        required
                        value={signUpData.id}
                        onChange={(e) => setSignUpData({...signUpData, id: e.target.value})}
                        placeholder="ID-01"
                        className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all"
                    />
                    </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Select Roles (Multiple)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {availableRoles.map(role => {
                      const isSelected = signUpData.roles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => toggleRole(role)}
                          className={`relative p-3 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${isSelected ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                        >
                          <span className="text-xs font-bold">{role}</span>
                          {isSelected && <div className="absolute top-1 right-1"><Check className="w-3 h-3" /></div>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">PIN</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                        <input
                          type="password"
                          required
                          value={signUpData.pin}
                          onChange={(e) => setSignUpData({...signUpData, pin: e.target.value})}
                          placeholder="****"
                          className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Confirm</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                        <input
                          type="password"
                          required
                          value={signUpData.confirmPin}
                          onChange={(e) => setSignUpData({...signUpData, confirmPin: e.target.value})}
                          placeholder="****"
                          className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all"
                        />
                      </div>
                    </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 sm:py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-2 mt-2"
                >
                  <UserPlus className="w-5 h-5" /> Create Account
                </button>
                
                <button
                  type="button"
                  onClick={toggleView}
                  className="w-full text-slate-500 hover:text-white font-bold py-2 transition-colors flex items-center justify-center gap-2 text-sm"
                >
                   <ArrowLeft className="w-4 h-4" /> Back to Login
                </button>
             </form>
          ) : (
            <>
              <form onSubmit={handleLogin} className="space-y-4 sm:space-y-6 animate-in fade-in slide-in-from-left-8 duration-500">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Employee ID</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-slate-500" />
                    </div>
                    <input
                      type="text"
                      required
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      placeholder="e.g. EMP-001"
                      className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 sm:py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Secure PIN</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-slate-500" />
                    </div>
                    <input
                      type="password"
                      required
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="••••"
                      className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 sm:py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isDemoMode}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black py-3 sm:py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  Sign In <ArrowRight className="w-5 h-5" />
                </button>
              </form>

              <div className="mt-4">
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

              <div className="relative my-6 sm:my-8">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-800"></div></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-transparent px-4 text-slate-600 font-bold tracking-widest">or</span></div>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => startDemo('Barber')}
                  disabled={isDemoMode}
                  className={`w-full group relative overflow-hidden bg-slate-800/50 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold py-3 rounded-2xl transition-all flex items-center justify-center gap-2 text-sm ${isDemoMode ? 'opacity-80' : ''}`}
                >
                   <Scissors className={`w-4 h-4 text-indigo-400 group-hover:scale-125 transition-transform ${isDemoMode && demoRoleLoading === 'Barber' ? 'animate-pulse' : ''}`} />
                   {isDemoMode && demoRoleLoading === 'Barber' ? 'Entering...' : 'Try Demo Mode for Barber'}
                   <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                </button>
                
                <div className="grid grid-cols-2 gap-3">
                    <button
                        onClick={() => startDemo('Manager')}
                        disabled={isDemoMode}
                        className={`w-full group relative overflow-hidden bg-slate-800/50 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold py-3 rounded-2xl transition-all flex items-center justify-center gap-2 text-xs sm:text-sm ${isDemoMode ? 'opacity-80' : ''}`}
                    >
                        <Briefcase className={`w-4 h-4 text-orange-400 group-hover:scale-125 transition-transform ${isDemoMode && demoRoleLoading === 'Manager' ? 'animate-pulse' : ''}`} />
                        {isDemoMode && demoRoleLoading === 'Manager' ? 'Entering...' : 'Demo Manager'}
                    </button>
                    <button
                        onClick={() => startDemo('Owner')}
                        disabled={isDemoMode}
                        className={`w-full group relative overflow-hidden bg-slate-800/50 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold py-3 rounded-2xl transition-all flex items-center justify-center gap-2 text-xs sm:text-sm ${isDemoMode ? 'opacity-80' : ''}`}
                    >
                        <Crown className={`w-4 h-4 text-yellow-400 group-hover:scale-125 transition-transform ${isDemoMode && demoRoleLoading === 'Owner' ? 'animate-pulse' : ''}`} />
                        {isDemoMode && demoRoleLoading === 'Owner' ? 'Entering...' : 'Demo Owner'}
                    </button>
                </div>
              </div>

              <p className="mt-8 text-center text-slate-500 text-xs sm:text-sm">
                Don't have an account? <button onClick={toggleView} className="text-indigo-400 font-bold cursor-pointer hover:underline">Create Profile</button>
              </p>
            </>
          )}

        </div>
      </div>
    </div>
  );
};
