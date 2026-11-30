import { useMemo, useState } from 'react';
import { BarChart3, Download, ShieldCheck } from 'lucide-react';
import type { MarketOverviewPayload, StockEquity } from '../types/finance';
import {
  runStrategyBacktest,
  type BacktestStrategyId,
} from '../data/backtestEngine';
import { ChartCanvas } from './ChartCanvas';

interface BacktestLabViewProps {
  overview: MarketOverviewPayload;
  selectedTicker: string;
  onSelectTicker: (ticker: string) => void;
  onInspectTradingView: (ticker: string) => void;
  isDark: boolean;
}

export function BacktestLabView({
  overview,
  selectedTicker,
  onSelectTicker,
  onInspectTradingView,
  isDark,
}: BacktestLabViewProps) {
  const [strategyId, setStrategyId] = useState<BacktestStrategyId>('sma_crossover');
  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [allocationPct, setAllocationPct] = useState<number>(100);
  const [stopLossPct, setStopLossPct] = useState<number>(6);
  const [takeProfitPct, setTakeProfitPct] = useState<number>(18);
  const [feeBps, setFeeBps] = useState<number>(5);

  const activeStock: StockEquity = useMemo(
    () =>
      overview.equities.find((e) => e.ticker === selectedTicker) ?? overview.equities[0],
    [overview.equities, selectedTicker]
  );

  const result = useMemo(
    () =>
      runStrategyBacktest(activeStock.history, {
        strategyId,
        initialCapital,
        allocationPct,
        stopLossPct,
        takeProfitPct,
        feeBps,
      }),
    [
      activeStock.history,
      strategyId,
      initialCapital,
      allocationPct,
      stopLossPct,
      takeProfitPct,
      feeBps,
    ]
  );

  const equityCurveConfig = useMemo(() => {
    const labels = result.curve.map((c) => c.date.slice(5));
    return {
      type: 'line' as const,
      data: {
        labels,
        datasets: [
          {
            label: `Strategy Equity ($)`,
            data: result.curve.map((c) => c.strategyEquity),
            borderColor: isDark ? '#38BDF8' : '#0284c7',
            backgroundColor: isDark
              ? 'rgba(56, 189, 248, 0.12)'
              : 'rgba(2, 132, 199, 0.08)',
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.2,
            fill: true,
          },
          {
            label: `${activeStock.ticker} Buy & Hold ($)`,
            data: result.curve.map((c) => c.buyHoldEquity),
            borderColor: isDark ? '#94A3B8' : '#64748B',
            borderDash: [5, 4],
            backgroundColor: 'transparent',
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.2,
            fill: false,
          },
        ],
      },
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
                `$${Math.round(Number(val)).toLocaleString('en-US')}`,
            },
          },
        },
      },
    };
  }, [result.curve, activeStock.ticker, isDark]);

  const drawdownChartConfig = useMemo(() => {
    const labels = result.curve.map((c) => c.date.slice(5));
    return {
      type: 'line' as const,
      data: {
        labels,
        datasets: [
          {
            label: 'Strategy Drawdown (%)',
            data: result.curve.map((c) => c.drawdownPct),
            borderColor: '#f43f5e',
            backgroundColor: 'rgba(244, 63, 94, 0.14)',
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.15,
            fill: true,
          },
        ],
      },
      options: {
        interaction: { mode: 'index' as const, intersect: false },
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
            max: 0,
            ticks: {
              callback: (val: string | number) => `${Number(val).toFixed(1)}%`,
            },
          },
        },
      },
    };
  }, [result.curve]);

  const exportTradesCsv = () => {
    const headers = [
      'Trade_ID',
      'Ticker',
      'Strategy',
      'Entry_Date',
      'Exit_Date',
      'Entry_Price',
      'Exit_Price',
      'Return_Pct',
      'Net_PnL_USD',
      'Bars_Held',
      'Exit_Reason',
    ].join(',');
    const dec = activeStock.priceDecimals ?? 2;
    const rows = result.trades.map((t) =>
      [
        t.id,
        activeStock.ticker,
        result.strategyId,
        t.entryDate,
        t.exitDate,
        t.entryPrice.toFixed(dec),
        t.exitPrice.toFixed(dec),
        t.returnPct.toFixed(2),
        t.pnlCurrency.toFixed(2),
        t.barsHeld,
        t.exitReason,
      ].join(',')
    );
    const blob = new Blob([[headers, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FinPulse_Backtest_${activeStock.ticker}_${strategyId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dec = activeStock.priceDecimals ?? 2;
  const sym = activeStock.currencySymbol ?? '$';

  return (
    <div className="space-y-6">
      {/* Controls & Parameters */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Quantitative Strategy Backtester (252-Day Historical Simulation)
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
              Test rule-based systematic entries, stop-losses, take-profits, and prop-firm drawdown compliance across US, Indian NSE, Crypto, Forex, and Futures series.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onInspectTradingView(activeStock.ticker)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>TradingView Chart</span>
            </button>
            <button
              type="button"
              disabled={result.trades.length === 0}
              onClick={exportTradesCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg ai-cta disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Trades CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 pt-3 border-t border-slate-200 dark:border-[#222222]">
          <div className="lg:col-span-2">
            <label
              htmlFor="bt-ticker"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
            >
              Instrument
            </label>
            <select
              id="bt-ticker"
              value={activeStock.ticker}
              onChange={(e) => onSelectTicker(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              {overview.equities.map((eq) => (
                <option key={eq.ticker} value={eq.ticker}>
                  {eq.ticker} ({eq.assetClass}) — {eq.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="bt-strategy"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
            >
              Quantitative Rule
            </label>
            <select
              id="bt-strategy"
              value={strategyId}
              onChange={(e) => setStrategyId(e.target.value as BacktestStrategyId)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value="sma_crossover">SMA 20 / 50 Trend Crossover</option>
              <option value="bollinger_reversion">Bollinger 20D Mean Reversion (-1.5σ)</option>
              <option value="donchian_breakout">Donchian 20D High / 10D Low Breakout</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bt-cap"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
            >
              Simulated Capital ($)
            </label>
            <select
              id="bt-cap"
              value={initialCapital}
              onChange={(e) => setInitialCapital(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value={10000}>$10,000</option>
              <option value={25000}>$25,000</option>
              <option value={50000}>$50,000</option>
              <option value={100000}>$100,000</option>
              <option value={200000}>$200,000</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bt-alloc"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Position Size: <span className="font-mono">{allocationPct}%</span>
            </label>
            <input
              id="bt-alloc"
              type="range"
              min={20}
              max={100}
              step={10}
              value={allocationPct}
              onChange={(e) => setAllocationPct(Number(e.target.value))}
              className="w-full accent-[#38BDF8] mt-1"
            />
          </div>

          <div>
            <label
              htmlFor="bt-sl"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Stop Loss: <span className="font-mono">{stopLossPct}%</span>
            </label>
            <input
              id="bt-sl"
              type="range"
              min={2}
              max={20}
              step={1}
              value={stopLossPct}
              onChange={(e) => setStopLossPct(Number(e.target.value))}
              className="w-full accent-[#F43F5E]"
            />
          </div>

          <div>
            <label
              htmlFor="bt-tp"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Take Profit: <span className="font-mono">{takeProfitPct}%</span>
            </label>
            <input
              id="bt-tp"
              type="range"
              min={5}
              max={50}
              step={1}
              value={takeProfitPct}
              onChange={(e) => setTakeProfitPct(Number(e.target.value))}
              className="w-full accent-[#10B981]"
            />
          </div>

          <div>
            <label
              htmlFor="bt-fee"
              className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Slippage / Fee: <span className="font-mono">{feeBps} bps</span>
            </label>
            <input
              id="bt-fee"
              type="range"
              min={0}
              max={25}
              step={1}
              value={feeBps}
              onChange={(e) => setFeeBps(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
          </div>

          <div className="lg:col-span-3 flex items-center justify-between px-4 py-2 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-[#F8FAFC]">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              Prop Challenge Rule Check (5% Daily / 10% Max DD)
            </span>
            <div className="font-mono flex items-center gap-3 tabular-nums">
              <span
                className={
                  result.passedDaily5Pct
                    ? 'text-[#10B981]'
                    : 'text-[#F43F5E]'
                }
              >
                Daily {result.passedDaily5Pct ? 'PASS' : 'BREACH'} ({result.worstDayPct.toFixed(2)}%)
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  result.passedMaxDd10Pct
                    ? 'text-[#10B981]'
                    : 'text-[#F43F5E]'
                }
              >
                Total DD {result.passedMaxDd10Pct ? 'PASS' : 'BREACH'} ({result.maxDrawdownPct.toFixed(2)}%)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Performance Summary Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-[#222222]">
        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Strategy Return</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              result.totalReturnPct >= 0
                ? 'text-[#10B981]'
                : 'text-[#F43F5E]'
            }`}
          >
            {result.totalReturnPct >= 0 ? '+' : ''}
            {result.totalReturnPct.toFixed(2)}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
            End ${result.finalEquity.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Buy &amp; Hold Return</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
            {result.buyHoldReturnPct >= 0 ? '+' : ''}
            {result.buyHoldReturnPct.toFixed(2)}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
            Alpha {result.excessReturnPct >= 0 ? '+' : ''}
            {result.excessReturnPct.toFixed(2)}%
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Strategy Sharpe</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#38BDF8] tabular-nums">
            {result.sharpeRatio.toFixed(2)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E8E93]">
            Risk-free 4.2%
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Max Drawdown</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#F43F5E] tabular-nums">
            {result.maxDrawdownPct.toFixed(2)}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
            Worst Day {result.worstDayPct.toFixed(2)}%
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Win Rate</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
            {result.winRatePct.toFixed(1)}%
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
            {result.totalTrades} closed trades
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Profit Factor</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#10B981] tabular-nums">
            {result.profitFactor.toFixed(2)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E8E93]">
            Gross win / loss
          </div>
        </div>
      </section>

      {/* Equity Curve & Drawdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Equity Curve — {result.strategyName} vs. Buy &amp; Hold
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Simulated account growth across 252 trading sessions on {activeStock.ticker} ({sym}
              {activeStock.currentPrice.toFixed(dec)}).
            </p>
          </div>
          <ChartCanvas
            config={equityCurveConfig}
            isDark={isDark}
            heightClass="h-80"
            ariaLabel="Strategy backtest equity curve"
          />
        </div>

        <div className="xl:col-span-4 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Underwater Drawdown Profile
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Peak-to-trough equity decline over the backtest period.
            </p>
          </div>
          <ChartCanvas
            config={drawdownChartConfig}
            isDark={isDark}
            heightClass="h-80"
            ariaLabel="Strategy underwater drawdown profile"
          />
        </div>
      </div>

      {/* Trade Execution Ledger */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            Simulated Trade Execution Ledger ({result.trades.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-[#8E8E93]">
            Educational simulation · Non-advisory
          </span>
        </div>

        {result.trades.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
            No entry signals triggered under the current strategy and parameter configuration. Try switching rules or loosening stop/filter settings.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Entry Date</th>
                  <th className="py-3 px-4">Exit Date</th>
                  <th className="py-3 px-4 text-right">Entry Price</th>
                  <th className="py-3 px-4 text-right">Exit Price</th>
                  <th className="py-3 px-4 text-right">Return</th>
                  <th className="py-3 px-4 text-right">Net P&amp;L</th>
                  <th className="py-3 px-4 text-right">Bars</th>
                  <th className="py-3 px-4">Exit Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                {result.trades.map((tr) => (
                  <tr
                    key={tr.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#171717]/60"
                  >
                    <td className="py-3 px-4 font-mono text-slate-500 dark:text-[#8E8E93]">
                      {tr.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-[#94A3B8]">
                      {tr.entryDate}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-[#94A3B8]">
                      {tr.exitDate}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {sym}
                      {tr.entryPrice.toFixed(dec)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {sym}
                      {tr.exitPrice.toFixed(dec)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        tr.returnPct >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {tr.returnPct >= 0 ? '+' : ''}
                      {tr.returnPct.toFixed(2)}%
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        tr.pnlCurrency >= 0
                          ? 'text-[#10B981]'
                          : 'text-[#F43F5E]'
                      }`}
                    >
                      {tr.pnlCurrency >= 0 ? '+' : ''}$
                      {tr.pnlCurrency.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {tr.barsHeld}d
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-[#94A3B8]">
                      {tr.exitReason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
