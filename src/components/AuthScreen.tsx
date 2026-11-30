import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Inbox,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import type { AuthUser, StockEquity } from '../types/finance';
import { safeFetchJson } from '../utils/safeFetch';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
  onContinueGuest: () => void;
}

type AuthTab = 'login' | 'signup';
type LoginMethod = 'otp' | 'password';
type AuthView = 'login' | 'signup' | 'reset';

interface OtpChallengeResponse {
  sent: boolean;
  purpose: 'signup' | 'login' | 'reset';
  email: string;
  expiresInSec: number;
  cooldownSec: number;
  deliveryChannel: 'smtp' | 'terminal_inbox';
  previewCode?: string;
  message: string;
}

interface AuthSuccessResponse {
  user: AuthUser;
  token: string;
  verified?: boolean;
}

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  barClass: string;
} {
  if (!pw) return { score: 0, label: 'Enter password', barClass: 'bg-[#222222]' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak (min 6 chars)', barClass: 'bg-[#F43F5E]' };
  if (score === 2) return { score: 2, label: 'Fair', barClass: 'bg-[#F59E0B]' };
  if (score === 3) return { score: 3, label: 'Good', barClass: 'bg-[#38BDF8]' };
  return { score: 4, label: 'Strong', barClass: 'bg-[#10B981]' };
}

function formatCountdown(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AuthScreen({ onAuthenticated, onContinueGuest }: AuthScreenProps) {
  const [view, setView] = useState<AuthView>('login');
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('otp');

  // Form fields
  const [name, setName] = useState('');
  const [role, setRole] = useState<'Student' | 'Researcher' | 'Analyst'>('Analyst');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP state
  const [otpStep, setOtpStep] = useState<boolean>(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpMeta, setOtpMeta] = useState<OtpChallengeResponse | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [expiryRemaining, setExpiryRemaining] = useState<number>(0);

  // UI state
  const [loading, setLoading] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [livePreviewQuotes, setLivePreviewQuotes] = useState<StockEquity[]>([]);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    let active = true;
    safeFetchJson<{ equities?: StockEquity[] }>('/api/market/overview').then((res) => {
      if (active && res.ok && Array.isArray(res.data?.equities)) {
        const live = res.data.equities.filter((e: StockEquity) =>
          ['NVDA', 'BTCUSD', 'RELIANCE', 'EURUSD'].includes(e.ticker)
        );
        setLivePreviewQuotes(live.length > 0 ? live : res.data.equities.slice(0, 4));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0 && expiryRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpiryRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown, expiryRemaining]);

  useEffect(() => {
    if (otpStep) {
      setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
    }
  }, [otpStep]);

  const resetOtpFlow = () => {
    setOtpStep(false);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpMeta(null);
    setResendCooldown(0);
    setExpiryRemaining(0);
    setError(null);
    setNotice(null);
  };

  const switchTab = (tab: AuthTab) => {
    setView(tab);
    setError(null);
    setNotice(null);
    resetOtpFlow();
  };

  const handleOtpCellChange = (index: number, rawVal: string) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) {
        next[i] = chars[i] ?? '';
      }
      setOtpDigits(next);
      const focusIdx = Math.min(chars.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '');
    if (text.length >= 4) {
      e.preventDefault();
      const chars = text.slice(0, 6).split('');
      setOtpDigits([
        chars[0] ?? '',
        chars[1] ?? '',
        chars[2] ?? '',
        chars[3] ?? '',
        chars[4] ?? '',
        chars[5] ?? '',
      ]);
      otpInputRefs.current[Math.min(chars.length - 1, 5)]?.focus();
    }
  };

  const fillPreviewCode = (code?: string) => {
    if (!code || code.length !== 6) return;
    setOtpDigits(code.split(''));
    setError(null);
    otpInputRefs.current[5]?.focus();
  };

  const completeAuthTransition = (user: AuthUser, token: string) => {
    setVerifiedSuccess(true);
    setTimeout(() => {
      onAuthenticated(user, token);
    }, 450);
  };

  const requestOtpChallenge = async (purpose: 'signup' | 'login' | 'reset') => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const payload =
        purpose === 'signup'
          ? { purpose, name, role, email, password }
          : { purpose, email };

      const res = await safeFetchJson<OtpChallengeResponse>('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Unable to dispatch verification code.');
      }

      setOtpMeta(res.data);
      setOtpStep(true);
      setOtpDigits(['', '', '', '', '', '']);
      setResendCooldown(res.data.cooldownSec || 30);
      setExpiryRemaining(res.data.expiresInSec || 600);
      setNotice(res.data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (purpose: 'signup' | 'login') => {
    const code = otpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the complete 6-digit verification code.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await safeFetchJson<AuthSuccessResponse>('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: code, purpose }),
      });
      if (!res.ok || !res.data?.user || !res.data?.token) {
        throw new Error(res.errorMessage || 'Verification failed. Check your 6-digit code.');
      }
      completeAuthTransition(res.data.user, res.data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
      setLoading(false);
    }
  };

  const handlePasswordLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await safeFetchJson<AuthSuccessResponse>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok || !res.data?.user || !res.data?.token) {
        throw new Error(res.errorMessage || 'Invalid email or password.');
      }
      completeAuthTransition(res.data.user, res.data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async () => {
    const code = otpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the complete 6-digit verification code.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await safeFetchJson<AuthSuccessResponse>('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: code, newPassword }),
      });
      if (!res.ok || !res.data?.user || !res.data?.token) {
        throw new Error(res.errorMessage || 'Unable to reset password.');
      }
      completeAuthTransition(res.data.user, res.data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
      setLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || verifiedSuccess) return;

    if (view === 'signup') {
      if (!otpStep) {
        await requestOtpChallenge('signup');
      } else {
        await handleVerifyOtp('signup');
      }
      return;
    }

    if (view === 'reset') {
      if (!otpStep) {
        await requestOtpChallenge('reset');
      } else {
        await handleResetPasswordSubmit();
      }
      return;
    }

    // view === 'login'
    if (loginMethod === 'password') {
      await handlePasswordLogin();
    } else if (!otpStep) {
      await requestOtpChallenge('login');
    } else {
      await handleVerifyOtp('login');
    }
  };

  const strength = getPasswordStrength(view === 'reset' ? newPassword : password);
  const currentPurpose: 'signup' | 'login' | 'reset' =
    view === 'signup' ? 'signup' : view === 'reset' ? 'reset' : 'login';

  return (
    <div className="relative min-h-screen bg-[#000000] text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Brand & Live Terminal Telemetry Showcase */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="relative lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#222222] bg-[#050505]"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#F8FAFC] flex items-center gap-2.5">
              <span>
                FinPulse <span className="text-[#38BDF8]">AI</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono font-semibold rounded badge-bullish">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                LIVE
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[#38BDF8] font-medium">
              Financial Intelligence &amp; Quantitative Research Terminal
            </p>
          </div>
        </div>

        <div className="my-10 space-y-6 max-w-lg">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F8FAFC] text-balance">
            Market analytics, quantitative risk, and global pairs in one terminal.
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[#94A3B8]">
            Explore live US &amp; Indian NSE equities, 37 G10 &amp; EM Forex crosses, 18 Crypto pairs, and commodity futures with OTP-verified account security and portfolio persistence.
          </p>

          {/* Security Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-[#222222] bg-[#0A0A0A] space-y-1">
              <div className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                <KeyRound className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>6-Digit Email OTP Auth</span>
              </div>
              <p className="text-[#8E8E93] leading-relaxed">
                HMAC-protected one-time passcodes for instant registration, passwordless sign-in, and recovery.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-[#222222] bg-[#0A0A0A] space-y-1">
              <div className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                <span>HttpOnly Session Guard</span>
              </div>
              <p className="text-[#8E8E93] leading-relaxed">
                Scrypt credential hashing and signed HttpOnly cookies keep your workspace synced safely.
              </p>
            </div>
          </div>

          {/* Live Market Feed Strip inside Auth Terminal */}
          {livePreviewQuotes.length > 0 && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              {livePreviewQuotes.map((q) => (
                <div
                  key={q.ticker}
                  className="p-3 rounded-xl border border-[#222222] bg-[#0A0A0A] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-[#F8FAFC] truncate">
                      {q.ticker}
                    </div>
                    <div className="text-[10px] text-[#8E8E93] truncate">{q.assetClass}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-semibold text-[#F8FAFC] tabular-nums">
                      {q.currencySymbol ?? '$'}
                      {q.currentPrice.toFixed(q.priceDecimals ?? 2)}
                    </div>
                    <div
                      className={`font-mono text-[11px] font-medium tabular-nums ${
                        q.dayChangePct >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    >
                      {q.dayChangePct >= 0 ? '+' : ''}
                      {q.dayChangePct.toFixed(2)}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-[#8E8E93]">
          <Activity className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span>OTP-verified identity · Multi-asset real-time telemetry</span>
        </div>
      </motion.div>

      {/* Right Auth Form */}
      <div className="relative lg:w-1/2 p-6 sm:p-12 flex items-center justify-center bg-[#000000]">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full max-w-md border border-[#222222] bg-[#0A0A0A] rounded-2xl p-6 sm:p-8 space-y-5"
        >
          {/* Tab Switcher (hidden in password reset view) */}
          {view !== 'reset' ? (
            <div className="flex items-center gap-1 p-1 bg-[#000000] border border-[#222222] rounded-xl">
              {(['login', 'signup'] as const).map((tab) => {
                const active = view === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => switchTab(tab)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#171717] text-[#F8FAFC] border border-[#38BDF8]/40'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] border border-transparent'
                    }`}
                  >
                    {tab === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setView('login');
                resetOtpFlow();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${view}-${otpStep ? 'otp' : 'form'}-${loginMethod}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
                {verifiedSuccess
                  ? 'Verification Complete'
                  : view === 'reset'
                    ? otpStep
                      ? 'Verify Code & Set Password'
                      : 'Reset Your Password'
                    : view === 'signup'
                      ? otpStep
                        ? 'Verify Your Email (OTP)'
                        : 'Create Your Account'
                      : otpStep
                        ? 'Enter 6-Digit Sign-In Code'
                        : 'Sign In to FinPulse AI'}
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {verifiedSuccess
                  ? 'Opening your FinPulse AI research workspace...'
                  : otpStep
                    ? `Enter the 6-digit verification code issued for ${email}.`
                    : view === 'signup'
                      ? 'Register your account with email OTP verification to sync portfolio & alerts.'
                      : view === 'reset'
                        ? 'Request a 6-digit OTP code to reset your account password.'
                        : loginMethod === 'otp'
                          ? 'Sign in with a 6-digit one-time verification code sent to your email.'
                          : 'Sign in using your registered email and password.'}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Login method toggle when on login step 1 */}
          {view === 'login' && !otpStep && !verifiedSuccess && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('otp');
                  setError(null);
                }}
                className={`py-2 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  loginMethod === 'otp'
                    ? 'border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#38BDF8]'
                    : 'border-[#222222] bg-[#000000] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Email OTP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('password');
                  setError(null);
                }}
                className={`py-2 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  loginMethod === 'password'
                    ? 'border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#38BDF8]'
                    : 'border-[#222222] bg-[#000000] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Password</span>
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/12 text-xs text-[#F8FAFC]"
            >
              {error}
            </div>
          )}

          {notice && !error && !verifiedSuccess && (
            <div className="p-3 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 text-xs text-[#F8FAFC] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {verifiedSuccess ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="py-8 text-center space-y-3"
            >
              <div className="w-12 h-12 rounded-full bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="font-display text-base font-bold text-[#F8FAFC]">
                Account Authenticated
              </div>
              <div className="text-xs text-[#8E8E93]">Loading multi-asset terminal...</div>
            </motion.div>
          ) : (
            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* STEP 1 FIELDS */}
              {!otpStep && (
                <>
                  {view === 'signup' && (
                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                        >
                          Full Name
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-name"
                            type="text"
                            required
                            minLength={2}
                            maxLength={80}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Alex Mercer"
                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-role"
                          className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                        >
                          Profile Role
                        </label>
                        <select
                          id="auth-role"
                          value={role}
                          onChange={(e) =>
                            setRole(e.target.value as 'Student' | 'Researcher' | 'Analyst')
                          }
                          className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                        >
                          <option value="Student">Finance / Data Science Student</option>
                          <option value="Researcher">Quantitative Researcher</option>
                          <option value="Analyst">Market Analyst</option>
                        </select>
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@domain.com"
                        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                      />
                    </div>
                  </div>

                  {(view === 'signup' || (view === 'login' && loginMethod === 'password')) && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="auth-password"
                          className="block text-xs font-medium text-[#94A3B8]"
                        >
                          Password
                        </label>
                        {view === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setView('reset');
                              resetOtpFlow();
                            }}
                            className="text-[11px] text-[#38BDF8] hover:underline"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-[#F8FAFC]"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {view === 'signup' && password.length > 0 && (
                        <div className="mt-2 space-y-1">
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((step) => (
                              <div
                                key={step}
                                className={`h-1 rounded-full transition-colors ${
                                  strength.score >= step ? strength.barClass : 'bg-[#222222]'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="text-[11px] font-mono text-[#8E8E93]">
                            Strength: <span className="text-[#F8FAFC]">{strength.label}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* STEP 2: INTERACTIVE 6-DIGIT OTP VERIFICATION */}
              {otpStep && (
                <div className="space-y-4">
                  {/* Delivery Channel / Instant Inbox Banner */}
                  {otpMeta?.deliveryChannel === 'terminal_inbox' && otpMeta.previewCode ? (
                    <div className="p-3.5 rounded-xl border border-[#38BDF8]/40 bg-[#000000] space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#38BDF8]">
                          <Inbox className="w-3.5 h-3.5" />
                          Verification Code Inbox
                        </span>
                        <button
                          type="button"
                          onClick={() => fillPreviewCode(otpMeta.previewCode)}
                          className="px-2 py-0.5 text-[11px] font-semibold rounded bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 transition-colors"
                        >
                          Auto-fill code
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#94A3B8]">
                          6-digit one-time code for {otpMeta.email}:
                        </span>
                        <span className="font-mono text-base font-bold tracking-[0.22em] text-[#F8FAFC] tabular-nums">
                          {otpMeta.previewCode}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl border border-[#222222] bg-[#000000] text-xs text-[#94A3B8]">
                      Verification email dispatched to <span className="text-[#F8FAFC] font-mono">{email}</span>. Check your inbox or spam folder.
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-[#94A3B8]">
                        6-Digit Verification Code
                      </label>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#8E8E93] tabular-nums">
                        <Clock className="w-3 h-3 text-[#38BDF8]" />
                        Expires in {formatCountdown(expiryRemaining)}
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpInputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                          maxLength={6}
                          value={digit}
                          aria-label={`OTP digit ${idx + 1}`}
                          onChange={(e) => handleOtpCellChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          onPaste={handleOtpPaste}
                          className="h-12 text-center font-mono text-lg font-bold rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8] tabular-nums"
                        />
                      ))}
                    </div>
                  </div>

                  {view === 'reset' && (
                    <div>
                      <label
                        htmlFor="auth-new-password"
                        className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                      >
                        New Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-new-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-[#F8FAFC]"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={resetOtpFlow}
                      className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#F8FAFC]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Edit email
                    </button>

                    <button
                      type="button"
                      disabled={resendCooldown > 0 || loading}
                      onClick={() => requestOtpChallenge(currentPurpose)}
                      className="inline-flex items-center gap-1.5 font-mono text-[#38BDF8] disabled:text-[#64748B] hover:underline disabled:no-underline"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {resendCooldown > 0
                        ? `Resend in ${resendCooldown}s`
                        : 'Resend OTP'}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="ai-cta w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg disabled:opacity-60 transition-opacity"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {otpStep
                        ? view === 'reset'
                          ? 'Updating Password...'
                          : 'Verifying Code...'
                        : view === 'login' && loginMethod === 'password'
                          ? 'Signing In...'
                          : 'Sending 6-Digit OTP...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {otpStep
                        ? view === 'signup'
                          ? 'Verify & Create Account'
                          : view === 'reset'
                            ? 'Reset Password & Sign In'
                            : 'Verify & Sign In'
                        : view === 'signup'
                          ? 'Send Verification Code'
                          : view === 'reset'
                            ? 'Send Reset Code'
                            : loginMethod === 'otp'
                              ? 'Send Sign-In OTP'
                              : 'Sign In'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#222222] text-center space-y-2.5">
            {view === 'login' && loginMethod === 'otp' && !otpStep && !verifiedSuccess && (
              <div className="text-[11px] text-[#8E8E93]">
                Prefer classic credentials? Switch to{' '}
                <button
                  type="button"
                  onClick={() => setLoginMethod('password')}
                  className="text-[#38BDF8] hover:underline"
                >
                  Password Sign-In
                </button>{' '}
                or{' '}
                <button
                  type="button"
                  onClick={() => {
                    setView('reset');
                    resetOtpFlow();
                  }}
                  className="text-[#38BDF8] hover:underline"
                >
                  Reset Password
                </button>
                .
              </div>
            )}

            <button
              type="button"
              disabled={loading || verifiedSuccess}
              onClick={onContinueGuest}
              className="w-full py-2.5 px-4 text-xs font-medium rounded-lg border border-[#222222] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#171717] transition-colors flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Continue Without Signing In</span>
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
