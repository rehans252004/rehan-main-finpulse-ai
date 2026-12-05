import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, FileSpreadsheet, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type {
  MarketOverviewPayload,
  PortfolioPosition,
  PriceAlert,
} from '../types/finance';
import { ChartCanvas } from './ChartCanvas';
import { safeFetchJson } from '../utils/safeFetch';

interface PortfolioAlertsViewProps {
  overview: MarketOverviewPayload;
  positions: PortfolioPosition[];
  onAddPosition: (pos: Omit<PortfolioPosition, 'id'>) => void;
  onRemovePosition: (id: string) => void;
  alerts: PriceAlert[];
  onAddAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'active'>) => void;
  onToggleAlert: (id: string) => void;
  onRemoveAlert: (id: string) => void;
  onOpenGoogleSheets?: () => void;
  isDark: boolean;
}

interface LiveQuoteOverlay {
  price: number;
  changePct: number;
  quoteSource: 'Live Yahoo Finance' | 'Model Series';
  quoteTimestamp: string;
}

const ALLOC_COLORS = ['#38BDF8', '#818CF8', '#10B981', '#F59E0B', '#F43F5E', '#64748B'];

export function PortfolioAlertsView({
  overview,
  positions,
  onAddPosition,
  onRemovePosition,
  alerts,
  onAddAlert,
  onToggleAlert,
  onRemoveAlert,
  onOpenGoogleSheets,
  isDark,
}: PortfolioAlertsViewProps) {
  const defaultEq = overview.equities[0];
  const [posTicker, setPosTicker] = useState(defaultEq?.ticker ?? 'NVDA');
  const [posShares, setPosShares] = useState('10');
  const [posCost, setPosCost] = useState(
    defaultEq ? defaultEq.currentPrice.toFixed(defaultEq.priceDecimals ?? 2) : ''
  );

  const [alertTicker, setAlertTicker] = useState(defaultEq?.ticker ?? 'AAPL');
  const [alertCondition, setAlertCondition] = useState<'above' | 'below' | 'move_pct'>('above');
  const [alertThreshold, setAlertThreshold] = useState(
    defaultEq ? defaultEq.currentPrice.toFixed(defaultEq.priceDecimals ?? 2) : ''
  );

  const [liveOverrides, setLiveOverrides] = useState<Record<string, LiveQuoteOverlay>>({});
  const [syncingQuotes, setSyncingQuotes] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const equityMap = useMemo(() => {
    const map = new Map(overview.equities.map((e) => [e.ticker, e]));
    for (const [sym, ov] of Object.entries(liveOverrides)) {
      const existing = map.get(sym);
      if (existing) {
        map.set(sym, {
          ...existing,
          currentPrice: ov.price,
          dayChangePct: ov.changePct,
          quoteSource: ov.quoteSource,
          quoteTimestamp: ov.quoteTimestamp,
        });
      }
    }
    return map;
  }, [overview.equities, liveOverrides]);

  const watchedSymbols = useMemo(() => {
    const set = new Set<string>();
    for (const p of positions) set.add(p.ticker);
    for (const a of alerts) set.add(a.ticker);
    if (posTicker) set.add(posTicker);
    if (alertTicker) set.add(alertTicker);
    return Array.from(set);
  }, [positions, alerts, posTicker, alertTicker]);

  const syncLiveQuotes = useCallback(async () => {
    if (watchedSymbols.length === 0) return;
    setSyncingQuotes(true);
    try {
      const results = await Promise.all(
        watchedSymbols.map(async (sym) => {
          const res = await safeFetchJson<{
            price?: number;
            changePct?: number;
            quoteSource?: string;
            quoteTimestamp?: string;
          }>(`/api/market/live-quote?symbol=${encodeURIComponent(sym)}`);
          if (!res.ok || !res.data) return null;
          const data = res.data;
          if (typeof data.price === 'number') {
            return {
              sym,
              overlay: {
                price: data.price,
                changePct: typeof data.changePct === 'number' ? data.changePct : 0,
                quoteSource:
                  data.quoteSource === 'Model Series' ? 'Model Series' : 'Live Yahoo Finance',
                quoteTimestamp: data.quoteTimestamp || new Date().toISOString(),
              } satisfies LiveQuoteOverlay,
            };
          }
          return null;
        })
      );
      const next: Record<string, LiveQuoteOverlay> = {};
      for (const item of results) {
        if (item) next[item.sym] = item.overlay;
      }
      if (Object.keys(next).length > 0) {
        setLiveOverrides((prev) => ({ ...prev, ...next }));
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }
    } finally {
      setSyncingQuotes(false);
    }
  }, [watchedSymbols]);

  useEffect(() => {
    syncLiveQuotes();
    const timer = window.setInterval(syncLiveQuotes, 30_000);
    return () => window.clearInterval(timer);
  }, [syncLiveQuotes]);

  const portfolioSummary = useMemo(() => {
    let totalValue = 0;
    let totalCost = 0;
    let weightedBeta = 0;
    let weightedVol = 0;

    const enriched = positions
      .map((p) => {
        const eq = equityMap.get(p.ticker);
        if (!eq) return null;
        const marketValue = eq.currentPrice * p.shares;
        const costBasis = p.avgCost * p.shares;
        const pnl = marketValue - costBasis;
        const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
        totalValue += marketValue;
        totalCost += costBasis;
        return { ...p, eq, marketValue, costBasis, pnl, pnlPct };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    for (const item of enriched) {
      const w = totalValue > 0 ? item.marketValue / totalValue : 0;
      weightedBeta += w * item.eq.risk.beta;
      weightedVol += w * item.eq.risk.annualizedVolPct;
    }

    const totalPnl = totalValue - totalCost;
    const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;

    return {
      enriched,
      totalValue,
      totalCost,
      totalPnl,
      totalPnlPct,
      weightedBeta,
      weightedVol,
    };
  }, [positions, equityMap]);

  const triggeredCount = useMemo(() => {
    return alerts.filter((alert) => {
      if (!alert.active) return false;
      const eq = equityMap.get(alert.ticker);
      if (!eq) return false;
      const dayAbs = Math.abs(eq.dayChangePct ?? 0);
      return (
        (alert.condition === 'above' && eq.currentPrice >= alert.threshold) ||
        (alert.condition === 'below' && eq.currentPrice <= alert.threshold) ||
        (alert.condition === 'move_pct' && dayAbs >= alert.threshold)
      );
    }).length;
  }, [alerts, equityMap]);

  const allocationChartConfig = useMemo(() => {
    const labels = portfolioSummary.enriched.map((p) => p.ticker);
    const data = portfolioSummary.enriched.map((p) => Number(p.marketValue.toFixed(2)));
    return {
      type: 'doughnut' as const,
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: labels.map((_, i) => ALLOC_COLORS[i % ALLOC_COLORS.length]),
            borderColor: isDark ? '#0A0A0A' : '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        plugins: {
          legend: { position: 'bottom' as const },
        },
      },
    };
  }, [portfolioSummary.enriched, isDark]);

  const handlePositionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const shares = Number(posShares);
    const avgCost = Number(posCost);
    if (!Number.isFinite(shares) || shares <= 0 || !Number.isFinite(avgCost) || avgCost <= 0) {
      return;
    }
    onAddPosition({ ticker: posTicker, shares, avgCost });
  };

  const handleAlertSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = Number(alertThreshold);
    if (!Number.isFinite(threshold) || threshold <= 0) return;
    onAddAlert({
      ticker: alertTicker,
      condition: alertCondition,
      threshold,
    });
  };

  const selectedPosEq = equityMap.get(posTicker);
  const selectedAlertEq = equityMap.get(alertTicker);

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#222222]">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
            Total Portfolio Value
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
            ${portfolioSummary.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
            Cost Basis ${portfolioSummary.totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
            Unrealized P&amp;L
          </div>
          <div
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              portfolioSummary.totalPnl >= 0
                ? 'text-[#10B981]'
                : 'text-[#F43F5E]'
            }`}
          >
            {portfolioSummary.totalPnl >= 0 ? '+' : ''}$
            {portfolioSummary.totalPnl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
            {portfolioSummary.totalPnlPct >= 0 ? '+' : ''}
            {portfolioSummary.totalPnlPct.toFixed(2)}% net return
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
            Weighted Portfolio Beta
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#38BDF8] tabular-nums">
            {portfolioSummary.weightedBeta.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
            Weighted Vol {portfolioSummary.weightedVol.toFixed(1)}%
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
            Active Price Alerts
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
            {alerts.filter((a) => a.active).length} Rules
            {triggeredCount > 0 && (
              <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-amber-500/15 text-[#F59E0B]">
                {triggeredCount} Triggered
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-[#10B981] font-mono">
            Real-time quotes · 30s auto-sync
          </div>
        </div>
      </section>

      {/* Portfolio Table & Allocation Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Live Portfolio Holdings
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Track your real equity, Indian NSE, crypto, FX, and futures holdings marked to live market quotes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenGoogleSheets && (
                <button
                  type="button"
                  onClick={onOpenGoogleSheets}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Google Sheets</span>
                </button>
              )}
              <button
                type="button"
                onClick={syncLiveQuotes}
                disabled={syncingQuotes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#38BDF8] ${syncingQuotes ? 'animate-spin' : ''}`} />
                <span>
                  {syncingQuotes
                    ? 'Syncing Quotes...'
                    : lastSyncedAt
                      ? `Synced ${lastSyncedAt}`
                      : 'Sync Live Quotes'}
                </span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handlePositionSubmit}
            className="p-4 border-b border-slate-200 dark:border-[#222222] bg-slate-50/70 dark:bg-[#000000] flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
                Asset / Ticker
              </label>
              <select
                value={posTicker}
                onChange={(e) => {
                  const t = e.target.value;
                  setPosTicker(t);
                  const found = equityMap.get(t);
                  if (found) setPosCost(found.currentPrice.toFixed(found.priceDecimals ?? 2));
                }}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                {overview.equities.map((eq) => (
                  <option key={eq.ticker} value={eq.ticker}>
                    {eq.ticker} · {eq.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
                Quantity / Units
              </label>
              <input
                type="number"
                min="0.0001"
                step="any"
                value={posShares}
                onChange={(e) => setPosShares(e.target.value)}
                className="w-24 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
                Entry Price ({selectedPosEq?.currencySymbol ?? '$'})
              </label>
              <input
                type="number"
                min="0.0001"
                step="any"
                value={posCost}
                onChange={(e) => setPosCost(e.target.value)}
                className="w-28 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg ai-cta whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Holding
            </button>
          </form>

          {portfolioSummary.enriched.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
              No holdings added yet. Select a live ticker above and enter your quantity and entry price to track real-time valuation and risk.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                    <th className="py-3 px-4">Ticker</th>
                    <th className="py-3 px-4 text-right">Units</th>
                    <th className="py-3 px-4 text-right">Entry Price</th>
                    <th className="py-3 px-4 text-right">Live Spot</th>
                    <th className="py-3 px-4 text-right">Market Value</th>
                    <th className="py-3 px-4 text-right">Unrealized P&amp;L</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                  {portfolioSummary.enriched.map((item) => {
                    const sym = item.eq.currencySymbol ?? '$';
                    const dec = item.eq.priceDecimals ?? 2;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-[#171717]/60">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          <div>{item.ticker}</div>
                          <div className="text-[10px] font-sans font-normal text-slate-500 dark:text-[#8E8E93]">
                            {item.eq.quoteSource ?? 'Live Feed'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {item.shares}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sym}{item.avgCost.toFixed(dec)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#38BDF8]">
                          {sym}{item.eq.currentPrice.toFixed(dec)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sym}{item.marketValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums ${
                            item.pnl >= 0
                              ? 'text-[#10B981]'
                              : 'text-[#F43F5E]'
                          }`}
                        >
                          {item.pnl >= 0 ? '+' : '-'}
                          {sym}
                          {Math.abs(item.pnl).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          ({item.pnlPct >= 0 ? '+' : ''}
                          {item.pnlPct.toFixed(2)}%)
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onRemovePosition(item.id)}
                            aria-label={`Remove ${item.ticker} position`}
                            className="p-1 text-slate-400 hover:text-[#F43F5E]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Allocation Breakdown
          </h3>
          <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-[#94A3B8]">
            Live portfolio weight distribution across active holdings.
          </p>
          {portfolioSummary.enriched.length > 0 ? (
            <ChartCanvas
              config={allocationChartConfig}
              isDark={isDark}
              heightClass="h-64"
              ariaLabel="Live portfolio allocation doughnut chart"
            />
          ) : (
            <div className="h-52 flex items-center justify-center text-xs text-[#64748B]">
              Add holdings to inspect live allocation weights.
            </div>
          )}
        </div>
      </div>

      {/* Price-Move Alerts Manager */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Real-Time Price Alerts &amp; Threshold Monitors
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Set live price cross or daily percentage move triggers evaluated automatically against market quotes.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAlertSubmit}
          className="p-4 border-b border-slate-200 dark:border-[#222222] bg-slate-50/70 dark:bg-[#000000] flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
              Ticker
            </label>
            <select
              value={alertTicker}
              onChange={(e) => {
                const t = e.target.value;
                setAlertTicker(t);
                const eq = equityMap.get(t);
                if (eq && alertCondition !== 'move_pct') {
                  setAlertThreshold(eq.currentPrice.toFixed(eq.priceDecimals ?? 2));
                }
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              {overview.equities.map((eq) => (
                <option key={eq.ticker} value={eq.ticker}>
                  {eq.ticker} · {eq.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
              Condition
            </label>
            <select
              value={alertCondition}
              onChange={(e) => {
                const nextCond = e.target.value as 'above' | 'below' | 'move_pct';
                setAlertCondition(nextCond);
                if (nextCond === 'move_pct') {
                  setAlertThreshold('2.0');
                } else if (selectedAlertEq) {
                  setAlertThreshold(
                    selectedAlertEq.currentPrice.toFixed(selectedAlertEq.priceDecimals ?? 2)
                  );
                }
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value="above">Price Above</option>
              <option value="below">Price Below</option>
              <option value="move_pct">Daily Move &ge; (%)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
              {alertCondition === 'move_pct'
                ? 'Threshold (%)'
                : `Target Price (${selectedAlertEq?.currencySymbol ?? '$'})`}
            </label>
            <input
              type="number"
              min="0.0001"
              step="any"
              value={alertThreshold}
              onChange={(e) => setAlertThreshold(e.target.value)}
              className="w-28 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg ai-cta whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            Create Alert Rule
          </button>
        </form>

        {alerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
            No price alert rules active yet. Create a live price or volatility alert rule above.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#222222]">
            {alerts.map((alert) => {
              const eq = equityMap.get(alert.ticker);
              const sym = eq?.currencySymbol ?? '$';
              const dec = eq?.priceDecimals ?? 2;
              const current = eq?.currentPrice ?? 0;
              const dayAbs = Math.abs(eq?.dayChangePct ?? 0);
              const triggered =
                alert.active &&
                ((alert.condition === 'above' && current >= alert.threshold) ||
                  (alert.condition === 'below' && current <= alert.threshold) ||
                  (alert.condition === 'move_pct' && dayAbs >= alert.threshold));

              return (
                <div
                  key={alert.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-sm text-slate-900 dark:text-[#F8FAFC]">
                      {alert.ticker}
                    </span>
                    <span className="text-slate-600 dark:text-[#94A3B8]">
                      {alert.condition === 'above' && `Target above ${sym}${alert.threshold.toFixed(dec)}`}
                      {alert.condition === 'below' && `Target below ${sym}${alert.threshold.toFixed(dec)}`}
                      {alert.condition === 'move_pct' && `Daily move >= ${alert.threshold.toFixed(1)}%`}
                    </span>
                    <span className="font-mono text-[#38BDF8] tabular-nums">
                      Live {sym}{current.toFixed(dec)}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span
                      className={`font-medium px-2 py-0.5 rounded ${
                        !alert.active
                          ? 'text-[#64748B] bg-slate-100 dark:bg-[#171717]'
                          : triggered
                            ? 'text-[#F59E0B] bg-amber-500/15'
                            : 'badge-bullish'
                      }`}
                    >
                      {!alert.active ? 'Paused' : triggered ? 'Triggered' : 'Monitoring'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onToggleAlert(alert.id)}
                      className="text-slate-600 dark:text-[#94A3B8] hover:text-[#38BDF8] hover:underline"
                    >
                      {alert.active ? 'Pause' : 'Resume'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveAlert(alert.id)}
                      aria-label={`Delete alert for ${alert.ticker}`}
                      className="text-slate-400 hover:text-[#F43F5E]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
