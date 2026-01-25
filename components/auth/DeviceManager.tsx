import React, { useState, useEffect } from 'react';
import { Smartphone, Laptop, Monitor, Tablet, X, Trash2, Check, Loader2, KeyRound, AlertTriangle, Plus } from 'lucide-react';
import { getDeviceFingerprint } from '../../src/utils/deviceFingerprint';
import { useToast } from '../../src/contexts';

interface TrustedDevice {
  deviceId: string;
  deviceFingerprint: string;
  deviceName: string | null;
  browserFamily: string | null;
  osFamily: string | null;
  lastIpAddress: string | null;
  lastUsedAt: string;
  isActive: boolean;
  createdAt: string;
  isCurrent?: boolean;
}

interface DeviceManagerProps {
  userId: string;
  onClose: () => void;
}

export const DeviceManager: React.FC<DeviceManagerProps> = ({ userId, onClose }) => {
  const toast = useToast();
  const [devices, setDevices] = useState<TrustedDevice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [showChangePasscode, setShowChangePasscode] = useState(false);
  const [showSetupPasscode, setShowSetupPasscode] = useState(false);
  const [passcodeForm, setPasscodeForm] = useState({
    oldPasscode: '',
    newPasscode: '',
    confirmNewPasscode: ''
  });
  const [setupPasscodeForm, setSetupPasscodeForm] = useState({
    newPasscode: '',
    confirmPasscode: ''
  });
  const [passcodeError, setPasscodeError] = useState('');
  const [isChangingPasscode, setIsChangingPasscode] = useState(false);
  const [isSettingUpPasscode, setIsSettingUpPasscode] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // Load devices and passcode status
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const fingerprint = await getDeviceFingerprint();

        const [devicesRes, passcodeRes] = await Promise.all([
          fetch(`/api/auth/devices?userId=${userId}&currentFingerprint=${fingerprint}`),
          fetch(`/api/auth/passcode/status?userId=${userId}`)
        ]);

        if (devicesRes.ok) {
          const devicesData = await devicesRes.json();
          setDevices(devicesData.data || []);
        }

        if (passcodeRes.ok) {
          const passcodeData = await passcodeRes.json();
          setHasPasscode(passcodeData.data?.hasPasscode || false);
        }
      } catch (error) {
        console.error('Failed to load device data:', error);
        toast.error('Error', 'Failed to load devices');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [userId, toast]);

  const handleRevokeDevice = async (deviceId: string) => {
    setRevoking(deviceId);
    try {
      const response = await fetch(`/api/auth/devices/${deviceId}?userId=${userId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setDevices(devices.filter(d => d.deviceId !== deviceId));
        toast.success('Device Revoked', 'The device has been removed from trusted devices');
      } else {
        toast.error('Error', 'Failed to revoke device');
      }
    } catch (error) {
      toast.error('Error', 'Failed to revoke device');
    } finally {
      setRevoking(null);
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError('');

    const { oldPasscode, newPasscode, confirmNewPasscode } = passcodeForm;

    if (!/^\d{4}$/.test(oldPasscode) || !/^\d{4}$/.test(newPasscode)) {
      setPasscodeError('Passcodes must be 4 digits');
      return;
    }

    if (newPasscode !== confirmNewPasscode) {
      setPasscodeError('New passcodes do not match');
      return;
    }

    if (oldPasscode === newPasscode) {
      setPasscodeError('New passcode must be different');
      return;
    }

    setIsChangingPasscode(true);
    try {
      const response = await fetch(`/api/auth/passcode?userId=${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPasscode, newPasscode, confirmNewPasscode })
      });

      if (response.ok) {
        toast.success('Passcode Changed', 'Your passcode has been updated');
        setShowChangePasscode(false);
        setPasscodeForm({ oldPasscode: '', newPasscode: '', confirmNewPasscode: '' });
      } else {
        const data = await response.json();
        setPasscodeError(data.message || 'Failed to change passcode');
      }
    } catch (error) {
      setPasscodeError('Failed to connect to server');
    } finally {
      setIsChangingPasscode(false);
    }
  };

  const handleRemovePasscode = async () => {
    try {
      const response = await fetch(`/api/auth/passcode?userId=${userId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setHasPasscode(false);
        setShowRemoveConfirm(false);
        toast.success('Passcode Removed', 'Quick passcode login has been disabled');
      } else {
        toast.error('Error', 'Failed to remove passcode');
      }
    } catch (error) {
      toast.error('Error', 'Failed to remove passcode');
    }
  };

  const handleSetupPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError('');

    const { newPasscode, confirmPasscode } = setupPasscodeForm;

    if (!/^\d{4}$/.test(newPasscode)) {
      setPasscodeError('Passcode must be 4 digits');
      return;
    }

    if (newPasscode !== confirmPasscode) {
      setPasscodeError('Passcodes do not match');
      return;
    }

    setIsSettingUpPasscode(true);
    try {
      const fingerprint = await getDeviceFingerprint();
      
      const response = await fetch(`/api/auth/passcode?userId=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          passcode: newPasscode, 
          confirmPasscode,
          deviceFingerprint: fingerprint
        })
      });

      if (response.ok) {
        setHasPasscode(true);
        setShowSetupPasscode(false);
        setSetupPasscodeForm({ newPasscode: '', confirmPasscode: '' });
        toast.success('Passcode Set Up', 'You can now use quick passcode login on this device');
        
        // Reload devices to show the newly trusted device
        const devicesRes = await fetch(`/api/auth/devices?userId=${userId}&currentFingerprint=${fingerprint}`);
        if (devicesRes.ok) {
          const devicesData = await devicesRes.json();
          setDevices(devicesData.data || []);
        }
      } else {
        const data = await response.json();
        setPasscodeError(data.message || 'Failed to set up passcode');
      }
    } catch (error) {
      setPasscodeError('Failed to connect to server');
    } finally {
      setIsSettingUpPasscode(false);
    }
  };

  const getDeviceIcon = (device: TrustedDevice) => {
    const os = device.osFamily?.toLowerCase() || '';
    const browser = device.browserFamily?.toLowerCase() || '';

    if (os.includes('android') || os.includes('ios')) {
      if (device.deviceName?.toLowerCase().includes('tablet') || os.includes('ipad')) {
        return <Tablet className="w-5 h-5" />;
      }
      return <Smartphone className="w-5 h-5" />;
    }
    if (browser.includes('edge') || browser.includes('chrome') || browser.includes('firefox')) {
      return <Laptop className="w-5 h-5" />;
    }
    return <Monitor className="w-5 h-5" />;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours === 0) {
        const diffMins = Math.floor(diffMs / (1000 * 60));
        return diffMins <= 1 ? 'Just now' : `${diffMins} minutes ago`;
      }
      return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
    }
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;

    return date.toLocaleDateString();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white">Trusted Devices</h2>
            <p className="text-slate-400 text-sm">Manage devices with quick passcode login</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[60vh] overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
          ) : (
            <>
              {/* Passcode Settings - Has Passcode */}
              {hasPasscode && (
                <div className="mb-6 p-4 bg-slate-800/50 rounded-2xl">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center">
                      <KeyRound className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                      <h3 className="text-white font-semibold">Quick Passcode</h3>
                      <p className="text-slate-400 text-sm">Enabled</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowChangePasscode(true)}
                      className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium py-2 px-4 rounded-xl transition-colors"
                    >
                      Change Passcode
                    </button>
                    <button
                      onClick={() => setShowRemoveConfirm(true)}
                      className="bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm font-medium py-2 px-4 rounded-xl transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {/* Change Passcode Form */}
              {showChangePasscode && (
                <div className="mb-6 p-4 bg-slate-800/50 rounded-2xl">
                  <h4 className="text-white font-semibold mb-4">Change Passcode</h4>
                  <form onSubmit={handleChangePasscode} className="space-y-3">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Current passcode"
                      value={passcodeForm.oldPasscode}
                      onChange={(e) => setPasscodeForm({ ...passcodeForm, oldPasscode: e.target.value.replace(/\D/g, '') })}
                      className="w-full bg-slate-700 border border-slate-600 rounded-xl py-2 px-4 text-white placeholder:text-slate-500"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="New passcode"
                      value={passcodeForm.newPasscode}
                      onChange={(e) => setPasscodeForm({ ...passcodeForm, newPasscode: e.target.value.replace(/\D/g, '') })}
                      className="w-full bg-slate-700 border border-slate-600 rounded-xl py-2 px-4 text-white placeholder:text-slate-500"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Confirm new passcode"
                      value={passcodeForm.confirmNewPasscode}
                      onChange={(e) => setPasscodeForm({ ...passcodeForm, confirmNewPasscode: e.target.value.replace(/\D/g, '') })}
                      className="w-full bg-slate-700 border border-slate-600 rounded-xl py-2 px-4 text-white placeholder:text-slate-500"
                    />
                    {passcodeError && (
                      <p className="text-red-400 text-sm">{passcodeError}</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowChangePasscode(false);
                          setPasscodeForm({ oldPasscode: '', newPasscode: '', confirmNewPasscode: '' });
                          setPasscodeError('');
                        }}
                        className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium py-2 rounded-xl transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isChangingPasscode}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isChangingPasscode ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Remove Passcode Confirmation */}
              {showRemoveConfirm && (
                <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl">
                  <div className="flex items-start gap-3 mb-4">
                    <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-red-400 font-semibold">Remove Passcode?</h4>
                      <p className="text-slate-400 text-sm">
                        You will need to use your password to login on all devices.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowRemoveConfirm(false)}
                      className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium py-2 rounded-xl transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleRemovePasscode}
                      className="flex-1 bg-red-500 hover:bg-red-400 text-white text-sm font-medium py-2 rounded-xl transition-colors"
                    >
                      Remove Passcode
                    </button>
                  </div>
                </div>
              )}

              {/* Passcode Settings - No Passcode Yet */}
              {!hasPasscode && !showSetupPasscode && (
                <div className="mb-6 p-4 bg-slate-800/50 rounded-2xl">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-slate-700 rounded-xl flex items-center justify-center">
                      <KeyRound className="w-5 h-5 text-slate-400" />
                    </div>
                    <div>
                      <h3 className="text-white font-semibold">Quick Passcode</h3>
                      <p className="text-slate-400 text-sm">Not set up</p>
                    </div>
                  </div>
                  <p className="text-slate-400 text-sm mb-4">
                    Set up a 4-digit passcode for quick login on trusted devices.
                  </p>
                  <button
                    onClick={() => setShowSetupPasscode(true)}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Set Up Passcode
                  </button>
                </div>
              )}

              {/* Set Up Passcode Form */}
              {!hasPasscode && showSetupPasscode && (
                <div className="mb-6 p-4 bg-slate-800/50 rounded-2xl">
                  <h4 className="text-white font-semibold mb-4">Set Up Passcode</h4>
                  <p className="text-slate-400 text-sm mb-4">
                    Create a 4-digit passcode for quick login. This device will be added as a trusted device.
                  </p>
                  <form onSubmit={handleSetupPasscode} className="space-y-3">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Enter 4-digit passcode"
                      value={setupPasscodeForm.newPasscode}
                      onChange={(e) => setSetupPasscodeForm({ ...setupPasscodeForm, newPasscode: e.target.value.replace(/\D/g, '') })}
                      className="w-full bg-slate-700 border border-slate-600 rounded-xl py-2 px-4 text-white placeholder:text-slate-500"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Confirm passcode"
                      value={setupPasscodeForm.confirmPasscode}
                      onChange={(e) => setSetupPasscodeForm({ ...setupPasscodeForm, confirmPasscode: e.target.value.replace(/\D/g, '') })}
                      className="w-full bg-slate-700 border border-slate-600 rounded-xl py-2 px-4 text-white placeholder:text-slate-500"
                    />
                    {passcodeError && (
                      <p className="text-red-400 text-sm">{passcodeError}</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSetupPasscode(false);
                          setSetupPasscodeForm({ newPasscode: '', confirmPasscode: '' });
                          setPasscodeError('');
                        }}
                        className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium py-2 rounded-xl transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSettingUpPasscode}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium py-2 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isSettingUpPasscode ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Devices List */}
              <h3 className="text-white font-semibold mb-3">
                {devices.length} Trusted Device{devices.length !== 1 ? 's' : ''}
              </h3>

              {devices.length === 0 ? (
                <p className="text-slate-400 text-center py-8">
                  No trusted devices yet.{!hasPasscode && ' Set up a passcode above to add this device.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {devices.map((device) => (
                    <div
                      key={device.deviceId}
                      className={`p-4 rounded-2xl border ${
                        device.isCurrent
                          ? 'bg-indigo-500/10 border-indigo-500/30'
                          : 'bg-slate-800/50 border-slate-700/50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            device.isCurrent ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700 text-slate-400'
                          }`}>
                            {getDeviceIcon(device)}
                          </div>
                          <div>
                            <p className="text-white font-medium">
                              {device.deviceName || `${device.browserFamily || 'Unknown'} on ${device.osFamily || 'Unknown'}`}
                            </p>
                            <p className="text-slate-400 text-sm">
                              Last used: {formatDate(device.lastUsedAt)}
                              {device.isCurrent && (
                                <span className="ml-2 text-indigo-400 font-medium">
                                  (This device)
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        {!device.isCurrent && (
                          <button
                            onClick={() => handleRevokeDevice(device.deviceId)}
                            disabled={revoking === device.deviceId}
                            className="text-red-400 hover:text-red-300 p-2 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50"
                          >
                            {revoking === device.deviceId ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-800">
          <button
            onClick={onClose}
            className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-2xl transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
