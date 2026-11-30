import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, BarChart3, GitCompare, Search, Star, TrendingUp } from 'lucide-react';
import type { AssetClass, MarketOverviewPayload, StockEquity } from '../types/finance';

interface ScreenerViewProps {
  overview: MarketOverviewPayload;
  onInspectStock: (ticker: string) => void;
  onBacktestStock: (ticker: string) => void;
  onCompareStock: (ticker: string) => void;
}

type SignalFilter = 'All' | 'Bullish Trend' | 'Pullback' | 'Bearish Trend';
type SortField = 'dayChangePct' | 'monthChangePct' | 'ytdChangePct' | 'sharpe' | 'vol' | 'pe';

const WATCHLIST_KEY = 'finpulse_watchlist_v1';

function getTechnicalSignal(eq: StockEquity): 'Bullish Trend' | 'Pullback' | 'Bearish Trend' {
  const last = eq.history[eq.history.length - 1];
  if (!last || last.sma20 === null || last.sma50 === null) {
    return eq.monthChangePct >= 0 ? 'Bullish Trend' : 'Bearish Trend';
  }
  if (eq.currentPrice > last.sma20 && last.sma20 >= last.sma50) {
    return 'Bullish Trend';
  }
  if (eq.currentPrice < last.sma20 && eq.currentPrice >= last.sma50 * 0.97) {
    return 'Pullback';
  }
  return 'Bearish Trend';
}

function formatPrice(eq: StockEquity): string {
  const sym = eq.currencySymbol ?? '$';
  const dec = eq.priceDecimals ?? 2;
  return `${sym}${eq.currentPrice.toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}`;
}

export function ScreenerView({
  overview,
  onInspectStock,
  onBacktestStock,
  onCompareStock,
}: ScreenerViewProps) {
  const [query, setQuery] = useState('');
  const [assetClass, setAssetClass] = useState<'All' | AssetClass>('All');
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('All');
  const [maxVolPct, setMaxVolPct] = useState<number>(85);
  const [minSharpe, setMinSharpe] = useState<number>(-1.0);
  const [watchlistOnly, setWatchlistOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortField>('sharpe');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WATCHLIST_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return ['NVDA', 'RELIANCE', 'BTCUSD', 'EURUSD', 'ES1!'];
  });

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
    } catch {
      // ignore storage errors
    }
  }, [watchlist]);

  const toggleWatchlist = (ticker: string) => {
    setWatchlist((prev) =>
      prev.includes(ticker) ? prev.filter((t) => t !== ticker) : [...prev, ticker]
    );
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = overview.equities.filter((eq) => {
      if (assetClass !== 'All' && eq.assetClass !== assetClass) return false;
      if (watchlistOnly && !watchlist.includes(eq.ticker)) return false;
      if (eq.risk.annualizedVolPct > maxVolPct) return false;
      if (eq.risk.sharpeRatio < minSharpe) return false;
      if (signalFilter !== 'All' && getTechnicalSignal(eq) !== signalFilter) return false;
      if (q) {
        const hay = `${eq.ticker} ${eq.name} ${eq.industry} ${eq.assetClass}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const getVal = (e: StockEquity) => {
      switch (sortBy) {
        case 'dayChangePct':
          return e.dayChangePct;
        case 'monthChangePct':
          return e.monthChangePct;
        case 'ytdChangePct':
          return e.ytdChangePct;
        case 'sharpe':
          return e.risk.sharpeRatio;
        case 'vol':
          return e.risk.annualizedVolPct;
        case 'pe':
          return e.fundamentals.peRatio;
      }
    };

    return [...list].sort((a, b) => {
      const diff = getVal(a) - getVal(b);
      return sortAsc ? diff : -diff;
    });
  }, [
    overview.equities,
    query,
    assetClass,
    watchlistOnly,
    watchlist,
    maxVolPct,
    minSharpe,
    signalFilter,
    sortBy,
    sortAsc,
  ]);

  const summary = useMemo(() => {
    const bullishCount = filtered.filter((e) => getTechnicalSignal(e) === 'Bullish Trend').length;
    const avgSharpe =
      filtered.reduce((s, e) => s + e.risk.sharpeRatio, 0) / Math.max(1, filtered.length);
    return { bullishCount, avgSharpe };
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* Screener Header & Quantitative Filters */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Multi-Asset Quantitative Screener &amp; Watchlist
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
              Filter US Equities, Indian NSE stocks, Crypto, Forex, and Futures by SMA trend regime, volatility ceiling, and Sharpe efficiency.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-slate-600 dark:text-[#94A3B8] tabular-nums">
            <span>{filtered.length} matching</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#10B981]">
              {summary.bullishCount} bullish trend
            </span>
            <span aria-hidden="true">·</span>
            <span>Avg Sharpe {summary.avgSharpe.toFixed(2)}</span>
          </div>
        </div>

        {/* Asset Class Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              ['All', 'US Equities', 'Indian Market', 'Crypto', 'Forex', 'Futures'] as const
            ).map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setAssetClass(cls)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  assetClass === cls
                    ? 'border-transparent ai-cta'
                    : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setWatchlistOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              watchlistOnly
                ? 'border-amber-500/60 bg-amber-500/15 text-[#F59E0B]'
                : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${watchlistOnly ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>Saved Watchlist ({watchlist.length})</span>
          </button>
        </div>

        {/* Search & Quantitative Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2 border-t border-slate-200 dark:border-[#222222]">
          <div className="relative">
            <label
              htmlFor="screener-search"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
            >
              Search Instrument
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="screener-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="NVDA, RELIANCE, EURUSD..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="screener-signal"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
            >
              Technical Regime
            </label>
            <select
              id="screener-signal"
              value={signalFilter}
              onChange={(e) => setSignalFilter(e.target.value as SignalFilter)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value="All">All Technical Regimes</option>
              <option value="Bullish Trend">Bullish Trend (Price &gt; SMA20 &ge; SMA50)</option>
              <option value="Pullback">Pullback Near SMA50 Support</option>
              <option value="Bearish Trend">Bearish / Below Moving Averages</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="screener-vol"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Max Annualized Vol: <span className="font-mono">{maxVolPct}%</span>
            </label>
            <input
              id="screener-vol"
              type="range"
              min={8}
              max={85}
              step={2}
              value={maxVolPct}
              onChange={(e) => setMaxVolPct(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
          </div>

          <div>
            <label
              htmlFor="screener-sharpe"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Minimum Sharpe Ratio: <span className="font-mono">{minSharpe.toFixed(1)}</span>
            </label>
            <input
              id="screener-sharpe"
              type="range"
              min={-1}
              max={2.0}
              step={0.1}
              value={minSharpe}
              onChange={(e) => setMinSharpe(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
          </div>
        </div>
      </section>

      {/* Screener Table */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
              No instruments match the active screener thresholds
            </div>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Widen your volatility ceiling or lower the minimum Sharpe threshold to inspect more securities.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setAssetClass('All');
                setSignalFilter('All');
                setMaxVolPct(85);
                setMinSharpe(-1);
                setWatchlistOnly(false);
              }}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              Reset Screener Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                  <th className="py-3 px-4 w-10">Watch</th>
                  <th className="py-3 px-4">Instrument</th>
                  <th className="py-3 px-4">Market</th>
                  <th className="py-3 px-4 text-right">Spot Price</th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('dayChangePct')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                    >
                      1D <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('monthChangePct')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                    >
                      1M <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('ytdChangePct')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                    >
                      1Y <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('sharpe')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                    >
                      Sharpe <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('vol')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                    >
                      Vol <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Regime</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                {filtered.map((eq) => {
                  const isSaved = watchlist.includes(eq.ticker);
                  const signal = getTechnicalSignal(eq);
                  return (
                    <tr
                      key={eq.ticker}
                      className="hover:bg-slate-50 dark:hover:bg-[#171717]/60 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(eq.ticker)}
                          aria-label={`Toggle watchlist for ${eq.ticker}`}
                          className="p-1 text-slate-400 hover:text-amber-400"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              isSaved ? 'fill-amber-400 text-amber-400' : ''
                            }`}
                          />
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          {eq.ticker}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate max-w-[165px]">
                          {eq.name}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">
                        {eq.assetClass}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                        {formatPrice(eq)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          eq.dayChangePct >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F43F5E]'
                        }`}
                      >
                        {eq.dayChangePct >= 0 ? '+' : ''}
                        {eq.dayChangePct.toFixed(2)}%
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          eq.monthChangePct >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F43F5E]'
                        }`}
                      >
                        {eq.monthChangePct >= 0 ? '+' : ''}
                        {eq.monthChangePct.toFixed(2)}%
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          eq.ytdChangePct >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F43F5E]'
                        }`}
                      >
                        {eq.ytdChangePct >= 0 ? '+' : ''}
                        {eq.ytdChangePct.toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-[#F8FAFC]">
                        {eq.risk.sharpeRatio.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-[#94A3B8]">
                        {eq.risk.annualizedVolPct.toFixed(1)}%
                      </td>
                      <td
                        className={`py-3 px-4 font-medium whitespace-nowrap ${
                          signal === 'Bullish Trend'
                            ? 'text-[#10B981]'
                            : signal === 'Pullback'
                              ? 'text-[#F59E0B]'
                              : 'text-[#F43F5E]'
                        }`}
                      >
                        {signal}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectStock(eq.ticker)}
                            title="Open in Market Explorer & TradingView"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
                          >
                            <BarChart3 className="w-3 h-3" />
                            <span>Chart</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onBacktestStock(eq.ticker)}
                            title="Run 252-day Strategy Backtest"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/15 text-[#38BDF8] border border-sky-500/30 hover:bg-sky-500/25"
                          >
                            <TrendingUp className="w-3 h-3" />
                            <span>Backtest</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onCompareStock(eq.ticker)}
                            title="Add to Company Comparison"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]"
                          >
                            <GitCompare className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
