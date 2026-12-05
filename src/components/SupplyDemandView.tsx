import { useMemo, useState } from 'react';
import type { MarketOverviewPayload, StockEquity, Timeframe } from '../types/finance';
import { detectSupplyDemandZones } from '../data/supplyDemandEngine';
import { ChartCanvas } from './ChartCanvas';

interface SupplyDemandViewProps {
  overview: MarketOverviewPayload;
  selectedTicker: string;
  onSelectTicker: (ticker: string) => void;
  isDark: boolean;
}

const TIMEFRAME_DAYS: Record<Timeframe, number> = {
  '1M': 22,
  '3M': 64,
  '6M': 126,
  '1Y': 252,
};

export function SupplyDemandView({
  overview,
  selectedTicker,
  onSelectTicker,
  isDark,
}: SupplyDemandViewProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('6M');

  const activeStock: StockEquity = useMemo(
    () => overview.equities.find((e) => e.ticker === selectedTicker) ?? overview.equities[0],
    [overview.equities, selectedTicker]
  );

  const zones = useMemo(
    () =>
      detectSupplyDemandZones(
        activeStock.history,
        activeStock.currentPrice,
        activeStock.priceDecimals ?? 2
      ),
    [activeStock]
  );

  const volumeDiagnostics = useMemo(() => {
    const trailing20 = activeStock.history.slice(-21, -1);
    const avg20 =
      trailing20.length > 0
        ? trailing20.reduce((sum, pt) => sum + pt.volume, 0) / trailing20.length
        : activeStock.avgVolumeM;
    const latest = activeStock.history[activeStock.history.length - 1]?.volume ?? activeStock.avgVolumeM;
    const ratio = avg20 > 0 ? latest / avg20 : 1;

    const topUniverseVol = overview.equities
      .map((eq) => {
        const t20 = eq.history.slice(-21, -1);
        const a20 = t20.length > 0 ? t20.reduce((s, p) => s + p.volume, 0) / t20.length : eq.avgVolumeM;
        const lv = eq.history[eq.history.length - 1]?.volume ?? eq.avgVolumeM;
        return {
          ticker: eq.ticker,
          ratio: a20 > 0 ? lv / a20 : 1,
          dayChangePct: eq.dayChangePct,
        };
      })
      .sort((x, y) => y.ratio - x.ratio)
      .slice(0, 4);

    return { avg20, latest, ratio, isSpike: ratio >= 2.0, topUniverseVol };
  }, [activeStock, overview.equities]);

  const slicedHistory = useMemo(
    () => activeStock.history.slice(-TIMEFRAME_DAYS[timeframe]),
    [activeStock.history, timeframe]
  );

  const zoneChartConfig = useMemo(() => {
    const sym = activeStock.currencySymbol ?? '$';
    const dec = activeStock.priceDecimals ?? 2;
    const labels = slicedHistory.map((p) => p.date.slice(5));
    const datasets: Array<{
      label: string;
      data: number[];
      borderColor: string;
      backgroundColor: string;
      borderWidth: number;
      borderDash?: number[];
      pointRadius: number;
      tension: number;
      fill: boolean;
    }> = [
      {
        label: `${activeStock.ticker} Price (${sym})`,
        data: slicedHistory.map((p) => p.close),
        borderColor: isDark ? '#38BDF8' : '#0284c7',
        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(2, 132, 199, 0.08)',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.2,
        fill: true,
      },
    ];

    const primarySupply = zones.find((z) => z.type === 'Supply' && z.status !== 'Broken');
    const primaryDemand = zones.find((z) => z.type === 'Demand' && z.status !== 'Broken');

    if (primarySupply) {
      datasets.push({
        label: `Supply Zone (${sym}${primarySupply.lowPrice.toFixed(dec)}–${sym}${primarySupply.highPrice.toFixed(dec)})`,
        data: slicedHistory.map(() => primarySupply.midpoint),
        borderColor: '#F43F5E',
        backgroundColor: 'rgba(244, 63, 94, 0.12)',
        borderWidth: 1.5,
        borderDash: [6, 4],
        pointRadius: 0,
        tension: 0,
        fill: false,
      });
    }

    if (primaryDemand) {
      datasets.push({
        label: `Demand Zone (${sym}${primaryDemand.lowPrice.toFixed(dec)}–${sym}${primaryDemand.highPrice.toFixed(dec)})`,
        data: slicedHistory.map(() => primaryDemand.midpoint),
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        borderWidth: 1.5,
        borderDash: [6, 4],
        pointRadius: 0,
        tension: 0,
        fill: false,
      });
    }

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
              callback: (v: string | number) =>
                `${sym}${Number(v).toFixed(dec >= 4 ? Math.min(dec, 6) : activeStock.currentPrice < 20 ? 2 : 0)}`,
            },
          },
        },
      },
    };
  }, [slicedHistory, activeStock, zones, isDark]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Supply &amp; Demand Zones Analyzer
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Identifies candidate historical supply (resistance/distribution) and demand (support/accumulation) price bands using swing-pivot reversals and volume anomaly checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeStock.ticker}
            onChange={(e) => onSelectTicker(e.target.value)}
            aria-label="Select equity for supply and demand analysis"
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
          >
            {overview.equities.map((eq) => (
              <option key={eq.ticker} value={eq.ticker}>
                {eq.ticker} — {eq.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-lg border border-transparent dark:border-[#222222]">
            {(['3M', '6M', '1Y'] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  timeframe === tf
                    ? 'ai-cta'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Volume Anomaly & Regime Context Strip */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <span className="text-slate-500 dark:text-[#8E8E93]">20D Avg Volume: </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {volumeDiagnostics.avg20.toFixed(1)}M
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-[#8E8E93]">Latest Session: </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {volumeDiagnostics.latest.toFixed(1)}M ({volumeDiagnostics.ratio.toFixed(2)}x)
            </span>
          </div>
          <div
            className={`font-mono font-semibold ${
              volumeDiagnostics.isSpike ? 'text-[#F59E0B]' : 'text-[#10B981]'
            }`}
          >
            {volumeDiagnostics.isSpike
              ? 'ALERT: Unusual Volume Spike (>2.0x 20D Avg)'
              : 'Normal Order-Flow Volume'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 dark:text-[#8E8E93]">Top Relative Volume:</span>
          {volumeDiagnostics.topUniverseVol.map((v) => (
            <button
              key={v.ticker}
              type="button"
              onClick={() => onSelectTicker(v.ticker)}
              className={`px-2 py-1 rounded border font-mono tabular-nums transition-colors ${
                v.ticker === activeStock.ticker
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                  : 'border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
              }`}
            >
              {v.ticker} {v.ratio.toFixed(2)}x
            </button>
          ))}
        </div>
      </section>

      {/* Chart */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              {activeStock.name} ({activeStock.ticker}) — Key Price Structure
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Current spot price{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {activeStock.currencySymbol ?? '$'}
                {activeStock.currentPrice.toFixed(activeStock.priceDecimals ?? 2)}
              </span>{' '}
              with primary active supply &amp; demand midpoints overlaid.
            </p>
          </div>
        </div>
        <ChartCanvas
          config={zoneChartConfig}
          isDark={isDark}
          heightClass="h-80"
          ariaLabel={`${activeStock.ticker} supply and demand price chart`}
        />
      </section>

      {/* Zones Table */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Detected Candidate Zones ({zones.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-[#8E8E93]">
            Educational technical analysis · Non-advisory
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                <th className="py-3 px-4">Zone Type</th>
                <th className="py-3 px-4">Price Band</th>
                <th className="py-3 px-4 text-right">Midpoint</th>
                <th className="py-3 px-4 text-right">Distance vs Spot</th>
                <th className="py-3 px-4 text-right">Reaction Move</th>
                <th className="py-3 px-4 text-right">Tests</th>
                <th className="py-3 px-4">Pivot Date</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
              {zones.map((z) => (
                <tr key={z.id} className="hover:bg-slate-50 dark:hover:bg-[#171717]/60">
                  <td
                    className={`py-3 px-4 font-semibold ${
                      z.type === 'Supply'
                        ? 'text-[#F43F5E]'
                        : 'text-[#10B981]'
                    }`}
                  >
                    {z.type} Zone
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                    {activeStock.currencySymbol ?? '$'}
                    {z.lowPrice.toFixed(activeStock.priceDecimals ?? 2)} –{' '}
                    {activeStock.currencySymbol ?? '$'}
                    {z.highPrice.toFixed(activeStock.priceDecimals ?? 2)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {activeStock.currencySymbol ?? '$'}
                    {z.midpoint.toFixed(activeStock.priceDecimals ?? 2)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-[#94A3B8]">
                    {z.distancePct >= 0 ? '+' : ''}
                    {z.distancePct.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {z.reactionPct.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{z.touches}</td>
                  <td className="py-3 px-4 font-mono text-slate-500 dark:text-[#8E8E93]">
                    {z.pivotDate}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-700 dark:text-[#94A3B8]">
                    {z.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
