import React, { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Building, Percent, User, Save, ShieldCheck, Lock } from 'lucide-react';
import { api } from '../api/client';
import { SettingsData } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SkeletonCard } from '../components/common/SkeletonLoader';

export const Settings: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { success, error: toastError } = useToast();

  const [loading, setLoading] = useState(true);
  const [savingNgo, setSavingNgo] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // NGO Settings state
  const [ngoName, setNgoName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [defaultInterestRate, setDefaultInterestRate] = useState('1.0');
  const [maxLoanAmount, setMaxLoanAmount] = useState('50000');

  // Admin profile state
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        const res = await api.get<{ settings: SettingsData }>('/settings');
        const s = res.settings;
        setNgoName(s.ngoName);
        setAddress(s.address);
        setPhone(s.phone);
        setEmail(s.email);
        setDefaultInterestRate(String(s.defaultInterestRate));
        setMaxLoanAmount(String(s.maxLoanAmount));

        if (user) {
          setAdminName(user.name);
          setAdminEmail(user.email);
        }
      } catch (err: any) {
        toastError(err.message || 'Failed to load settings');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [user]);

  const handleSaveNgoSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNgo(true);
    try {
      await api.put('/settings', {
        ngoName: ngoName.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: email.trim(),
        defaultInterestRate: Number(defaultInterestRate),
        maxLoanAmount: Number(maxLoanAmount),
      });
      success('Organization and loan policy settings saved successfully!');
    } catch (err: any) {
      toastError(err.message || 'Failed to update settings');
    } finally {
      setSavingNgo(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put('/settings/profile', {
        name: adminName.trim(),
        email: adminEmail.trim(),
        newPassword: newPassword ? newPassword : undefined,
      });
      success('Admin profile credentials updated successfully!');
      setNewPassword('');
      refreshUser();
    } catch (err: any) {
      toastError(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-20 bg-slate-200 rounded-2xl animate-pulse"></div>
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-['Outfit']">
          System & NGO Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Configure institutional NGO profile, credit policies, interest rates, and admin security credentials.
        </p>
      </div>

      {/* Section 1: NGO Information */}
      <form onSubmit={handleSaveNgoSettings} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="p-2.5 rounded-xl bg-purple-50 text-purple-700">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">NGO Organization Information</h2>
            <p className="text-xs text-slate-500">Service Learning partner details and physical outreach office</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              NGO / Institutional Entity Name *
            </label>
            <input
              type="text"
              required
              value={ngoName}
              onChange={(e) => setNgoName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Center Address *
            </label>
            <textarea
              rows={2}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Official Helpline / Phone *
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Contact Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Loan Policies */}
        <div className="pt-6 border-t border-slate-100 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">Micro-Credit Policies</h2>
              <p className="text-xs text-slate-500">Global defaults for self-help group loans and lending boundaries</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Default Interest Rate (%) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0"
                  max="10"
                  value={defaultInterestRate}
                  onChange={(e) => setDefaultInterestRate(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all font-mono"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">%</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Standard NGO policy is 1.0% per loan cycle.</p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Maximum Allowable Loan Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="1000"
                step="0.01"
                value={maxLoanAmount}
                onChange={(e) => setMaxLoanAmount(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default safety cap: ₹50,000.</p>
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            disabled={savingNgo}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-xl shadow-md transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{savingNgo ? 'Saving Policies...' : 'Save Organization Policies'}</span>
          </button>
        </div>
      </form>

      {/* Section 3: Admin Profile & Credentials */}
      <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">Admin Account & Credentials</h2>
            <p className="text-xs text-slate-500">Update coordinator name, login email, and portal password</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Coordinator Name *
              </label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Login Email *
              </label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Change Password (Leave blank to keep existing password)
            </label>
            <div className="relative">
              <input
                type="password"
                placeholder="New password (minimum 10 characters)"
                minLength={10}
                maxLength={72}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition-all"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold rounded-xl shadow-md transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Updating...' : 'Update Admin Credentials'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
