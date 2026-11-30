import { useEffect, useMemo, useState } from 'react';
import type {
  CorrelationMatrixPayload,
  MarketOverviewPayload,
  StockEquity,
} from '../types/finance';
import { ChartCanvas } from './ChartCanvas';
import { safeFetchJson } from '../utils/safeFetch';

interface RiskCorrelationLabViewProps {
  overview: MarketOverviewPayload;
  focusTicker: string;
  isDark: boolean;
}

const VOL_COLORS = ['#38BDF8', '#F43F5E', '#10B981'];

function getCorrelationCellStyle(corr: number): string {
  if (corr >= 0.99) {
    return 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100';
  }
  if (corr >= 0.65) {
    return 'bg-blue-700 text-white';
  }
  if (corr >= 0.4) {
    return 'bg-blue-200 text-blue-950 dark:bg-blue-900/70 dark:text-blue-100';
  }
  if (corr >= 0.15) {
    return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
  }
  if (corr >= 0) {
    return 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200';
  }
  return 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200';
}

export function RiskCorrelationLabView({
  overview,
  focusTicker,
  isDark,
}: RiskCorrelationLabViewProps) {
  const [matrixTickers, setMatrixTickers] = useState<string[]>([
    'AAPL',
    'MSFT',
    'NVDA',
    'JPM',
    'UNH',
    'XOM',
  ]);
  const [correlationData, setCorrelationData] =
    useState<CorrelationMatrixPayload | null>(null);
  const [corrLoading, setCorrLoading] = useState(false);
  const [corrError, setCorrError] = useState<string | null>(null);
  const [selectedPair, setSelectedPair] = useState<{
    a: string;
    b: string;
    correlation: number;
  } | null>(null);

  // Ensure focusTicker is included in matrix when changed externally (e.g. via AI assistant)
  useEffect(() => {
    if (focusTicker && !matrixTickers.includes(focusTicker)) {
      setMatrixTickers((prev) => [focusTicker, ...prev.slice(0, 5)]);
    }
  }, [focusTicker]);

  useEffect(() => {
    let active = true;
    const loadCorrelation = async () => {
      setCorrLoading(true);
      setCorrError(null);
      try {
        const res = await safeFetchJson<CorrelationMatrixPayload>(
          `/api/market/correlation?tickers=${encodeURIComponent(matrixTickers.join(','))}`
        );
        if (!res.ok || !res.data) {
          throw new Error(res.errorMessage || 'Failed to compute correlation matrix');
        }
        const data = res.data;
        if (active) {
          setCorrelationData(data);
          if (data.pairs?.length) {
            const sorted = [...data.pairs].sort(
              (x, y) => Math.abs(x.correlation) - Math.abs(y.correlation)
            );
            setSelectedPair(sorted[0]);
          }
        }
      } catch (err) {
        if (active) {
          setCorrError(err instanceof Error ? err.message : 'Correlation calculation error');
        }
      } finally {
        if (active) setCorrLoading(false);
      }
    };
    loadCorrelation();
    return () => {
      active = false;
    };
  }, [matrixTickers]);

  const toggleMatrixTicker = (ticker: string) => {
    if (matrixTickers.includes(ticker)) {
      if (matrixTickers.length <= 3) return;
      setMatrixTickers(matrixTickers.filter((t) => t !== ticker));
    } else {
      if (matrixTickers.length >= 7) {
        setMatrixTickers([...matrixTickers.slice(1), ticker]);
      } else {
        setMatrixTickers([...matrixTickers, ticker]);
      }
    }
  };

  const rollingVolConfig = useMemo(() => {
    const primaryThree = matrixTickers.slice(0, 3);
    const map = new Map(overview.equities.map((e) => [e.ticker, e]));
    const selectedEquities = primaryThree
      .map((t) => map.get(t))
      .filter((e): e is StockEquity => Boolean(e));

    const sliceLen = 126;
    const labels =
      overview.benchmark.history.slice(-sliceLen).map((p) => p.date.slice(5)) ?? [];

    const datasets = [
      ...selectedEquities.map((eq, idx) => ({
        label: `${eq.ticker} 20D Vol (%)`,
        data: eq.history.slice(-sliceLen).map((p) => p.rollingVol20 ?? eq.risk.annualizedVolPct),
        borderColor: VOL_COLORS[idx % VOL_COLORS.length],
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.25,
      })),
      {
        label: 'SPX Benchmark Vol (%)',
        data: overview.benchmark.history
          .slice(-sliceLen)
          .map((p) => p.rollingVol20 ?? overview.benchmark.annualizedVolPct),
        borderColor: isDark ? '#94a3b8' : '#64748b',
        borderDash: [5, 4],
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        pointRadius: 0,
        tension: 0.25,
      },
    ];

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
              callback: (v: string | number) => `${Number(v).toFixed(0)}%`,
            },
          },
        },
      },
    };
  }, [matrixTickers, overview, isDark]);

  const riskReturnScatterConfig = useMemo(() => {
    const points = overview.equities.map((eq) => ({
      x: eq.risk.annualizedVolPct,
      y: eq.risk.annualizedReturnPct,
      ticker: eq.ticker,
      sharpe: eq.risk.sharpeRatio,
    }));

    return {
      type: 'scatter' as const,
      data: {
        datasets: [
          {
            label: 'Equities (Volatility vs 1Y Return)',
            data: points,
            backgroundColor: points.map((p) =>
              matrixTickers.includes(p.ticker)
                ? isDark
                  ? '#38BDF8'
                  : '#0284c7'
                : isDark
                  ? 'rgba(148, 163, 184, 0.45)'
                  : 'rgba(100, 116, 139, 0.5)'
            ),
            pointRadius: points.map((p) => (matrixTickers.includes(p.ticker) ? 7 : 5)),
            pointHoverRadius: 9,
          },
        ],
      },
      options: {
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx: { raw: unknown }) => {
                const raw = ctx.raw as {
                  ticker: string;
                  x: number;
                  y: number;
                  sharpe: number;
                };
                return `${raw.ticker}: Vol ${raw.x.toFixed(1)}% · Return ${raw.y >= 0 ? '+' : ''}${raw.y.toFixed(1)}% · Sharpe ${raw.sharpe.toFixed(2)}`;
              },
            },
          },
        },
        scales: {
          x: {
            title: {
              display: true,
              text: 'Annualized Volatility (%)',
              color: isDark ? '#94a3b8' : '#475569',
            },
          },
          y: {
            title: {
              display: true,
              text: '1Y Annualized Return (%)',
              color: isDark ? '#94a3b8' : '#475569',
            },
          },
        },
      },
    };
  }, [overview.equities, matrixTickers, isDark]);

  return (
    <div className="space-y-6">
      {/* Header & Asset Basket Selector */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5">
        <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          Volatility &amp; Correlation Studies
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
          Analyze Pearson return correlations, 20-day rolling annualized volatility, historical 95% Value-at-Risk, and risk-adjusted return efficiency across 3 to 7 selected equities.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {overview.equities.map((eq) => {
            const active = matrixTickers.includes(eq.ticker);
            return (
              <button
                key={eq.ticker}
                type="button"
                onClick={() => toggleMatrixTicker(eq.ticker)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#38BDF8]/60 bg-sky-500/15 text-[#38BDF8]'
                    : 'border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]'
                }`}
              >
                {eq.ticker}
              </button>
            );
          })}
        </div>
      </section>

      {/* Correlation Matrix + Diversification Insight */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                252-Day Daily Return Correlation Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Values near +1.00 move in lockstep; values near 0.00 or negative provide stronger diversification.
              </p>
            </div>
          </div>

          {corrError ? (
            <div className="p-4 rounded-lg border border-rose-200 dark:border-[#F43F5E]/40 bg-rose-50 dark:bg-[#F43F5E]/10 text-xs text-rose-700 dark:text-[#F43F5E]">
              {corrError}
            </div>
          ) : corrLoading || !correlationData ? (
            <div className="h-64 animate-pulse rounded-lg bg-slate-100 dark:bg-[#171717]" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-1 text-center">
                <thead>
                  <tr>
                    <th className="p-2 text-xs font-mono text-slate-500 dark:text-slate-400 text-left">
                      Ticker
                    </th>
                    {correlationData.tickers.map((t) => (
                      <th
                        key={`head-${t}`}
                        className="p-2 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {correlationData.tickers.map((rowTicker, i) => (
                    <tr key={`row-${rowTicker}`}>
                      <td className="p-2 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 text-left">
                        {rowTicker}
                      </td>
                      {correlationData.matrix[i].map((val, j) => {
                        const colTicker = correlationData.tickers[j];
                        const clickable = i !== j;
                        return (
                          <td key={`${rowTicker}-${colTicker}`} className="p-0">
                            <button
                              type="button"
                              disabled={!clickable}
                              onClick={() =>
                                clickable &&
                                setSelectedPair({
                                  a: rowTicker,
                                  b: colTicker,
                                  correlation: val,
                                })
                              }
                              className={`w-full py-2.5 px-2 rounded-md font-mono text-xs font-medium tabular-nums transition-opacity ${
                                clickable ? 'hover:opacity-85 cursor-pointer' : 'cursor-default'
                              } ${getCorrelationCellStyle(val)}`}
                            >
                              {val.toFixed(2)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedPair && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <div className="text-slate-700 dark:text-[#F8FAFC]">
                Pair Study:{' '}
                <strong className="font-mono text-[#38BDF8]">
                  {selectedPair.a} / {selectedPair.b}
                </strong>{' '}
                — Pearson r ={' '}
                <strong className="font-mono tabular-nums">
                  {selectedPair.correlation.toFixed(2)}
                </strong>
              </div>
              <div className="text-slate-500 dark:text-[#94A3B8]">
                {selectedPair.correlation >= 0.6
                  ? 'High co-movement · Concentrated sector or market factor exposure'
                  : selectedPair.correlation >= 0.3
                    ? 'Moderate co-movement · Balanced partial diversification'
                    : 'Low correlation · Effective variance-reduction pairing'}
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Risk-Return Dispersion (Universe)
          </h3>
          <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-[#94A3B8]">
            Highlighted cyan points represent your selected study basket; upper-left indicates superior risk-adjusted return.
          </p>
          <ChartCanvas
            config={riskReturnScatterConfig}
            isDark={isDark}
            heightClass="h-72"
            ariaLabel="Risk versus return scatter plot"
          />
        </div>
      </div>

      {/* Cross-Asset Correlation Regime Shift & Volume Spike Anomaly Detector */}
      {correlationData && (correlationData.regimeShifts?.length || correlationData.volumeAnomalies?.length) ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <section className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  5-Day vs. 30-Day Correlation Regime Shifts
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Detects sudden short-term decouplings or spikes (|&Delta;r| &ge; 0.25) across your study pairs.
                </p>
              </div>
              <span className="font-mono text-xs text-[#38BDF8] tabular-nums shrink-0">
                {(correlationData.regimeShifts ?? []).filter((s) => s.isAnomaly).length} regime shifts
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-500 dark:text-[#8E8E93]">
                    <th className="py-2.5 px-4">Pair (Sectors)</th>
                    <th className="py-2.5 px-4 text-right">5D Corr</th>
                    <th className="py-2.5 px-4 text-right">30D Baseline</th>
                    <th className="py-2.5 px-4 text-right">&Delta; Shift</th>
                    <th className="py-2.5 px-4 text-right">Regime Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#222222]">
                  {(correlationData.regimeShifts ?? []).slice(0, 8).map((shift) => (
                    <tr
                      key={`${shift.a}-${shift.b}`}
                      className="hover:bg-slate-50 dark:hover:bg-[#171717]/60"
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          {shift.a} / {shift.b}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                          {shift.sectorA} vs {shift.sectorB}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {shift.corr5d.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-[#94A3B8]">
                        {shift.corr30d.toFixed(2)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${
                          shift.delta <= -0.25
                            ? 'text-[#F43F5E]'
                            : shift.delta >= 0.25
                              ? 'text-[#F59E0B]'
                              : 'text-slate-600 dark:text-[#94A3B8]'
                        }`}
                      >
                        {shift.delta >= 0 ? '+' : ''}
                        {shift.delta.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium">
                        <span
                          className={
                            shift.status === 'Decoupled'
                              ? 'text-[#F43F5E]'
                              : shift.status === 'Converged'
                                ? 'text-[#F59E0B]'
                                : 'text-[#10B981]'
                          }
                        >
                          {shift.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Unusual Volume Monitor (&gt;2.0x 20D Avg)
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Top relative volume ratios across the covered universe.
                </p>
              </div>
              <span className="font-mono text-xs text-[#F59E0B] tabular-nums shrink-0">
                {(correlationData.volumeAnomalies ?? []).filter((v) => v.isSpike).length} spikes
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-[#222222]">
              {(correlationData.volumeAnomalies ?? []).slice(0, 6).map((item) => (
                <div
                  key={item.ticker}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-[#171717]/60"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {item.ticker}{' '}
                      <span className="font-sans font-normal text-slate-500 dark:text-[#94A3B8]">
                        · {item.sector}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] tabular-nums">
                      Vol {item.latestVolumeM.toFixed(1)}M vs 20D Avg {item.avgVolume20M.toFixed(1)}M
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono font-bold tabular-nums ${
                        item.isSpike ? 'text-[#F59E0B]' : 'text-[#38BDF8]'
                      }`}
                    >
                      {item.volumeRatio.toFixed(2)}x
                    </div>
                    <div
                      className={`font-mono text-[11px] tabular-nums ${
                        item.dayChangePct >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    >
                      {item.dayChangePct >= 0 ? '+' : ''}
                      {item.dayChangePct.toFixed(2)}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {/* Rolling 20-day Volatility Chart */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Rolling 20-Day Annualized Volatility Regimes (6M Window)
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            Tracks shifting volatility regimes for the first three selected basket equities relative to the SPX benchmark.
          </p>
        </div>
        <ChartCanvas
          config={rollingVolConfig}
          isDark={isDark}
          heightClass="h-72"
          ariaLabel="Rolling 20-day annualized volatility chart"
        />
      </section>

      {/* Risk Diagnostics Table */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222]">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Quantitative Risk Diagnostics Table
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                <th className="py-3 px-4">Ticker</th>
                <th className="py-3 px-4">Sector</th>
                <th className="py-3 px-4 text-right">1Y Return</th>
                <th className="py-3 px-4 text-right">Annual Vol</th>
                <th className="py-3 px-4 text-right">Beta</th>
                <th className="py-3 px-4 text-right">Sharpe</th>
                <th className="py-3 px-4 text-right">95% Daily VaR</th>
                <th className="py-3 px-4 text-right">Max Drawdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
              {overview.equities
                .filter((e) => matrixTickers.includes(e.ticker))
                .map((eq) => (
                  <tr key={eq.ticker} className="hover:bg-slate-50 dark:hover:bg-[#171717]/60">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {eq.ticker}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-[#94A3B8]">{eq.sector}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        eq.risk.annualizedReturnPct >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {eq.risk.annualizedReturnPct >= 0 ? '+' : ''}
                      {eq.risk.annualizedReturnPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {eq.risk.annualizedVolPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {eq.risk.beta.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {eq.risk.sharpeRatio.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#F59E0B] tabular-nums">
                      -{eq.risk.var95Pct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#F43F5E] tabular-nums">
                      {eq.risk.maxDrawdownPct.toFixed(2)}%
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
