import React, { useState } from 'react';
import { Scissors, Lock, User, ArrowRight, UserPlus, ArrowLeft, BadgeCheck, Briefcase, Check, Crown, Globe, ShieldCheck } from 'lucide-react';
import { Employee } from '../types';
import { useToast } from '../src/contexts';

interface LoginPageProps {
  onLogin: (employee: Employee) => void;
  onEnterClientPortal: () => void;
}

const ROLE_CONFIG = {
  SuperAdmin: {
    icon: ShieldCheck,
    color: 'purple',
    bgColor: 'bg-purple-500/20',
    borderColor: 'border-purple-500/50',
    textColor: 'text-purple-400',
    hoverBg: 'hover:bg-purple-500/30',
    name: 'System Admin',
    username: 'admin',
    password: 'admin123'
  },
  Owner: {
    icon: Crown,
    color: 'yellow',
    bgColor: 'bg-yellow-500/20',
    borderColor: 'border-yellow-500/50',
    textColor: 'text-yellow-400',
    hoverBg: 'hover:bg-yellow-500/30',
    name: 'Vivek Anand',
    username: 'vivek',
    password: 'owner123'
  },
  Manager: {
    icon: Briefcase,
    color: 'orange',
    bgColor: 'bg-orange-500/20',
    borderColor: 'border-orange-500/50',
    textColor: 'text-orange-400',
    hoverBg: 'hover:bg-orange-500/30',
    name: 'Vijayan Nambiar',
    username: 'vijayan',
    password: 'manager123',
    roles: ['Manager', 'Barber']
  },
  Barber: {
    icon: Scissors,
    color: 'indigo',
    bgColor: 'bg-indigo-500/20',
    borderColor: 'border-indigo-500/50',
    textColor: 'text-indigo-400',
    hoverBg: 'hover:bg-indigo-500/30',
    name: 'Arjun Kumar',
    username: 'arjun',
    password: 'barber123'
  }
};

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onEnterClientPortal }) => {
  const toast = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [isSignUp, setIsSignUp] = useState(false);
  const [signUpData, setSignUpData] = useState<{
    name: string;
    id: string;
    roles: string[];
    password: string;
    confirmPassword: string;
  }>({
    name: '',
    id: '',
    roles: [],
    password: '',
    confirmPassword: ''
  });

  const availableRoles = ['SuperAdmin', 'Owner', 'Manager', 'Barber'];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username && password && selectedRole) {
      setIsLoading(true);
      const roleConfig = ROLE_CONFIG[selectedRole as keyof typeof ROLE_CONFIG];
      const userRoles = 'roles' in roleConfig ? (roleConfig as any).roles : [selectedRole];
      setTimeout(() => {
        onLogin({
          id: `EMP-${username.toUpperCase()}`,
          name: roleConfig.name,
          role: selectedRole,
          roles: userRoles,
          storeId: 'dbf75943-4457-4e8d-b211-d4143b1b4893'
        });
      }, 500);
    }
  };

  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault();

    if (!signUpData.name || !signUpData.id || signUpData.roles.length === 0 || !signUpData.password) {
      toast.warning('Missing Fields', 'Please fill in all fields and select at least one role');
      return;
    }

    if (signUpData.password !== signUpData.confirmPassword) {
      toast.error('Password Mismatch', 'Passwords do not match');
      return;
    }

    onLogin({
      id: signUpData.id,
      name: signUpData.name,
      role: signUpData.roles[0],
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

  const toggleView = () => {
    setIsSignUp(!isSignUp);
    setUsername('');
    setPassword('');
    setSelectedRole(null);
    setSignUpData({ name: '', id: '', roles: [], password: '', confirmPassword: '' });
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
                    placeholder="Your full name"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Username</label>
                <div className="relative">
                  <BadgeCheck className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={signUpData.id}
                    onChange={(e) => setSignUpData({...signUpData, id: e.target.value})}
                    placeholder="Choose a username"
                    className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-12 pr-4 outline-none text-white transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Select Roles</label>
                <div className="grid grid-cols-3 gap-2">
                  {availableRoles.map(role => {
                    const isSelected = signUpData.roles.includes(role);
                    const config = ROLE_CONFIG[role as keyof typeof ROLE_CONFIG];
                    const IconComponent = config.icon;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleRole(role)}
                        className={`relative p-3 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${isSelected ? `${config.bgColor} ${config.borderColor} text-white` : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                      >
                        <IconComponent className={`w-5 h-5 ${isSelected ? config.textColor : 'text-slate-500'}`} />
                        <span className="text-xs font-bold">{role}</span>
                        {isSelected && <div className="absolute top-1 right-1"><Check className="w-3 h-3" /></div>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                    <input
                      type="password"
                      required
                      value={signUpData.password}
                      onChange={(e) => setSignUpData({...signUpData, password: e.target.value})}
                      placeholder="********"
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
                      value={signUpData.confirmPassword}
                      onChange={(e) => setSignUpData({...signUpData, confirmPassword: e.target.value})}
                      placeholder="********"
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
              <form onSubmit={handleLogin} className="space-y-4 sm:space-y-5 animate-in fade-in slide-in-from-left-8 duration-500">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Select Your Role</label>
                  <div className="grid grid-cols-3 gap-3">
                    {availableRoles.map(role => {
                      const isSelected = selectedRole === role;
                      const config = ROLE_CONFIG[role as keyof typeof ROLE_CONFIG];
                      const IconComponent = config.icon;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            setSelectedRole(role);
                            const config = ROLE_CONFIG[role as keyof typeof ROLE_CONFIG];
                            setUsername(config.username);
                            setPassword(config.password);
                          }}
                          className={`relative p-4 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-2 ${
                            isSelected 
                              ? `${config.bgColor} ${config.borderColor} shadow-lg` 
                              : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                          }`}
                        >
                          <div className={`p-3 rounded-xl ${isSelected ? config.bgColor : 'bg-slate-700/50'} transition-all`}>
                            <IconComponent className={`w-6 h-6 ${isSelected ? config.textColor : 'text-slate-400'} transition-colors`} />
                          </div>
                          <span className={`text-sm font-bold ${isSelected ? 'text-white' : 'text-slate-400'}`}>{role}</span>
                          {isSelected && (
                            <div className={`absolute top-2 right-2 w-5 h-5 rounded-full ${config.bgColor} flex items-center justify-center`}>
                              <Check className={`w-3 h-3 ${config.textColor}`} />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Username</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-slate-500" />
                    </div>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Enter your username"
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

                <button
                  type="submit"
                  disabled={isLoading || !selectedRole}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black py-3 sm:py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  {isLoading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    <>
                      Sign In <ArrowRight className="w-5 h-5" />
                    </>
                  )}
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

              <p className="mt-6 text-center text-slate-500 text-xs sm:text-sm">
                Don't have an account? <button onClick={toggleView} className="text-indigo-400 font-bold cursor-pointer hover:underline">Create Profile</button>
              </p>
            </>
          )}

        </div>
      </div>
    </div>
  );
};
