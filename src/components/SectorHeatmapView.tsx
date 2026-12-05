import { useMemo, useState } from 'react';
import type { MarketOverviewPayload, SectorName, StockEquity } from '../types/finance';
import { ChartCanvas } from './ChartCanvas';

interface SectorHeatmapViewProps {
  overview: MarketOverviewPayload;
  activeSectorFilter: SectorName | 'All';
  onChangeSectorFilter: (sector: SectorName | 'All') => void;
  onInspectStock: (ticker: string) => void;
  isDark: boolean;
}

type HeatmapWindow = '1D' | '1M' | '3M' | '1Y';

function getWindowReturn(eq: StockEquity, window: HeatmapWindow): number {
  switch (window) {
    case '1D':
      return eq.dayChangePct;
    case '1M':
      return eq.monthChangePct;
    case '3M':
      return eq.quarterChangePct;
    case '1Y':
      return eq.ytdChangePct;
  }
}

function getHeatmapTone(pct: number, window: HeatmapWindow): string {
  const scale = window === '1D' ? 1 : window === '1M' ? 4 : window === '3M' ? 8 : 15;
  const norm = pct / scale;

  if (norm >= 1.2) {
    return 'bg-emerald-700 text-white border-emerald-800';
  }
  if (norm >= 0.4) {
    return 'bg-emerald-600 text-white border-emerald-700';
  }
  if (norm > 0) {
    return 'bg-emerald-100 text-emerald-950 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800';
  }
  if (norm <= -1.0) {
    return 'bg-rose-700 text-white border-rose-800';
  }
  if (norm <= -0.35) {
    return 'bg-rose-600 text-white border-rose-700';
  }
  return 'bg-rose-100 text-rose-950 border-rose-200 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800';
}

export function SectorHeatmapView({
  overview,
  activeSectorFilter,
  onChangeSectorFilter,
  onInspectStock,
  isDark,
}: SectorHeatmapViewProps) {
  const [windowMode, setWindowMode] = useState<HeatmapWindow>('1M');
  const [assetScope, setAssetScope] = useState<'All Equities' | 'US Equities' | 'Indian Market'>('All Equities');

  const visibleSectors = useMemo(() => {
    if (activeSectorFilter === 'All') return overview.sectors;
    return overview.sectors.filter((s) => s.sector === activeSectorFilter);
  }, [overview.sectors, activeSectorFilter]);

  const sectorBarConfig = useMemo(() => {
    const labels = overview.sectors.map((s) => s.sector);
    const values = overview.sectors.map((s) => {
      switch (windowMode) {
        case '1D':
          return s.avgDayChangePct;
        case '1M':
          return s.avgMonthChangePct;
        case '3M':
          return s.avgQuarterChangePct;
        case '1Y':
          return s.avgYtdChangePct;
      }
    });

    return {
      type: 'bar' as const,
      data: {
        labels,
        datasets: [
          {
            label: `Sector Avg Return (${windowMode})`,
            data: values,
            backgroundColor: values.map((v) =>
              v >= 0
                ? isDark
                  ? 'rgba(16, 185, 129, 0.8)'
                  : 'rgba(16, 185, 129, 0.82)'
                : isDark
                  ? 'rgba(244, 63, 94, 0.8)'
                  : 'rgba(244, 63, 94, 0.82)'
            ),
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y' as const,
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            ticks: {
              callback: (v: string | number) => `${Number(v).toFixed(1)}%`,
            },
          },
          y: {
            grid: { display: false },
          },
        },
      },
    };
  }, [overview.sectors, windowMode, isDark]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Sector Performance &amp; Interactive Market Heatmap
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Click any security tile to inspect its technical trend and fundamentals, or filter by GICS sector.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-lg border border-transparent dark:border-[#222222]">
            {(['All Equities', 'US Equities', 'Indian Market'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setAssetScope(scope)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  assetScope === scope
                    ? 'bg-white dark:bg-[#171717] text-slate-900 dark:text-[#F8FAFC]'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {scope}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-lg border border-transparent dark:border-[#222222]">
            {(['1D', '1M', '3M', '1Y'] as HeatmapWindow[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowMode(w)}
                className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  windowMode === w
                    ? 'ai-cta'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          <select
            value={activeSectorFilter}
            onChange={(e) => onChangeSectorFilter(e.target.value as SectorName | 'All')}
            aria-label="Filter by sector"
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#000000] text-slate-800 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
          >
            <option value="All">All Sectors ({overview.sectors.length})</option>
            {overview.sectors.map((s) => (
              <option key={s.sector} value={s.sector}>
                {s.sector}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Interactive Heatmap Blocks */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {visibleSectors.map((sector) => {
          const members = overview.equities
            .filter((e) => {
              const isEquity =
                assetScope === 'All Equities'
                  ? e.assetClass === 'US Equities' || e.assetClass === 'Indian Market'
                  : e.assetClass === assetScope;
              return isEquity && e.sector === sector.sector;
            })
            .sort((a, b) => b.fundamentals.marketCapB - a.fundamentals.marketCapB);
          if (members.length === 0) return null;

          return (
            <div
              key={sector.sector}
              className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-[#222222] pb-2.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {sector.sector}
                  </h3>
                  <div className="text-xs font-normal text-slate-500 dark:text-[#94A3B8] tabular-nums">
                    Cap ${sector.totalMarketCapB.toLocaleString('en-US')}B · Avg P/E{' '}
                    {sector.avgPeRatio.toFixed(1)}x
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    sector.avgYtdChangePct >= 0
                      ? 'text-[#10B981]'
                      : 'text-[#F43F5E]'
                  }`}
                >
                  {sector.avgYtdChangePct >= 0 ? '+' : ''}
                  {sector.avgYtdChangePct.toFixed(2)}% 1Y
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 flex-1">
                {members.map((eq, idx) => {
                  const ret = getWindowReturn(eq, windowMode);
                  const tone = getHeatmapTone(ret, windowMode);
                  const spanTwo = members.length === 3 && idx === 0;
                  return (
                    <button
                      key={eq.ticker}
                      type="button"
                      onClick={() => onInspectStock(eq.ticker)}
                      className={`p-3 rounded-lg border text-left transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[88px] ${
                        spanTwo ? 'col-span-2' : ''
                      } ${tone}`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold">{eq.ticker}</span>
                        <span className="text-xs font-normal opacity-90 tabular-nums">
                          {eq.currencySymbol ?? '$'}
                          {eq.currentPrice.toFixed(eq.priceDecimals ?? 2)}
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="text-xs font-normal opacity-90 truncate">{eq.name}</span>
                        <span className="text-sm font-semibold tabular-nums shrink-0">
                          {ret >= 0 ? '+' : ''}
                          {ret.toFixed(2)}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* Sector Chart & Summary Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Sector Average Return ({windowMode})
          </h3>
          <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-[#94A3B8]">
            Equal-weighted average return across covered constituents per sector.
          </p>
          <ChartCanvas
            config={sectorBarConfig}
            isDark={isDark}
            heightClass="h-64"
            ariaLabel="Sector average return horizontal bar chart"
          />
        </div>

        <div className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222]">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Sector Fundamentals &amp; Volatility Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                  <th className="py-3 px-4">Sector</th>
                  <th className="py-3 px-4 text-right">Market Cap</th>
                  <th className="py-3 px-4 text-right">1M Avg</th>
                  <th className="py-3 px-4 text-right">1Y Avg</th>
                  <th className="py-3 px-4 text-right">Avg P/E</th>
                  <th className="py-3 px-4 text-right">Avg Vol</th>
                  <th className="py-3 px-4 text-right">Leader</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                {overview.sectors.map((s) => (
                  <tr
                    key={s.sector}
                    onClick={() =>
                      onChangeSectorFilter(
                        activeSectorFilter === s.sector ? 'All' : s.sector
                      )
                    }
                    className="hover:bg-slate-50 dark:hover:bg-[#171717]/60 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-[#F8FAFC]">
                      {s.sector}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      ${s.totalMarketCapB.toLocaleString('en-US')}B
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        s.avgMonthChangePct >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {s.avgMonthChangePct >= 0 ? '+' : ''}
                      {s.avgMonthChangePct.toFixed(2)}%
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        s.avgYtdChangePct >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {s.avgYtdChangePct >= 0 ? '+' : ''}
                      {s.avgYtdChangePct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {s.avgPeRatio.toFixed(1)}x
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {s.avgVolatilityPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#38BDF8]">
                      {s.topPerformer}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
