import { useEffect, useState } from 'react';
import { Check, LogIn, LogOut, ShieldCheck, User, X } from 'lucide-react';
import type { AuthUser } from '../types/finance';
import { safeFetchJson } from '../utils/safeFetch';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  authUser: AuthUser | null;
  authToken: string | null;
  positionsCount: number;
  alertsCount: number;
  onUpdateUser: (updated: AuthUser) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const MARKET_FOCUSES = [
  'Multi-Asset (US + India + Crypto + FX)',
  'US Equities & Tech',
  'Indian Markets (NSE / BSE)',
  'Forex & Currency Futures',
  'Crypto Perpetuals & Spot',
  'Quantitative Risk & Macro',
];

export function ProfileModal({
  isOpen,
  onClose,
  authUser,
  authToken,
  positionsCount,
  alertsCount,
  onUpdateUser,
  onOpenAuth,
  onSignOut,
}: ProfileModalProps) {
  const guestStorageKey = 'finpulse_guest_profile';
  const loadGuestDefaults = (): Partial<AuthUser> => {
    try {
      const raw = localStorage.getItem(guestStorageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };
  const guestDefaults = loadGuestDefaults();

  const [name, setName] = useState(authUser?.name ?? guestDefaults.name ?? 'Research Account');
  const [role, setRole] = useState<'Student' | 'Researcher' | 'Analyst'>(
    authUser?.role ?? guestDefaults.role ?? 'Analyst'
  );
  const [organization, setOrganization] = useState(
    authUser?.organization ?? guestDefaults.organization ?? ''
  );
  const [primaryMarketFocus, setPrimaryMarketFocus] = useState(
    authUser?.primaryMarketFocus ??
      guestDefaults.primaryMarketFocus ??
      'Multi-Asset (US + India + Crypto + FX)'
  );
  const [currencyPreference, setCurrencyPreference] = useState<'USD' | 'INR' | 'EUR'>(
    authUser?.currencyPreference ?? guestDefaults.currencyPreference ?? 'USD'
  );
  const [bio, setBio] = useState(authUser?.bio ?? guestDefaults.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const gd = loadGuestDefaults();
    setName(authUser?.name ?? gd.name ?? 'Research Account');
    setRole(authUser?.role ?? gd.role ?? 'Analyst');
    setOrganization(authUser?.organization ?? gd.organization ?? '');
    setPrimaryMarketFocus(
      authUser?.primaryMarketFocus ??
        gd.primaryMarketFocus ??
        'Multi-Asset (US + India + Crypto + FX)'
    );
    setCurrencyPreference(authUser?.currencyPreference ?? gd.currencyPreference ?? 'USD');
    setBio(authUser?.bio ?? gd.bio ?? '');
    setError(null);
    setSavedNotice(false);
  }, [isOpen, authUser]);

  if (!isOpen) return null;

  const initials = (name || 'FP')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      if (authToken && authUser) {
        const res = await safeFetchJson<{ user?: AuthUser }>('/api/auth/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            name,
            role,
            organization,
            primaryMarketFocus,
            currencyPreference,
            bio,
          }),
        });
        if (!res.ok || !res.data?.user) {
          throw new Error(res.errorMessage || 'Failed to update profile');
        }
        onUpdateUser(res.data.user);
      } else {
        const guestObj = {
          name,
          role,
          organization,
          primaryMarketFocus,
          currencyPreference,
          bio,
        };
        localStorage.setItem(guestStorageKey, JSON.stringify(guestObj));
      }
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account & Profile Settings"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] font-display font-bold text-sm flex items-center justify-center">
              {initials || <User className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Account Profile &amp; Preferences
              </h2>
              <p className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
                {authUser ? authUser.email : 'Local workspace profile'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="p-2 rounded-lg border border-slate-200 dark:border-[#222222] text-slate-500 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Summary Strip */}
        <div className="grid grid-cols-3 border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] divide-x divide-slate-200 dark:divide-[#222222] text-xs">
          <div className="p-3.5">
            <div className="text-slate-500 dark:text-[#8E8E93]">Session Status</div>
            <div className="mt-1 font-mono font-semibold text-[#10B981] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              {authToken ? 'Authenticated' : 'Guest Session'}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500 dark:text-[#8E8E93]">Tracked Holdings</div>
            <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {positionsCount} positions
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-slate-500 dark:text-[#8E8E93]">Active Alerts</div>
            <div className="mt-1 font-mono font-semibold text-[#38BDF8] tabular-nums">
              {alertsCount} rules
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-[#F43F5E]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                Profile Role
              </label>
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'Student' | 'Researcher' | 'Analyst')
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                <option value="Student">Finance / Data Science Student</option>
                <option value="Researcher">Quantitative Researcher</option>
                <option value="Analyst">Market Analyst</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                Organization / University / Desk
              </label>
              <input
                type="text"
                maxLength={80}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g., Independent Desk or University"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                Base Display Currency
              </label>
              <select
                value={currencyPreference}
                onChange={(e) =>
                  setCurrencyPreference(e.target.value as 'USD' | 'INR' | 'EUR')
                }
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (₹)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
              Primary Market Focus
            </label>
            <select
              value={primaryMarketFocus}
              onChange={(e) => setPrimaryMarketFocus(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              {MARKET_FOCUSES.map((focus) => (
                <option key={focus} value={focus}>
                  {focus}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
              Research Focus &amp; Notes
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Macro themes, covered sectors, or risk targets..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#222222] flex flex-wrap items-center justify-between gap-3">
            {authToken ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-[#F43F5E] hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#38BDF8]/40 text-[#38BDF8] hover:bg-[#38BDF8]/10 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Create Account</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
              <button
                type="submit"
                disabled={saving}
                className="ai-cta px-4 py-2 text-xs rounded-lg disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
