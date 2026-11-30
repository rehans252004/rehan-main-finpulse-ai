import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  FileText,
  GitCompare,
  Home,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  PieChart,
  SlidersHorizontal,
  Sun,
  Terminal,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import type {
  ActiveModule,
  AssistantAction,
  AuthUser,
  MarketOverviewPayload,
  PortfolioPosition,
  PriceAlert,
  SectorName,
  SystemMetrics,
} from './types/finance';
import { AuthScreen } from './components/AuthScreen';
import { OverviewView } from './components/OverviewView';
import { MarketAnalysisView } from './components/MarketAnalysisView';
import { ScreenerView } from './components/ScreenerView';
import { BacktestLabView } from './components/BacktestLabView';
import { CompanyComparisonView } from './components/CompanyComparisonView';
import { SectorHeatmapView } from './components/SectorHeatmapView';
import { RiskCorrelationLabView } from './components/RiskCorrelationLabView';
import { SupplyDemandView } from './components/SupplyDemandView';
import { PortfolioAlertsView } from './components/PortfolioAlertsView';
import { ResearchReportsView } from './components/ResearchReportsView';
import { MarketNewsView } from './components/MarketNewsView';
import { PropFirmMatchingView } from './components/PropFirmMatchingView';
import { CareerIntelligenceView } from './components/CareerIntelligenceView';
import { JarvisAssistantModal } from './components/JarvisAssistantModal';
import { ProfileModal } from './components/ProfileModal';
import { SystemTelemetryDrawer } from './components/SystemTelemetryDrawer';
import { safeFetchJson } from './utils/safeFetch';

const NAV_ITEMS: {
  id: ActiveModule;
  label: string;
  shortLabel: string;
  icon: typeof BarChart3;
}[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: Home },
  { id: 'markets', label: 'Market Explorer', shortLabel: 'Markets', icon: BarChart3 },
  { id: 'screener', label: 'Market Screener', shortLabel: 'Screener', icon: SlidersHorizontal },
  { id: 'backtest', label: 'Strategy Backtest', shortLabel: 'Backtest', icon: TrendingUp },
  { id: 'compare', label: 'Company Comparison', shortLabel: 'Compare', icon: GitCompare },
  { id: 'sectors', label: 'Heatmap', shortLabel: 'Heatmap', icon: LayoutGrid },
  { id: 'risk', label: 'Correlation', shortLabel: 'Risk Lab', icon: Activity },
  { id: 'supply_demand', label: 'Supply & Demand', shortLabel: 'Zones', icon: Layers },
  { id: 'portfolio', label: 'Portfolio & Alerts', shortLabel: 'Portfolio', icon: PieChart },
  { id: 'careers', label: 'Career Intelligence', shortLabel: 'Careers', icon: Briefcase },
  { id: 'prop_firms', label: 'Prop Firm Match', shortLabel: 'Prop Firms', icon: Building2 },
  { id: 'news', label: 'Market & Company News', shortLabel: 'News', icon: Newspaper },
  { id: 'reports', label: 'Download Reports', shortLabel: 'Reports', icon: FileText },
];

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [showAuthScreen, setShowAuthScreen] = useState<boolean>(true);

  const [overview, setOverview] = useState<MarketOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeModule, setActiveModule] = useState<ActiveModule>('overview');
  const [selectedTicker, setSelectedTicker] = useState<string>('NVDA');
  const [compareTickers, setCompareTickers] = useState<string[]>(['AAPL', 'MSFT', 'NVDA']);
  const [sectorFilter, setSectorFilter] = useState<SectorName | 'All'>('All');
  const [reportTicker, setReportTicker] = useState<string>('NVDA');
  const [reportAutoSignal, setReportAutoSignal] = useState<number>(0);
  const [newsSymbol, setNewsSymbol] = useState<string>('ALL');
  const [careerRoleFilter, setCareerRoleFilter] = useState<
    'All' | 'Internship' | 'Analyst' | 'Associate'
  >('All');
  const [careerQuery, setCareerQuery] = useState<string>('');

  const [positions, setPositions] = useState<PortfolioPosition[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [metricsRefreshing, setMetricsRefreshing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [systemMetrics, setSystemMetrics] = useState<SystemMetrics | null>(null);
  const [jarvisQueryTrace, setJarvisQueryTrace] = useState<string[]>([]);
  // Default to Obsidian Terminal dark theme
  const [isDark, setIsDark] = useState<boolean>(true);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAssistantOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchOverview = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await safeFetchJson<MarketOverviewPayload>('/api/market/overview');
        if (!res.ok || !res.data) {
          throw new Error(res.errorMessage || 'Failed to load financial analytics data');
        }
        if (active) {
          setOverview(res.data);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to connect to FinPulse backend'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchOverview();
    return () => {
      active = false;
    };
  }, []);

  const refreshSystemMetrics = useCallback(() => {
    setMetricsRefreshing(true);
    safeFetchJson<SystemMetrics>('/api/system/metrics')
      .then((res) => {
        if (res.ok && res.data && typeof res.data.cache_hit_rate === 'number') {
          setSystemMetrics(res.data);
        }
      })
      .finally(() => setMetricsRefreshing(false));
  }, []);

  useEffect(() => {
    refreshSystemMetrics();
    const id = setInterval(refreshSystemMetrics, 30_000);
    return () => clearInterval(id);
  }, [overview?.liveQuoteCount, refreshSystemMetrics]);

  const loadUserWorkspaceData = useCallback(async (token: string | null, userId?: string) => {
    const storageSuffix = userId || 'guest';
    if (token) {
      const res = await safeFetchJson<{
        positions?: PortfolioPosition[];
        alerts?: PriceAlert[];
      }>('/api/portfolio', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok && res.data) {
        setPositions(Array.isArray(res.data.positions) ? res.data.positions : []);
        setAlerts(Array.isArray(res.data.alerts) ? res.data.alerts : []);
        return;
      }
    }
    try {
      const savedPos = localStorage.getItem(`finpulse_positions_${storageSuffix}`);
      const savedAlerts = localStorage.getItem(`finpulse_alerts_${storageSuffix}`);
      setPositions(savedPos ? JSON.parse(savedPos) : []);
      setAlerts(savedAlerts ? JSON.parse(savedAlerts) : []);
    } catch {
      setPositions([]);
      setAlerts([]);
    }
  }, []);

  // Restore authenticated session via HttpOnly cookie on startup, or guest profile overrides
  useEffect(() => {
    let active = true;
    safeFetchJson<{ user?: AuthUser; token?: string }>('/api/auth/me').then((res) => {
      if (!active) return;
      if (res.ok && res.data?.user && res.data?.token) {
        setAuthUser(res.data.user);
        setAuthToken(res.data.token);
        setShowAuthScreen(false);
        loadUserWorkspaceData(res.data.token, res.data.user.id);
      } else {
        try {
          const guestRaw = localStorage.getItem('finpulse_guest_profile');
          if (guestRaw) {
            const parsed = JSON.parse(guestRaw);
            if (parsed?.name) setAuthUser(parsed);
          }
        } catch {}
        loadUserWorkspaceData(null);
      }
    });
    return () => {
      active = false;
    };
  }, [loadUserWorkspaceData]);

  const persistPositions = useCallback(
    (next: PortfolioPosition[]) => {
      const storageSuffix = authUser?.id || 'guest';
      try {
        localStorage.setItem(`finpulse_positions_${storageSuffix}`, JSON.stringify(next));
      } catch {}
      if (authToken) {
        safeFetchJson('/api/portfolio', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ positions: next }),
        });
      }
    },
    [authToken, authUser?.id]
  );

  const persistAlerts = useCallback(
    (next: PriceAlert[]) => {
      const storageSuffix = authUser?.id || 'guest';
      try {
        localStorage.setItem(`finpulse_alerts_${storageSuffix}`, JSON.stringify(next));
      } catch {}
      if (authToken) {
        safeFetchJson('/api/alerts', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ alerts: next }),
        });
      }
    },
    [authToken, authUser?.id]
  );

  const handleAuthenticated = (user: AuthUser, token: string) => {
    setAuthUser(user);
    setAuthToken(token);
    setShowAuthScreen(false);
    loadUserWorkspaceData(token, user.id);
  };

  const handleSignOut = () => {
    safeFetchJson('/api/auth/logout', { method: 'POST' });
    setAuthUser(null);
    setAuthToken(null);
    setPositions([]);
    setAlerts([]);
    setShowAuthScreen(true);
  };

  const handleOpenCompareForTicker = (ticker: string) => {
    setCompareTickers((prev) => {
      if (prev.includes(ticker)) return prev;
      return [ticker, ...prev.slice(0, 2)];
    });
    setActiveModule('compare');
  };

  const handleOpenReportForTicker = (ticker: string) => {
    setReportTicker(ticker);
    setActiveModule('reports');
  };

  const handleInspectStock = (ticker: string) => {
    setSelectedTicker(ticker);
    setActiveModule('markets');
  };

  const handleAssistantAction = useCallback(
    (action: AssistantAction): string | null => {
      if (!action || action.type === 'none') return null;
      const validTickers = new Set(overview?.equities.map((e) => e.ticker) ?? []);
      const cleanTickers = (action.tickers ?? [])
        .map((t) => t.toUpperCase())
        .filter((t) => validTickers.has(t));

      switch (action.type) {
        case 'navigate':
          if (action.targetModule) {
            setActiveModule(action.targetModule);
            return `Navigated to ${action.targetModule}`;
          }
          return null;

        case 'inspect_stock':
          if (cleanTickers[0]) {
            setSelectedTicker(cleanTickers[0]);
            setActiveModule('markets');
            return `Market Explorer · ${cleanTickers[0]}`;
          }
          return null;

        case 'compare_stocks':
          if (cleanTickers.length >= 2) {
            setCompareTickers(cleanTickers.slice(0, 4));
            setActiveModule('compare');
            return `Company Comparison · ${cleanTickers.slice(0, 4).join(', ')}`;
          }
          setActiveModule('compare');
          return 'Opened Company Comparison';

        case 'filter_sector':
          if (action.sector) {
            setSectorFilter(action.sector as SectorName | 'All');
          }
          setActiveModule('sectors');
          return `Sector Heatmap · ${action.sector || 'All'}`;

        case 'analyze_risk':
          if (cleanTickers[0]) {
            setSelectedTicker(cleanTickers[0]);
          }
          setActiveModule('risk');
          return `Correlation & Risk Lab${cleanTickers[0] ? ` · ${cleanTickers[0]}` : ''}`;

        case 'inspect_supply_demand':
          if (cleanTickers[0]) {
            setSelectedTicker(cleanTickers[0]);
          }
          setActiveModule('supply_demand');
          return `Supply & Demand Zones${cleanTickers[0] ? ` · ${cleanTickers[0]}` : ''}`;

        case 'open_portfolio':
          setActiveModule('portfolio');
          return 'Portfolio & Price-Move Alerts';

        case 'open_news':
          setNewsSymbol(cleanTickers[0] ?? 'ALL');
          setActiveModule('news');
          return `Market & Company News${cleanTickers[0] ? ` · ${cleanTickers[0]}` : ''}`;

        case 'open_prop_firms':
          setActiveModule('prop_firms');
          return 'Prop Firm Matching';

        case 'open_screener':
          setActiveModule('screener');
          return 'Opened Multi-Asset Screener';

        case 'run_backtest':
          if (cleanTickers[0]) {
            setSelectedTicker(cleanTickers[0]);
          }
          setActiveModule('backtest');
          return `Strategy Backtest${cleanTickers[0] ? ` · ${cleanTickers[0]}` : ''}`;

        case 'generate_report':
          if (cleanTickers[0]) {
            setReportTicker(cleanTickers[0]);
            setReportAutoSignal((n) => n + 1);
          }
          setActiveModule('reports');
          return `Research Reports${cleanTickers[0] ? ` · ${cleanTickers[0]}` : ''}`;

        case 'filter_careers':
          if (
            action.roleType === 'Internship' ||
            action.roleType === 'Analyst' ||
            action.roleType === 'Associate' ||
            action.roleType === 'All'
          ) {
            setCareerRoleFilter(action.roleType);
          }
          if (typeof action.careerQuery === 'string') {
            setCareerQuery(action.careerQuery);
          }
          setActiveModule('careers');
          return `Career Intelligence · ${action.roleType || 'All'}`;

        default:
          return null;
      }
    },
    [overview]
  );

  if (showAuthScreen) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        onContinueGuest={() => setShowAuthScreen(false)}
      />
    );
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-[#222222] bg-white/90 obsidian-glass flex items-center justify-between gap-8 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle workspace navigation"
            className="lg:hidden p-1.5 rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveModule('overview');
            }}
            className="font-display text-lg font-extrabold tracking-[-0.03em] text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            FinPulse <span className="text-[#38BDF8]">AI</span>
          </a>
        </div>

        <nav
          aria-label="Primary modules"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-[#94A3B8]"
        >
          {NAV_ITEMS.filter((n) =>
            ['overview', 'markets', 'sectors', 'risk', 'news'].includes(n.id)
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeModule === item.id
                  ? 'border-[#38BDF8] text-slate-900 dark:text-[#F8FAFC]'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-[#F8FAFC]'
              }`}
            >
              {item.shortLabel}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {systemMetrics && (
            <button
              type="button"
              onClick={() => {
                refreshSystemMetrics();
                setTelemetryOpen(true);
              }}
              title="Open System Telemetry & Rate-Limit Resilience Monitor"
              className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#0A0A0A] hover:border-[#38BDF8]/60 text-[11px] font-mono text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] tabular-nums transition-colors whitespace-nowrap shrink-0"
            >
              <Activity className="w-3 h-3 text-[#10B981]" />
              <span>
                Telemetry · {systemMetrics.cache_hit_rate}% cache · {systemMetrics.avg_latency_ms}ms
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="ai-cta ai-pulse-ring inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Jarvis AI</span>
          </button>
        </div>
      </header>

      {/* Workspace Body: Sidebar + Main Viewport */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-4 print:hidden">
          <div className="space-y-4">
            {/* Profile Box */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="flex items-center gap-2.5 min-w-0 text-left flex-1 rounded-lg hover:opacity-85 transition-opacity"
                title="View or edit profile settings"
              >
                <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/15 text-sky-600 dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                    {authUser ? authUser.name : 'Guest Researcher'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] truncate">
                    {authUser ? authUser.role : 'Click to edit profile'}
                  </div>
                </div>
              </button>

              {authToken ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-1.5 rounded-md text-slate-500 hover:text-[#F43F5E] dark:text-[#94A3B8] dark:hover:text-[#F43F5E] shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAuthScreen(true)}
                  title="Sign in or sign up"
                  aria-label="Sign in or sign up"
                  className="p-1.5 rounded-md text-sky-600 dark:text-[#38BDF8] hover:bg-[#38BDF8]/10 shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Navigation Items */}
            <div className="space-y-1">
              {NAV_ITEMS.filter((item) => item.id !== 'reports').map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveModule(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#38BDF8]/12 text-sky-700 dark:text-[#38BDF8] border border-[#38BDF8]/35'
                        : 'text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717] hover:text-slate-900 dark:hover:text-[#F8FAFC] border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setActiveModule('reports')}
              className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                activeModule === 'reports'
                  ? 'ai-cta ai-pulse-ring'
                  : 'ai-cta'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Download Reports</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-[#222222] space-y-3">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-[#222222] text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] transition-colors"
            >
              <span>{isDark ? 'Light theme' : 'Dark theme'}</span>
              {isDark ? <Sun className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <div className="px-1 text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] truncate">
              Jarvis ready · {authUser ? authUser.email : 'Research mode'}
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex print:hidden">
            <div
              className="fixed inset-0 bg-[#000000]/70 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-64 bg-white dark:bg-[#0A0A0A] border-r border-slate-200 dark:border-[#222222] p-4 flex flex-col justify-between h-full overflow-y-auto">
              <div className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveModule(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#38BDF8]/12 text-sky-700 dark:text-[#38BDF8] border border-[#38BDF8]/35'
                          : 'text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-[#222222] space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setProfileOpen(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-[#222222] text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
                >
                  <span>Profile &amp; Preferences</span>
                  <User className="w-3.5 h-3.5 text-[#38BDF8]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAuthScreen(true)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#222222] text-xs font-medium text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
                >
                  {authToken ? 'Switch Account' : 'Sign In / Sign Up'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsDark((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-[#222222] text-xs font-medium text-slate-700 dark:text-[#F8FAFC]"
                >
                  <span>{isDark ? 'Light theme' : 'Dark theme'}</span>
                  {isDark ? <Sun className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] flex flex-col justify-between">
          <div>
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200 dark:border-[#222222] print:hidden">
            <div>
              <h1 className="font-display font-bold tracking-[-0.03em] text-slate-900 dark:text-[#F8FAFC] text-balance">
                {activeModule === 'overview'
                  ? 'Financial Intelligence Dashboard'
                  : activeNavMeta.label}
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
                Market insights, company analytics, careers and financial news.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-[#8E8E93]">
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC]"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-24 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#222222] rounded-xl" />
              <div className="h-96 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#222222] rounded-xl" />
            </div>
          ) : loadError || !overview ? (
            <div className="p-6 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/12 text-sm text-rose-700 dark:text-[#F8FAFC]">
              {loadError || 'Unable to load market intelligence dataset.'}
            </div>
          ) : (
            <>
              {activeModule === 'overview' && (
                <OverviewView
                  overview={overview}
                  onInspectStock={handleInspectStock}
                  onNavigate={setActiveModule}
                  onOpenSector={(sector) => {
                    setSectorFilter(sector);
                    setActiveModule('sectors');
                  }}
                />
              )}

              {activeModule === 'markets' && (
                <MarketAnalysisView
                  overview={overview}
                  selectedTicker={selectedTicker}
                  onSelectTicker={setSelectedTicker}
                  onCompareTicker={handleOpenCompareForTicker}
                  onOpenReport={handleOpenReportForTicker}
                  isDark={isDark}
                />
              )}

              {activeModule === 'screener' && (
                <ScreenerView
                  overview={overview}
                  onInspectStock={handleInspectStock}
                  onBacktestStock={(ticker) => {
                    setSelectedTicker(ticker);
                    setActiveModule('backtest');
                  }}
                  onCompareStock={handleOpenCompareForTicker}
                />
              )}

              {activeModule === 'backtest' && (
                <BacktestLabView
                  overview={overview}
                  selectedTicker={selectedTicker}
                  onSelectTicker={setSelectedTicker}
                  onInspectTradingView={handleInspectStock}
                  isDark={isDark}
                />
              )}

              {activeModule === 'compare' && (
                <CompanyComparisonView
                  overview={overview}
                  selectedCompareTickers={compareTickers}
                  onChangeCompareTickers={setCompareTickers}
                  isDark={isDark}
                />
              )}

              {activeModule === 'sectors' && (
                <SectorHeatmapView
                  overview={overview}
                  activeSectorFilter={sectorFilter}
                  onChangeSectorFilter={setSectorFilter}
                  onInspectStock={handleInspectStock}
                  isDark={isDark}
                />
              )}

              {activeModule === 'risk' && (
                <RiskCorrelationLabView
                  overview={overview}
                  focusTicker={selectedTicker}
                  isDark={isDark}
                />
              )}

              {activeModule === 'supply_demand' && (
                <SupplyDemandView
                  overview={overview}
                  selectedTicker={selectedTicker}
                  onSelectTicker={setSelectedTicker}
                  isDark={isDark}
                />
              )}

              {activeModule === 'portfolio' && (
                <PortfolioAlertsView
                  overview={overview}
                  positions={positions}
                  onAddPosition={(pos) =>
                    setPositions((prev) => {
                      const next = [...prev, { id: `p_${Date.now()}`, ...pos }];
                      persistPositions(next);
                      return next;
                    })
                  }
                  onRemovePosition={(id) =>
                    setPositions((prev) => {
                      const next = prev.filter((p) => p.id !== id);
                      persistPositions(next);
                      return next;
                    })
                  }
                  alerts={alerts}
                  onAddAlert={(alert) =>
                    setAlerts((prev) => {
                      const next = [
                        {
                          id: `a_${Date.now()}`,
                          active: true,
                          createdAt: new Date().toISOString().slice(0, 10),
                          ...alert,
                        },
                        ...prev,
                      ];
                      persistAlerts(next);
                      return next;
                    })
                  }
                  onToggleAlert={(id) =>
                    setAlerts((prev) => {
                      const next = prev.map((a) =>
                        a.id === id ? { ...a, active: !a.active } : a
                      );
                      persistAlerts(next);
                      return next;
                    })
                  }
                  onRemoveAlert={(id) =>
                    setAlerts((prev) => {
                      const next = prev.filter((a) => a.id !== id);
                      persistAlerts(next);
                      return next;
                    })
                  }
                  isDark={isDark}
                />
              )}

              {activeModule === 'reports' && (
                <ResearchReportsView
                  overview={overview}
                  defaultTicker={reportTicker}
                  autoTriggerSignal={reportAutoSignal}
                  jarvisQueryTrace={jarvisQueryTrace}
                  positions={positions}
                />
              )}

              {activeModule === 'news' && (
                <MarketNewsView overview={overview} initialSymbol={newsSymbol} />
              )}

              {activeModule === 'prop_firms' && <PropFirmMatchingView overview={overview} />}

              {activeModule === 'careers' && (
                <CareerIntelligenceView
                  initialRoleType={careerRoleFilter}
                  initialQuery={careerQuery}
                />
              )}
            </>
          )}
          </div>

          <footer className="mt-10 pt-4 border-t border-slate-200 dark:border-[#222222] text-xs font-normal text-slate-500 dark:text-[#8E8E93] print:mt-6">
            Market quotes reflect live Yahoo Finance index &amp; equity feeds where available or fallback model series. Verify critical figures with the primary exchange. Educational research only; not investment advice.
          </footer>
        </main>
      </div>

      <JarvisAssistantModal
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        activeModule={activeModule}
        selectedTicker={selectedTicker}
        onExecuteAction={handleAssistantAction}
        onLogQuery={(entry) =>
          setJarvisQueryTrace((prev) => [...prev.slice(-9), entry])
        }
      />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        authUser={authUser}
        authToken={authToken}
        positionsCount={positions.length}
        alertsCount={alerts.length}
        onUpdateUser={(updated) => setAuthUser(updated)}
        onOpenAuth={() => setShowAuthScreen(true)}
        onSignOut={handleSignOut}
      />

      <SystemTelemetryDrawer
        isOpen={telemetryOpen}
        onClose={() => setTelemetryOpen(false)}
        metrics={systemMetrics}
        onRefresh={refreshSystemMetrics}
        refreshing={metricsRefreshing}
      />
    </div>
  );
}
