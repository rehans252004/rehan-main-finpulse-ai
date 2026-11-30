import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AssetClass, MarketOverviewPayload, StockEquity, Timeframe } from '../types/finance';
import { ChartCanvas } from './ChartCanvas';

interface CompanyComparisonViewProps {
  overview: MarketOverviewPayload;
  selectedCompareTickers: string[];
  onChangeCompareTickers: (tickers: string[]) => void;
  isDark: boolean;
}

const COMPARE_COLORS = ['#38BDF8', '#10B981', '#F59E0B', '#F43F5E'];
const TIMEFRAME_DAYS: Record<Timeframe, number> = {
  '1M': 22,
  '3M': 64,
  '6M': 126,
  '1Y': 252,
};
const ASSET_FILTERS: Array<'All' | AssetClass> = [
  'All',
  'US Equities',
  'Indian Market',
  'Forex',
  'Crypto',
  'Futures',
];

export function CompanyComparisonView({
  overview,
  selectedCompareTickers,
  onChangeCompareTickers,
  isDark,
}: CompanyComparisonViewProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('6M');
  const [assetFilter, setAssetFilter] = useState<'All' | AssetClass>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const comparedStocks: StockEquity[] = useMemo(() => {
    const map = new Map(overview.equities.map((e) => [e.ticker, e]));
    return selectedCompareTickers
      .map((t) => map.get(t))
      .filter((e): e is StockEquity => Boolean(e));
  }, [overview.equities, selectedCompareTickers]);

  const selectableEquities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return overview.equities.filter((eq) => {
      if (assetFilter !== 'All' && eq.assetClass !== assetFilter) return false;
      if (q) {
        return (
          eq.ticker.toLowerCase().includes(q) ||
          eq.name.toLowerCase().includes(q) ||
          eq.sector.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [overview.equities, assetFilter, searchQuery]);

  const toggleTicker = (ticker: string) => {
    if (selectedCompareTickers.includes(ticker)) {
      if (selectedCompareTickers.length <= 2) return;
      onChangeCompareTickers(selectedCompareTickers.filter((t) => t !== ticker));
    } else {
      if (selectedCompareTickers.length >= 4) {
        onChangeCompareTickers([...selectedCompareTickers.slice(1), ticker]);
      } else {
        onChangeCompareTickers([...selectedCompareTickers, ticker]);
      }
    }
  };

  const indexedPerformanceConfig = useMemo(() => {
    const days = TIMEFRAME_DAYS[timeframe];
    const baseLabels =
      comparedStocks[0]?.history.slice(-days).map((p) => p.date.slice(5)) ?? [];

    const datasets = comparedStocks.map((stock, idx) => {
      const slice = stock.history.slice(-days);
      const startClose = slice[0]?.close || 1;
      return {
        label: `${stock.ticker} (Base 100)`,
        data: slice.map((pt) => Number(((pt.close / startClose) * 100).toFixed(2))),
        borderColor: COMPARE_COLORS[idx % COMPARE_COLORS.length],
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.2,
      };
    });

    return {
      type: 'line' as const,
      data: { labels: baseLabels, datasets },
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
              callback: (val: string | number) => `${Number(val).toFixed(0)}`,
            },
          },
        },
      },
    };
  }, [comparedStocks, timeframe]);

  const radarConfig = useMemo(() => {
    const clamp = (val: number, min = 0, max = 100) => Math.max(min, Math.min(max, val));

    const datasets = comparedStocks.map((stock, idx) => {
      const color = COMPARE_COLORS[idx % COMPARE_COLORS.length];
      // Normalize metrics to 0–100 comparative scores; macro/FX/Crypto without corporate fundamentals use neutral 50
      const hasEqFund = stock.fundamentals.marketCapB > 0;
      const growthScore = hasEqFund
        ? clamp(stock.fundamentals.revenueGrowthPct * 2.2 + 25)
        : clamp(stock.ytdChangePct * 1.4 + 50);
      const profitabilityScore = hasEqFund
        ? clamp(stock.fundamentals.profitMarginPct * 1.7 + 10)
        : 50;
      const valuationValueScore =
        hasEqFund && stock.fundamentals.peRatio > 0
          ? clamp(100 - stock.fundamentals.peRatio * 1.15)
          : 50;
      const riskStabilityScore = clamp(100 - stock.risk.annualizedVolPct * 1.45);
      const sharpeScore = clamp(stock.risk.sharpeRatio * 38 + 20);

      return {
        label: stock.ticker,
        data: [
          Number(growthScore.toFixed(0)),
          Number(profitabilityScore.toFixed(0)),
          Number(valuationValueScore.toFixed(0)),
          Number(riskStabilityScore.toFixed(0)),
          Number(sharpeScore.toFixed(0)),
        ],
        borderColor: color,
        backgroundColor: `${color}22`,
        borderWidth: 2,
        pointRadius: 3,
      };
    });

    return {
      type: 'radar' as const,
      data: {
        labels: [
          'Revenue Growth',
          'Profit Margin',
          'Valuation Discipline',
          'Price Stability',
          'Sharpe Efficiency',
        ],
        datasets,
      },
      options: {
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: { stepSize: 25 },
          },
        },
      },
    };
  }, [comparedStocks]);

  return (
    <div className="space-y-6">
      {/* Selector Bar */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Multi-Company Fundamental &amp; Return Comparison
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
              Select 2 to 4 equities to compare normalized return trajectories, factor balance, and financial ratios.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-lg self-start border border-transparent dark:border-[#222222]">
            {(['1M', '3M', '6M', '1Y'] as Timeframe[]).map((tf) => (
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

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {ASSET_FILTERS.map((ac) => (
              <button
                key={ac}
                type="button"
                onClick={() => setAssetFilter(ac)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                  assetFilter === ac
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                    : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {ac}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter pairs or tickers..."
              aria-label="Filter comparison instruments"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
          {selectableEquities.map((eq) => {
            const activeIndex = selectedCompareTickers.indexOf(eq.ticker);
            const active = activeIndex !== -1;
            return (
              <button
                key={eq.ticker}
                type="button"
                onClick={() => toggleTicker(eq.ticker)}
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

      {/* Chart Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Indexed Performance Trajectory ({timeframe}, Base = 100)
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Normalizes starting prices to 100 at the beginning of the selected window for apples-to-apples return comparison.
            </p>
          </div>
          <ChartCanvas
            config={indexedPerformanceConfig}
            isDark={isDark}
            heightClass="h-80"
            ariaLabel="Normalized equity performance comparison chart"
          />
        </div>

        <div className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Multi-Factor Profile Radar
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Comparative profile across growth, margins, valuation discipline, stability, and Sharpe efficiency.
            </p>
          </div>
          <ChartCanvas
            config={radarConfig}
            isDark={isDark}
            heightClass="h-80"
            ariaLabel="Multi-factor company comparison radar chart"
          />
        </div>
      </div>

      {/* Side-by-Side Indicator Matrix */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222]">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Financial &amp; Quantitative Indicator Matrix
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                <th className="py-3 px-5">Metric</th>
                {comparedStocks.map((s) => (
                  <th key={s.ticker} className="py-3 px-5 text-right font-mono text-slate-900 dark:text-[#F8FAFC]">
                    {s.ticker}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-sm">
              {[
                {
                  label: 'Company & Sector',
                  render: (s: StockEquity) => (
                    <span className="text-xs text-slate-600 dark:text-[#94A3B8]">
                      {s.sector}
                    </span>
                  ),
                },
                {
                  label: 'Current Price',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.currencySymbol ?? '$'}
                      {s.currentPrice.toFixed(s.priceDecimals ?? 2)}
                    </span>
                  ),
                },
                {
                  label: 'Market Cap ($B)',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.marketCapB > 0
                        ? `$${s.fundamentals.marketCapB.toLocaleString('en-US')}B`
                        : '—'}
                    </span>
                  ),
                },
                {
                  label: '1Y Total Return',
                  render: (s: StockEquity) => (
                    <span
                      className={`font-mono tabular-nums ${
                        s.ytdChangePct >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {s.ytdChangePct >= 0 ? '+' : ''}
                      {s.ytdChangePct.toFixed(2)}%
                    </span>
                  ),
                },
                {
                  label: 'Trailing P/E Ratio',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.peRatio > 0 ? `${s.fundamentals.peRatio.toFixed(1)}x` : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Forward P/E Ratio',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.forwardPe > 0 ? `${s.fundamentals.forwardPe.toFixed(1)}x` : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Return on Equity (ROE)',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.marketCapB > 0 ? `${s.fundamentals.roePct.toFixed(1)}%` : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Net Profit Margin',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.marketCapB > 0
                        ? `${s.fundamentals.profitMarginPct.toFixed(1)}%`
                        : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Revenue Growth (YoY)',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.marketCapB > 0
                        ? `${s.fundamentals.revenueGrowthPct >= 0 ? '+' : ''}${s.fundamentals.revenueGrowthPct.toFixed(1)}%`
                        : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Debt-to-Equity',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.fundamentals.marketCapB > 0
                        ? `${s.fundamentals.debtToEquity.toFixed(2)}x`
                        : '—'}
                    </span>
                  ),
                },
                {
                  label: 'Annualized Volatility',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.risk.annualizedVolPct.toFixed(2)}%
                    </span>
                  ),
                },
                {
                  label: 'Sharpe Ratio',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">
                      {s.risk.sharpeRatio.toFixed(2)}
                    </span>
                  ),
                },
                {
                  label: 'Beta (vs SPX)',
                  render: (s: StockEquity) => (
                    <span className="font-mono tabular-nums">{s.risk.beta.toFixed(2)}</span>
                  ),
                },
                {
                  label: 'Max Drawdown',
                  render: (s: StockEquity) => (
                    <span className="font-mono text-[#F43F5E] tabular-nums">
                      {s.risk.maxDrawdownPct.toFixed(2)}%
                    </span>
                  ),
                },
              ].map((row) => (
                <tr key={row.label} className="hover:bg-slate-50/70 dark:hover:bg-[#171717]/60">
                  <td className="py-2.5 px-5 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                    {row.label}
                  </td>
                  {comparedStocks.map((s) => (
                    <td key={`${row.label}-${s.ticker}`} className="py-2.5 px-5 text-right text-xs">
                      {row.render(s)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
