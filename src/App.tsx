import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Home,
  Layers,
  LayoutGrid,
  Menu,
  Moon,
  Newspaper,
  PieChart,
  RefreshCw,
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
import { CaptchaGate } from './components/CaptchaGate';
import { DashboardEntrance } from './components/DashboardEntrance';
import { OverviewView } from './components/OverviewView';
import { MarketAnalysisView } from './components/MarketAnalysisView';
import { ScreenerView } from './components/ScreenerView';
import { BacktestLabView } from './components/BacktestLabView';
import { CompanyComparisonView } from './components/CompanyComparisonView';
import { SectorHeatmapView } from './components/SectorHeatmapView';
import { RiskCorrelationLabView } from './components/RiskCorrelationLabView';
import { SupplyDemandView } from './components/SupplyDemandView';
import { PortfolioAlertsView } from './components/PortfolioAlertsView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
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
  { id: 'sheets', label: 'Google Sheets', shortLabel: 'Sheets', icon: FileSpreadsheet },
  { id: 'careers', label: 'Career Intelligence', shortLabel: 'Careers', icon: Briefcase },
  { id: 'prop_firms', label: 'Prop Firm Match', shortLabel: 'Prop Firms', icon: Building2 },
  { id: 'news', label: 'Market & Company News', shortLabel: 'News', icon: Newspaper },
  { id: 'reports', label: 'Download Reports', shortLabel: 'Reports', icon: FileText },
];

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const [captchaVerified, setCaptchaVerified] = useState<boolean>(false);
  const [showEntrance, setShowEntrance] = useState<boolean>(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [overview, setOverview] = useState<MarketOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingOverview, setRefreshingOverview] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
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

  const fetchOverviewData = useCallback(async (forceRefresh = false, silent = false) => {
    if (!silent) {
      if (forceRefresh) {
        setRefreshingOverview(true);
      } else {
        setLoading(true);
      }
    } else if (forceRefresh) {
      setRefreshingOverview(true);
    }
    if (!silent) setLoadError(null);
    try {
      const url = forceRefresh ? '/api/market/overview?refresh=1' : '/api/market/overview';
      const res = await safeFetchJson<MarketOverviewPayload>(url);
      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Failed to load financial analytics data');
      }
      setOverview(res.data);
      setLastSyncedAt(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      setLoadError(null);
    } catch (err) {
      if (!silent) {
        setLoadError(
          err instanceof Error ? err.message : 'Unable to connect to FinPulse backend'
        );
      }
    } finally {
      setLoading(false);
      setRefreshingOverview(false);
    }
  }, []);

  useEffect(() => {
    fetchOverviewData(false, false);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchOverviewData(true, true);
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [fetchOverviewData]);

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

  // Load local workspace profile, positions, and alerts directly on startup
  useEffect(() => {
    try {
      const guestRaw = localStorage.getItem('finpulse_guest_profile');
      if (guestRaw) {
        const parsed = JSON.parse(guestRaw);
        if (parsed?.name) setAuthUser(parsed);
      }
      const savedPos = localStorage.getItem('finpulse_positions_guest');
      const savedAlerts = localStorage.getItem('finpulse_alerts_guest');
      setPositions(savedPos ? JSON.parse(savedPos) : []);
      setAlerts(savedAlerts ? JSON.parse(savedAlerts) : []);
    } catch {
      setPositions([]);
      setAlerts([]);
    }
  }, []);

  const persistPositions = useCallback((next: PortfolioPosition[]) => {
    try {
      localStorage.setItem('finpulse_positions_guest', JSON.stringify(next));
    } catch {}
  }, []);

  const persistAlerts = useCallback((next: PriceAlert[]) => {
    try {
      localStorage.setItem('finpulse_alerts_guest', JSON.stringify(next));
    } catch {}
  }, []);

  const handleCaptchaVerified = useCallback(() => {
    setCaptchaVerified(true);
  }, []);

  const handleEntranceComplete = useCallback(() => {
    setShowEntrance(false);
  }, []);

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

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];
  const entranceActive = captchaVerified && showEntrance && !prefersReducedMotion;
  const gateOrEntranceActive = !captchaVerified || entranceActive;

  return (
    <>
      <AnimatePresence>
        {!captchaVerified && <CaptchaGate onVerified={handleCaptchaVerified} />}
      </AnimatePresence>

      <AnimatePresence>
        {entranceActive && <DashboardEntrance onComplete={handleEntranceComplete} />}
      </AnimatePresence>

      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
        animate={gateOrEntranceActive ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-[#222222] bg-white/90 obsidian-glass flex items-center justify-between gap-8 print:hidden"
      >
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
      </motion.header>

      {/* Workspace Body: Sidebar + Main Viewport */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar */}
        <motion.aside
          initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
          animate={gateOrEntranceActive ? { opacity: 0, x: -16 } : { opacity: 1, x: 0 }}
          transition={{ duration: 0.48, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-4 print:hidden"
        >
          <div className="space-y-4">
            {/* Profile Box */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="w-full flex items-center gap-2.5 min-w-0 text-left rounded-lg hover:opacity-85 transition-opacity"
                title="View or edit workspace preferences"
              >
                <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/15 text-sky-600 dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                    {authUser ? authUser.name : 'Research Desk'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] truncate">
                    {authUser ? authUser.role : 'Workspace preferences'}
                  </div>
                </div>
              </button>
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
              Jarvis ready · Research mode
            </div>
          </div>
        </motion.aside>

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
        <motion.main
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={gateOrEntranceActive ? { opacity: 0, y: 18 } : { opacity: 1, y: 0 }}
          transition={{ duration: 0.52, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] flex flex-col justify-between"
        >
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

            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-[#8E8E93]">
              {overview && (
                <button
                  type="button"
                  onClick={() => fetchOverviewData(true, false)}
                  disabled={refreshingOverview}
                  title="Refresh live market quotes"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-700 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:border-[#38BDF8]/50 transition-colors whitespace-nowrap shrink-0 tabular-nums"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[#38BDF8] ${refreshingOverview ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {refreshingOverview
                      ? 'Syncing quotes...'
                      : lastSyncedAt
                        ? `Quotes ${lastSyncedAt}`
                        : 'Sync Quotes'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] whitespace-nowrap shrink-0"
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
            <div className="p-6 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/12 text-sm text-rose-700 dark:text-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <span>{loadError || 'Unable to load market intelligence dataset.'}</span>
              <button
                type="button"
                onClick={() => fetchOverviewData(true, false)}
                className="ai-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-lg whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Connection</span>
              </button>
            </div>
          ) : (
            <motion.div
              key={activeModule}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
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
                  onOpenGoogleSheets={() => setActiveModule('sheets')}
                  isDark={isDark}
                />
              )}

              {activeModule === 'sheets' && (
                <GoogleSheetsView
                  overview={overview}
                  positions={positions}
                  onImportPositions={(imported) =>
                    setPositions((prev) => {
                      const now = Date.now();
                      const added: PortfolioPosition[] = imported.map((item, idx) => ({
                        id: `p_${now}_${idx}`,
                        ticker: item.ticker,
                        shares: item.shares,
                        avgCost: item.avgCost,
                      }));
                      const next = [...prev, ...added];
                      persistPositions(next);
                      return next;
                    })
                  }
                  onOpenPortfolio={() => setActiveModule('portfolio')}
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
            </motion.div>
          )}
          </div>

          <footer className="mt-10 pt-4 border-t border-slate-200 dark:border-[#222222] text-xs font-normal text-slate-500 dark:text-[#8E8E93] print:mt-6">
            Market quotes reflect live Yahoo Finance index &amp; equity feeds where available or fallback model series. Verify critical figures with the primary exchange. Educational research only; not investment advice.
          </footer>
        </motion.main>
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
        positionsCount={positions.length}
        alertsCount={alerts.length}
        onUpdateUser={(updated) => setAuthUser(updated)}
      />

      <SystemTelemetryDrawer
        isOpen={telemetryOpen}
        onClose={() => setTelemetryOpen(false)}
        metrics={systemMetrics}
        onRefresh={refreshSystemMetrics}
        refreshing={metricsRefreshing}
      />
    </div>
    </>
  );
}
