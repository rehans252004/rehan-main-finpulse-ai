export type ActiveModule =
  | 'overview'
  | 'markets'
  | 'screener'
  | 'backtest'
  | 'compare'
  | 'sectors'
  | 'risk'
  | 'supply_demand'
  | 'portfolio'
  | 'sheets'
  | 'reports'
  | 'news'
  | 'prop_firms'
  | 'careers';

export type Timeframe = '1M' | '3M' | '6M' | '1Y';

export type AssetClass =
  | 'US Equities'
  | 'Indian Market'
  | 'Crypto'
  | 'Forex'
  | 'Futures';

export type SectorName =
  | 'Technology'
  | 'Communication Services'
  | 'Financials'
  | 'Healthcare'
  | 'Consumer'
  | 'Industrials'
  | 'Energy'
  | 'Materials'
  | 'Utilities'
  | 'Real Estate';

export interface DailyPricePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma20: number | null;
  sma50: number | null;
  rollingVol20: number | null;
  dailyReturn: number;
}

export interface Fundamentals {
  marketCapB: number;
  peRatio: number;
  forwardPe: number;
  roePct: number;
  debtToEquity: number;
  revenueGrowthPct: number;
  profitMarginPct: number;
  dividendYieldPct: number;
  eps: number;
}

export interface RiskMetrics {
  annualizedReturnPct: number;
  annualizedVolPct: number;
  sharpeRatio: number;
  beta: number;
  maxDrawdownPct: number;
  var95Pct: number;
}

export interface StockEquity {
  ticker: string;
  assetClass: AssetClass;
  yahooSymbol?: string;
  tvSymbol?: string;
  exchangePrefix?: string;
  currencySymbol?: string;
  priceDecimals?: number;
  name: string;
  sector: SectorName;
  industry: string;
  description: string;
  currentPrice: number;
  dayChangePct: number;
  weekChangePct: number;
  monthChangePct: number;
  quarterChangePct: number;
  ytdChangePct: number;
  high52w: number;
  low52w: number;
  avgVolumeM: number;
  quoteSource?: 'Live Yahoo Finance' | 'Model Series';
  quoteTimestamp?: string;
  fundamentals: Fundamentals;
  risk: RiskMetrics;
  history: DailyPricePoint[];
}

export interface SectorSummary {
  sector: SectorName;
  stockCount: number;
  totalMarketCapB: number;
  avgDayChangePct: number;
  avgMonthChangePct: number;
  avgQuarterChangePct: number;
  avgYtdChangePct: number;
  avgPeRatio: number;
  avgVolatilityPct: number;
  topPerformer: string;
  topCompanies?: string[];
}

export interface GlobalIndexQuote {
  symbol: string;
  displayCode: string;
  name: string;
  country: string;
  countryCode: string;
  countryIso: string;
  currency: string;
  price: number;
  changePct: number;
  lon: number;
  lat: number;
  labelDx: number;
  labelDy: number;
  isLive: boolean;
}

export interface MarketOverviewPayload {
  asOfDate: string;
  liveQuoteCount: number;
  benchmark: {
    ticker: string;
    name: string;
    currentLevel: number;
    dayChangePct: number;
    ytdChangePct: number;
    annualizedVolPct: number;
    history: DailyPricePoint[];
  };
  equities: StockEquity[];
  sectors: SectorSummary[];
  globalIndices: GlobalIndexQuote[];
}

export interface CorrelationRegimeShift {
  a: string;
  b: string;
  sectorA: SectorName;
  sectorB: SectorName;
  corr5d: number;
  corr30d: number;
  corr252d: number;
  delta: number;
  status: 'Decoupled' | 'Converged' | 'Stable';
  isAnomaly: boolean;
}

export interface VolumeAnomaly {
  ticker: string;
  name: string;
  sector: SectorName;
  latestVolumeM: number;
  avgVolume20M: number;
  volumeRatio: number;
  dayChangePct: number;
  isSpike: boolean;
}

export interface CorrelationMatrixPayload {
  tickers: string[];
  matrix: number[][];
  pairs: {
    a: string;
    b: string;
    correlation: number;
  }[];
  regimeShifts?: CorrelationRegimeShift[];
  volumeAnomalies?: VolumeAnomaly[];
  asOfDate?: string;
}

export interface SupplyDemandZone {
  id: string;
  type: 'Supply' | 'Demand';
  lowPrice: number;
  highPrice: number;
  midpoint: number;
  pivotDate: string;
  touches: number;
  reactionPct: number;
  distancePct: number;
  status: 'Active' | 'Near Test' | 'Broken';
}

export interface PortfolioPosition {
  id: string;
  ticker: string;
  shares: number;
  avgCost: number;
}

export interface PriceAlert {
  id: string;
  ticker: string;
  condition: 'above' | 'below' | 'move_pct';
  threshold: number;
  active: boolean;
  createdAt: string;
}

export type PropAssetCategory =
  | 'Forex & Currencies'
  | 'Crypto'
  | 'Futures & FX Futures'
  | 'Indian Markets (NSE/BSE)'
  | 'Equities & Multi-Asset';

export interface PropFirm {
  id: string;
  name: string;
  assetFocus: PropAssetCategory;
  markets: string[];
  evaluationModel: '1-Step' | '2-Step' | 'Direct / Institutional';
  maxAllocationUsd: number;
  accountTiers: number[];
  profitSplit: string;
  profitSplitPct: number;
  profitTargetPct: number;
  maxDrawdownPct: number;
  dailyLossLimitPct: number;
  minTradingDays: number;
  feeRange: string;
  payoutCadence: string;
  bestFor: string;
  highlights: string[];
  websiteUrl: string;
  rulesUrl: string;
  currencyUnit?: 'USD' | 'INR';
  trustpilotRating?: number;
  trustpilotReviews?: string;
  trustpilotLabel?: string;
  trustpilotUrl?: string;
}

export interface MarketNewsItem {
  id: string;
  symbol: string;
  headline: string;
  source: string;
  publishedAt: string;
  category: 'Macro' | 'Earnings' | 'Sector' | 'Technology' | 'Policy';
  sentiment: 'Positive' | 'Neutral' | 'Cautious';
  summary: string;
  url?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'Student' | 'Researcher' | 'Analyst';
  organization?: string;
  primaryMarketFocus?: string;
  currencyPreference?: 'USD' | 'INR' | 'EUR';
  bio?: string;
  updatedAt?: string;
}

export interface SystemMetrics {
  cache_hit_rate: number;
  deduplicated_articles: number;
  duplicate_news_filtered_pct: number;
  api_calls_saved: number;
  rate_limit_429_avoided: number;
  live_symbols_count: number;
  avg_latency_ms: number;
  cache_entries: number;
  news_raw_count: number;
  news_unique_count: number;
  uptime_sec: number;
  last_updated_iso: string;
}

export interface ReportAuditTrail {
  integrityHash: string;
  hashAlgorithm: 'SHA-256';
  snapshotTimestamp: string;
  dataProviders: {
    ticker: string;
    source: string;
    timestamp: string;
  }[];
  jarvisQueryTrace: string[];
  verificationMode: 'Deterministic Snapshot' | 'Grounded AI + SHA-256';
}

export interface GeneratedReport {
  id: string;
  ticker: string;
  companyName: string;
  compareTicker?: string;
  focus: 'equity_brief' | 'risk_memo' | 'sector_note';
  generatedAt: string;
  headline: string;
  executiveSummary: string;
  valuationAnalysis: string;
  riskAndVolatilityAssessment: string;
  catalystsAndOutlook: string[];
  keyTakeaways: string[];
  methodologyNote: string;
  auditTrail?: ReportAuditTrail;
  groundedSnapshot?: Record<string, unknown>;
}

export type CareerRegion =
  | 'North America'
  | 'Europe & UK'
  | 'India'
  | 'APAC'
  | 'Global / Remote';

export interface CareerOpportunity {
  id: string;
  title: string;
  firm: string;
  domain:
    | 'Investment Banking'
    | 'Quantitative Research'
    | 'Asset Management'
    | 'Equity Research'
    | 'Corporate Finance'
    | 'FinTech Analytics'
    | 'Trading & Markets';
  roleType: 'Internship' | 'Analyst' | 'Associate';
  location: string;
  region: CareerRegion;
  workMode: 'On-site' | 'Hybrid' | 'Remote';
  compensation: string;
  experienceLevel: string;
  postedAgo: string;
  deadline: string;
  summary: string;
  responsibilities: string[];
  technicalSkills: string[];
  recommendedMetrics: string[];
  applyUrl: string;
  companyWebsite: string;
  sourceBoard: string;
  isLive: boolean;
  publishedTimestamp?: number;
}

export interface CareerFeedStats {
  totalRoles: number;
  liveRoles: number;
  firmsCount: number;
  internshipCount: number;
  remoteCount: number;
  sourcesActive: string[];
  availableFirms: { firm: string; count: number }[];
  regionBreakdown: Record<CareerRegion, number>;
}

export interface CareerPortal {
  name: string;
  category: string;
  region: CareerRegion | 'Global';
  url: string;
  description: string;
}

export interface CareerPrepBrief {
  roleId: string;
  readinessOverview: string;
  technicalTopics: string[];
  sampleInterviewQuestions: string[];
  studyPlanSteps: string[];
}

export interface AssistantAction {
  type:
    | 'none'
    | 'navigate'
    | 'inspect_stock'
    | 'compare_stocks'
    | 'filter_sector'
    | 'analyze_risk'
    | 'inspect_supply_demand'
    | 'open_portfolio'
    | 'open_news'
    | 'open_prop_firms'
    | 'open_screener'
    | 'run_backtest'
    | 'generate_report'
    | 'filter_careers';
  targetModule?: ActiveModule;
  tickers?: string[];
  sector?: SectorName | 'All';
  reportFocus?: 'equity_brief' | 'risk_memo' | 'sector_note';
  roleType?: 'All' | 'Internship' | 'Analyst' | 'Associate';
  careerQuery?: string;
}

export interface AssistantCommandResponse {
  reply: string;
  spokenSummary: string;
  suggestedFollowUps: string[];
  action: AssistantAction;
}
