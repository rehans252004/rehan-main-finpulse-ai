import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  Search,
  FileText,
  GitCompare,
  RefreshCw,
} from 'lucide-react';
import type {
  AssetClass,
  MarketOverviewPayload,
  SectorName,
  StockEquity,
  Timeframe,
} from '../types/finance';
import { ChartCanvas } from './ChartCanvas';
import { TradingViewChart } from './TradingViewChart';
import { safeFetchJson } from '../utils/safeFetch';

interface MarketAnalysisViewProps {
  overview: MarketOverviewPayload;
  selectedTicker: string;
  onSelectTicker: (ticker: string) => void;
  onCompareTicker: (ticker: string) => void;
  onOpenReport: (ticker: string) => void;
  isDark: boolean;
}

const TIMEFRAME_DAYS: Record<Timeframe, number> = {
  '1M': 22,
  '3M': 64,
  '6M': 126,
  '1Y': 252,
};

function formatAssetPrice(val: number, stock: StockEquity): string {
  const sym = stock.currencySymbol ?? '$';
  const dec = stock.priceDecimals ?? 2;
  return `${sym}${val.toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}`;
}

export function MarketAnalysisView({
  overview,
  selectedTicker,
  onSelectTicker,
  onCompareTicker,
  onOpenReport,
  isDark,
}: MarketAnalysisViewProps) {
  const [chartMode, setChartMode] = useState<'tradingview' | 'chartjs'>('tradingview');
  const [timeframe, setTimeframe] = useState<Timeframe>('6M');
  const [showSma20, setShowSma20] = useState(true);
  const [showSma50, setShowSma50] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [assetFilter, setAssetFilter] = useState<AssetClass | 'All'>('All');
  const [sectorFilter, setSectorFilter] = useState<SectorName | 'All'>('All');
  const [globalResults, setGlobalResults] = useState<
    Array<{
      symbol: string;
      name: string;
      quoteType: string;
      exchange: string;
      assetClass: AssetClass;
    }>
  >([]);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
  const [dynamicStock, setDynamicStock] = useState<StockEquity | null>(null);
  const [loadingInstrument, setLoadingInstrument] = useState(false);

  const [liveOverride, setLiveOverride] = useState<{
    symbol: string;
    price: number;
    changePct: number;
    quoteSource: string;
    quoteTimestamp: string;
  } | null>(null);
  const [refreshingQuote, setRefreshingQuote] = useState(false);

  const activeStock: StockEquity = useMemo(() => {
    const matched = overview.equities.find((e) => e.ticker === selectedTicker);
    if (matched) return matched;
    if (dynamicStock && dynamicStock.ticker === selectedTicker) return dynamicStock;
    return overview.equities[0];
  }, [overview.equities, selectedTicker, dynamicStock]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setGlobalResults([]);
      setSearchingGlobal(false);
      return;
    }
    let active = true;
    setSearchingGlobal(true);
    const timer = setTimeout(async () => {
      try {
        const res = await safeFetchJson<{
          results?: Array<{
            symbol: string;
            name: string;
            quoteType: string;
            exchange: string;
            assetClass: AssetClass;
          }>;
        }>(`/api/market/search?q=${encodeURIComponent(q)}`);
        if (res.ok && active && res.data) {
          setGlobalResults(Array.isArray(res.data.results) ? res.data.results : []);
        }
      } catch {
        if (active) setGlobalResults([]);
      } finally {
        if (active) setSearchingGlobal(false);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleLoadGlobalSymbol = async (sym: string) => {
    const local = overview.equities.find(
      (e) => e.ticker.toUpperCase() === sym.toUpperCase() || e.yahooSymbol?.toUpperCase() === sym.toUpperCase()
    );
    if (local) {
      onSelectTicker(local.ticker);
      return;
    }
    setLoadingInstrument(true);
    try {
      const res = await safeFetchJson<{ instrument?: StockEquity }>(
        `/api/market/instrument?symbol=${encodeURIComponent(sym)}`
      );
      if (res.ok && res.data?.instrument) {
        setDynamicStock(res.data.instrument);
        onSelectTicker(res.data.instrument.ticker);
      }
    } finally {
      setLoadingInstrument(false);
    }
  };

  const refreshLiveQuote = async (symbol = activeStock.ticker) => {
    setRefreshingQuote(true);
    try {
      const res = await safeFetchJson<{
        symbol: string;
        price: number;
        changePct: number;
        quoteSource: string;
        quoteTimestamp: string;
      }>(`/api/market/live-quote?symbol=${encodeURIComponent(symbol)}`);
      if (res.ok && res.data) {
        setLiveOverride(res.data);
      }
    } finally {
      setRefreshingQuote(false);
    }
  };

  useEffect(() => {
    setLiveOverride(null);
    refreshLiveQuote(activeStock.ticker);
  }, [activeStock.ticker]);

  const displayPrice =
    liveOverride && liveOverride.symbol === activeStock.ticker
      ? liveOverride.price
      : activeStock.currentPrice;
  const displayDayPct =
    liveOverride && liveOverride.symbol === activeStock.ticker
      ? liveOverride.changePct
      : activeStock.dayChangePct;
  const displaySource =
    liveOverride && liveOverride.symbol === activeStock.ticker
      ? liveOverride.quoteSource
      : activeStock.quoteSource ?? 'Model Series';

  const slicedHistory = useMemo(() => {
    const count = TIMEFRAME_DAYS[timeframe];
    return activeStock.history.slice(-count);
  }, [activeStock.history, timeframe]);

  const filteredEquities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return overview.equities.filter((eq) => {
      if (assetFilter !== 'All' && eq.assetClass !== assetFilter) return false;
      if (sectorFilter !== 'All' && eq.sector !== sectorFilter) return false;
      if (!q) return true;
      return (
        eq.ticker.toLowerCase().includes(q) ||
        (eq.yahooSymbol && eq.yahooSymbol.toLowerCase().includes(q)) ||
        (eq.tvSymbol && eq.tvSymbol.toLowerCase().includes(q)) ||
        eq.name.toLowerCase().includes(q) ||
        eq.sector.toLowerCase().includes(q) ||
        eq.industry.toLowerCase().includes(q) ||
        eq.assetClass.toLowerCase().includes(q)
      );
    });
  }, [overview.equities, searchQuery, assetFilter, sectorFilter]);

  const priceChartConfig = useMemo(() => {
    const labels = slicedHistory.map((p) => p.date.slice(5));
    const datasets = [
      {
        label: `${activeStock.ticker} Close`,
        data: slicedHistory.map((p) => p.close),
        borderColor: isDark ? '#10b981' : '#059669',
        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.10)' : 'rgba(5, 150, 105, 0.08)',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.2,
        fill: true,
      },
    ];

    if (showSma20) {
      datasets.push({
        label: 'SMA 20',
        data: slicedHistory.map((p) => p.sma20 ?? p.close),
        borderColor: '#f59e0b',
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        tension: 0.2,
        fill: false,
      });
    }

    if (showSma50) {
      datasets.push({
        label: 'SMA 50',
        data: slicedHistory.map((p) => p.sma50 ?? p.close),
        borderColor: '#38bdf8',
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        tension: 0.2,
        fill: false,
      });
    }

    const dec = activeStock.priceDecimals ?? 2;
    const sym = activeStock.currencySymbol ?? '$';

    return {
      type: 'line' as const,
      data: { labels, datasets },
      options: {
        interaction: { mode: 'index' as const, intersect: false },
        plugins: {
          legend: { position: 'top' as const, align: 'end' as const },
        },
        scales: {
          x: {
            ticks: { maxTicksLimit: 8 },
            grid: { display: false },
          },
          y: {
            position: 'right' as const,
            ticks: {
              callback: (val: string | number) =>
                `${sym}${Number(val).toFixed(dec >= 4 ? Math.min(dec, 6) : activeStock.currentPrice < 20 ? 2 : 0)}`,
            },
          },
        },
      },
    };
  }, [slicedHistory, activeStock, showSma20, showSma50, isDark]);

  const volumeChartConfig = useMemo(() => {
    const labels = slicedHistory.map((p) => p.date.slice(5));
    return {
      type: 'bar' as const,
      data: {
        labels,
        datasets: [
          {
            label: 'Volume (M)',
            data: slicedHistory.map((p) => p.volume),
            backgroundColor: slicedHistory.map((p) =>
              p.dailyReturn >= 0
                ? 'rgba(16, 185, 129, 0.55)'
                : 'rgba(244, 63, 94, 0.55)'
            ),
            borderRadius: 2,
          },
        ],
      },
      options: {
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            ticks: { maxTicksLimit: 8 },
            grid: { display: false },
          },
          y: {
            position: 'right' as const,
            ticks: {
              callback: (val: string | number) => `${Number(val).toFixed(0)}M`,
            },
          },
        },
      },
    };
  }, [slicedHistory]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Active Asset Workspace */}
        <div className="xl:col-span-8 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-[#222222] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                <span className="font-medium text-[#38BDF8]">
                  {activeStock.assetClass}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeStock.industry}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{displaySource}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                  {activeStock.name} ({activeStock.ticker})
                </h2>
                <span className="font-mono text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {formatAssetPrice(displayPrice, activeStock)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 font-mono text-sm font-medium tabular-nums ${
                    displayDayPct >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {displayDayPct >= 0 ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4" />
                  )}
                  {displayDayPct >= 0 ? '+' : ''}
                  {displayDayPct.toFixed(2)}% (1D)
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8] max-w-2xl">
                {activeStock.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(
                  activeStock.tvSymbol ||
                    `${activeStock.exchangePrefix || 'NASDAQ'}:${activeStock.ticker}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-sky-700 dark:text-[#38BDF8] hover:bg-[#38BDF8]/20 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Direct TradingView</span>
              </a>
              <button
                type="button"
                onClick={() => refreshLiveQuote()}
                disabled={refreshingQuote}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshingQuote ? 'animate-spin' : ''}`}
                />
                Refresh Quote
              </button>
              <button
                type="button"
                onClick={() => onCompareTicker(activeStock.ticker)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0"
              >
                <GitCompare className="w-3.5 h-3.5" />
                Compare
              </button>
              <button
                type="button"
                onClick={() => onOpenReport(activeStock.ticker)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg ai-cta whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                AI Brief
              </button>
            </div>
          </div>

          {/* Chart Mode & Controls Toolbar */}
          <div className="px-5 sm:px-6 py-3 border-b border-slate-200 dark:border-[#222222] flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#000000]">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#0A0A0A] border border-transparent dark:border-[#222222] rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('tradingview')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'tradingview'
                    ? 'ai-cta'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                TradingView Live Chart
              </button>
              <button
                type="button"
                onClick={() => setChartMode('chartjs')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'chartjs'
                    ? 'ai-cta'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                Quantitative Chart.js
              </button>
            </div>

            {chartMode === 'chartjs' && (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#0A0A0A] rounded-lg">
                  {(['1M', '3M', '6M', '1Y'] as Timeframe[]).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        timeframe === tf
                          ? 'bg-white dark:bg-[#171717] text-slate-900 dark:text-[#F8FAFC]'
                          : 'text-slate-600 dark:text-[#94A3B8]'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-[#94A3B8] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showSma20}
                    onChange={(e) => setShowSma20(e.target.checked)}
                    className="rounded border-slate-300 accent-amber-500"
                  />
                  <span>SMA 20</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-[#94A3B8] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showSma50}
                    onChange={(e) => setShowSma50(e.target.checked)}
                    className="rounded border-slate-300 accent-[#38BDF8]"
                  />
                  <span>SMA 50</span>
                </label>
              </div>
            )}
          </div>

          {/* Chart Body */}
          <div className="p-5 sm:p-6">
            {chartMode === 'tradingview' ? (
              <TradingViewChart
                symbol={activeStock.ticker}
                tvSymbol={activeStock.tvSymbol}
                exchangePrefix={activeStock.exchangePrefix}
                history={activeStock.history}
                isDark={isDark}
              />
            ) : (
              <div className="space-y-5">
                <ChartCanvas
                  config={priceChartConfig}
                  isDark={isDark}
                  heightClass="h-72"
                  ariaLabel={`${activeStock.ticker} price and moving average chart`}
                />
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                    Daily Trading Volume (Millions)
                  </div>
                  <ChartCanvas
                    config={volumeChartConfig}
                    isDark={isDark}
                    heightClass="h-28"
                    ariaLabel={`${activeStock.ticker} daily volume bar chart`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Quantitative & Market Indicators Grid */}
          <div className="border-t border-slate-200 dark:border-[#222222] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#222222]">
            <div className="p-4 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                Valuation / Profile
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">Trailing P/E</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.fundamentals.peRatio > 0
                    ? `${activeStock.fundamentals.peRatio.toFixed(1)}x`
                    : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">Forward P/E</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.fundamentals.forwardPe > 0
                    ? `${activeStock.fundamentals.forwardPe.toFixed(1)}x`
                    : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">Market Cap</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.fundamentals.marketCapB > 0
                    ? `$${activeStock.fundamentals.marketCapB.toLocaleString('en-US')}B`
                    : activeStock.assetClass}
                </span>
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                Performance
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">1M Change</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.monthChangePct >= 0 ? '+' : ''}
                  {activeStock.monthChangePct.toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">3M Change</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.quarterChangePct >= 0 ? '+' : ''}
                  {activeStock.quarterChangePct.toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">1Y Return</span>
                <span
                  className={`font-mono font-medium tabular-nums ${
                    activeStock.ytdChangePct >= 0
                      ? 'text-[#10B981]'
                      : 'text-[#F43F5E]'
                  }`}
                >
                  {activeStock.ytdChangePct >= 0 ? '+' : ''}
                  {activeStock.ytdChangePct.toFixed(2)}%
                </span>
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                Risk &amp; Volatility
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">Annual Vol</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.risk.annualizedVolPct.toFixed(2)}%
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">Sharpe Ratio</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.risk.sharpeRatio.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">Beta (SPX)</span>
                <span className="font-mono font-medium tabular-nums">
                  {activeStock.risk.beta.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                52-Week Range
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">52W High</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatAssetPrice(activeStock.high52w, activeStock)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">52W Low</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatAssetPrice(activeStock.low52w, activeStock)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500 dark:text-[#94A3B8]">95% Daily VaR</span>
                <span className="font-mono font-medium text-[#F59E0B] tabular-nums">
                  -{activeStock.risk.var95Pct.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 cols: Multi-Market Coverage Watchlist */}
        <div className="xl:col-span-4 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-[#222222] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Global Asset Coverage
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-[#8E8E93] tabular-nums">
                {filteredEquities.length} of {overview.equities.length}
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ANY stock, crypto, forex worldwide (e.g. UBER, SHIB-USD)..."
                aria-label="Filter or search global assets"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                ['All', 'US Equities', 'Indian Market', 'Crypto', 'Forex', 'Futures'] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAssetFilter(cat)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    assetFilter === cat
                      ? 'ai-cta'
                      : 'text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value as SectorName | 'All')}
              aria-label="Filter assets by sector"
              className="w-full px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-800 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value="All">All Sectors ({overview.sectors.length})</option>
              {overview.sectors.map((s) => (
                <option key={s.sector} value={s.sector}>
                  {s.sector} ({s.stockCount} stocks)
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-[#222222] max-h-[650px] overflow-y-auto">
            {searchQuery.trim().length >= 2 && (searchingGlobal || globalResults.length > 0) && (
              <div className="bg-sky-50/40 dark:bg-[#000000]/80 border-b border-slate-200 dark:border-[#222222]">
                <div className="px-4 py-2 text-[11px] font-semibold text-[#38BDF8] flex items-center justify-between">
                  <span>Global Yahoo Finance Search</span>
                  <span>{searchingGlobal || loadingInstrument ? 'Loading...' : `${globalResults.length} found`}</span>
                </div>
                {globalResults.map((item) => (
                  <button
                    key={item.symbol}
                    type="button"
                    disabled={loadingInstrument}
                    onClick={() => handleLoadGlobalSymbol(item.symbol)}
                    className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-sky-100/50 dark:hover:bg-[#171717] transition-colors border-t border-slate-200/60 dark:border-[#222222]/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                          {item.symbol}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                        {item.assetClass} · {item.exchange}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-[#38BDF8] shrink-0">
                      Load Live
                    </span>
                  </button>
                ))}
              </div>
            )}

            {filteredEquities.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
                No preloaded instruments match your filter. Try typing a global symbol above (e.g. UBER, TSM, BTC-USD, GBPJPY=X).
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setAssetFilter('All');
                      setSectorFilter('All');
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
                  >
                    Reset Filters
                  </button>
                </div>
              </div>
            ) : (
              filteredEquities.map((eq) => {
                const isSelected = eq.ticker === activeStock.ticker;
                const tvTarget =
                  eq.tvSymbol || `${eq.exchangePrefix || 'NASDAQ'}:${eq.ticker}`;
                return (
                  <div
                    key={eq.ticker}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-[#171717] border-l-2 border-l-[#38BDF8]'
                        : 'hover:bg-slate-50 dark:hover:bg-[#171717]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTicker(eq.ticker)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          {eq.ticker}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                          {eq.name}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-[#8E8E93]">
                        {eq.assetClass} · {eq.quoteSource === 'Live Yahoo Finance' ? 'Live' : 'Model'}
                      </div>
                    </button>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {eq.assetClass === 'Futures' && (
                        <a
                          href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvTarget)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${tvTarget} directly on TradingView`}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono font-semibold rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-sky-700 dark:text-[#38BDF8] hover:bg-[#38BDF8]/20"
                        >
                          <span>TV</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectTicker(eq.ticker)}
                        className="text-right"
                      >
                        <div className="font-mono text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {formatAssetPrice(eq.currentPrice, eq)}
                        </div>
                        <div
                          className={`font-mono text-xs tabular-nums ${
                            eq.dayChangePct >= 0
                              ? 'text-[#10B981]'
                              : 'text-[#F43F5E]'
                          }`}
                        >
                          {eq.dayChangePct >= 0 ? '+' : ''}
                          {eq.dayChangePct.toFixed(2)}%
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
