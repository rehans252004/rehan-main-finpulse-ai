import { useMemo, useState } from 'react';
import {
  BarChart3,
  Cpu,
  Download,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { MarketOverviewPayload, StockEquity } from '../types/finance';
import {
  DEFAULT_ALGO_CONFIG,
  runAlgorithmicGridSweep,
  runStrategyBacktest,
  type AlgoIndicator,
  type AlgoRuleConfig,
  type BacktestConfig,
  type BacktestStrategyId,
  type ExecutionDirection,
  type OptimizationCandidate,
  type SizingMode,
  type StopMode,
} from '../data/backtestEngine';
import { ChartCanvas } from './ChartCanvas';

interface BacktestLabViewProps {
  overview: MarketOverviewPayload;
  selectedTicker: string;
  onSelectTicker: (ticker: string) => void;
  onInspectTradingView: (ticker: string) => void;
  isDark: boolean;
}

type PresetStrategyId = Exclude<BacktestStrategyId, 'algo_custom'>;

const PRESET_OPTIONS: Array<{ id: PresetStrategyId; label: string }> = [
  { id: 'sma_crossover', label: 'SMA 20 / 50 Trend Crossover' },
  { id: 'ema_macd_momentum', label: 'EMA 12 / 26 + MACD Momentum' },
  { id: 'rsi_reversion', label: 'RSI(14) Oversold Mean Reversion' },
  { id: 'bollinger_reversion', label: 'Bollinger 20D Mean Reversion (-1.5σ)' },
  { id: 'donchian_breakout', label: 'Donchian 20D High / 10D Low Breakout' },
];

const ALGO_SIGNAL_OPTIONS: Array<{ id: AlgoIndicator; label: string }> = [
  { id: 'ema_cross', label: 'EMA Fast / Slow Crossover' },
  { id: 'sma_cross', label: 'SMA Fast / Slow Crossover' },
  { id: 'rsi_14', label: 'RSI Mean-Reversion Thresholds' },
  { id: 'macd_hist', label: 'MACD Histogram Momentum Flip' },
  { id: 'bb_band', label: 'Bollinger Band Deviation Reversion' },
  { id: 'donchian_breakout', label: 'Donchian Channel Breakout' },
];

export function BacktestLabView({
  overview,
  selectedTicker,
  onSelectTicker,
  onInspectTradingView,
  isDark,
}: BacktestLabViewProps) {
  const [labMode, setLabMode] = useState<'preset' | 'algo'>('preset');
  const [presetStrategyId, setPresetStrategyId] =
    useState<PresetStrategyId>('sma_crossover');
  const [algoConfig, setAlgoConfig] = useState<AlgoRuleConfig>(DEFAULT_ALGO_CONFIG);

  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [allocationPct, setAllocationPct] = useState<number>(100);
  const [stopLossPct, setStopLossPct] = useState<number>(6);
  const [takeProfitPct, setTakeProfitPct] = useState<number>(18);
  const [feeBps, setFeeBps] = useState<number>(5);

  const [sweepResults, setSweepResults] = useState<OptimizationCandidate[] | null>(
    null
  );
  const [sweepScopeKey, setSweepScopeKey] = useState<string>('');
  const [appliedCandidateId, setAppliedCandidateId] = useState<string | null>(null);

  const activeStock: StockEquity = useMemo(
    () =>
      overview.equities.find((e) => e.ticker === selectedTicker) ?? overview.equities[0],
    [overview.equities, selectedTicker]
  );

  const strategyId: BacktestStrategyId =
    labMode === 'algo' ? 'algo_custom' : presetStrategyId;

  const currentConfig: BacktestConfig = useMemo(
    () => ({
      strategyId,
      initialCapital,
      allocationPct,
      stopLossPct,
      takeProfitPct,
      feeBps,
      algo: algoConfig,
    }),
    [
      strategyId,
      initialCapital,
      allocationPct,
      stopLossPct,
      takeProfitPct,
      feeBps,
      algoConfig,
    ]
  );

  const result = useMemo(
    () => runStrategyBacktest(activeStock.history, currentConfig),
    [activeStock.history, currentConfig]
  );

  const currentScopeKey = `${activeStock.ticker}:${algoConfig.primarySignal}:${algoConfig.direction}`;
  const visibleSweepResults =
    sweepResults && sweepScopeKey === currentScopeKey ? sweepResults : null;

  const updateAlgo = <K extends keyof AlgoRuleConfig>(
    key: K,
    value: AlgoRuleConfig[K]
  ) => {
    setAppliedCandidateId(null);
    setAlgoConfig((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'fastPeriod' && next.fastPeriod >= next.slowPeriod - 2) {
        next.slowPeriod = Math.min(60, next.fastPeriod + 3);
      }
      if (key === 'slowPeriod' && next.slowPeriod <= next.fastPeriod + 2) {
        next.fastPeriod = Math.max(3, next.slowPeriod - 3);
      }
      return next;
    });
  };

  const handleRunSweep = () => {
    const candidates = runAlgorithmicGridSweep(activeStock.history, {
      ...currentConfig,
      strategyId: 'algo_custom',
    });
    setSweepResults(candidates);
    setSweepScopeKey(currentScopeKey);
    setAppliedCandidateId(null);
  };

  const handleApplyCandidate = (candidate: OptimizationCandidate) => {
    setLabMode('algo');
    setAlgoConfig((prev) => ({
      ...prev,
      fastPeriod: candidate.fastPeriod,
      slowPeriod: candidate.slowPeriod,
      atrMultiplier: candidate.atrMultiplier,
    }));
    setStopLossPct(candidate.stopLossPct);
    setAppliedCandidateId(candidate.id);
  };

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
      'Side',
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
        t.side,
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

  const usesLookbackPeriods =
    algoConfig.primarySignal === 'ema_cross' ||
    algoConfig.primarySignal === 'sma_cross' ||
    algoConfig.primarySignal === 'macd_hist' ||
    algoConfig.primarySignal === 'donchian_breakout';

  return (
    <div className="space-y-6">
      {/* Controls & Parameters */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Quantitative &amp; Algorithmic Strategy Backtester (252-Day Historical Simulation)
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
              Run quantitative presets or build multi-factor algorithmic Long/Short strategies with ATR trailing stops, volatility-targeted sizing, and parameter grid optimization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] p-0.5"
              role="group"
              aria-label="Backtest mode"
            >
              <button
                type="button"
                onClick={() => setLabMode('preset')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  labMode === 'preset'
                    ? 'bg-white dark:bg-[#171717] text-slate-900 dark:text-[#F8FAFC] shadow-sm border border-slate-200 dark:border-[#333333]'
                    : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                Preset Rules
              </button>
              <button
                type="button"
                onClick={() => setLabMode('algo')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  labMode === 'algo'
                    ? 'bg-sky-500/15 text-sky-600 dark:text-[#38BDF8] border border-sky-500/30'
                    : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Algorithmic Lab</span>
              </button>
            </div>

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

        {/* Core Capital, Instrument & Risk Strip */}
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

          {labMode === 'preset' ? (
            <div className="lg:col-span-2">
              <label
                htmlFor="bt-strategy"
                className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
              >
                Quantitative Rule
              </label>
              <select
                id="bt-strategy"
                value={presetStrategyId}
                onChange={(e) => setPresetStrategyId(e.target.value as PresetStrategyId)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                {PRESET_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="bt-algo-signal"
                  className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
                >
                  Primary Algorithm
                </label>
                <select
                  id="bt-algo-signal"
                  value={algoConfig.primarySignal}
                  onChange={(e) =>
                    updateAlgo('primarySignal', e.target.value as AlgoIndicator)
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                >
                  {ALGO_SIGNAL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="bt-algo-dir"
                  className="block text-xs font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5"
                >
                  Execution Direction
                </label>
                <select
                  id="bt-algo-dir"
                  value={algoConfig.direction}
                  onChange={(e) =>
                    updateAlgo('direction', e.target.value as ExecutionDirection)
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                >
                  <option value="long_short">Long &amp; Short (Bidirectional)</option>
                  <option value="long_only">Long Only</option>
                  <option value="short_only">Short Only</option>
                </select>
              </div>
            </>
          )}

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
              {labMode === 'algo' && algoConfig.sizingMode === 'vol_targeted'
                ? 'Max Allocation Cap:'
                : 'Position Size:'}{' '}
              <span className="font-mono">{allocationPct}%</span>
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
              {labMode === 'algo' && algoConfig.stopMode === 'atr_trailing'
                ? 'Hard Max Stop:'
                : 'Stop Loss:'}{' '}
              <span className="font-mono">{stopLossPct}%</span>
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

          <div className="lg:col-span-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-[#F8FAFC]">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              Prop Challenge Rule Check (5% Daily / 10% Max DD)
            </span>
            <div className="font-mono flex items-center gap-3 tabular-nums">
              <span
                className={
                  result.passedDaily5Pct ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }
              >
                Daily {result.passedDaily5Pct ? 'PASS' : 'BREACH'} ({result.worstDayPct.toFixed(2)}%)
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  result.passedMaxDd10Pct ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }
              >
                Total DD {result.passedMaxDd10Pct ? 'PASS' : 'BREACH'} ({result.maxDrawdownPct.toFixed(2)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Algorithmic Strategy Lab Builder */}
        {labMode === 'algo' && (
          <div className="pt-4 border-t border-slate-200 dark:border-[#222222] space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Signal Parameters */}
              <div className="lg:col-span-4 p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-[#F8FAFC]">
                  Signal Lookback &amp; Thresholds
                </div>

                {usesLookbackPeriods && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="algo-fast"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Fast Window:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.fastPeriod}d
                        </span>
                      </label>
                      <input
                        id="algo-fast"
                        type="range"
                        min={5}
                        max={25}
                        step={1}
                        value={algoConfig.fastPeriod}
                        onChange={(e) =>
                          updateAlgo('fastPeriod', Number(e.target.value))
                        }
                        className="w-full accent-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="algo-slow"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Slow Window:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.slowPeriod}d
                        </span>
                      </label>
                      <input
                        id="algo-slow"
                        type="range"
                        min={15}
                        max={60}
                        step={1}
                        value={algoConfig.slowPeriod}
                        onChange={(e) =>
                          updateAlgo('slowPeriod', Number(e.target.value))
                        }
                        className="w-full accent-[#38BDF8]"
                      />
                    </div>
                  </div>
                )}

                {algoConfig.primarySignal === 'rsi_14' && (
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="algo-rsi-p"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Period:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.rsiPeriod}
                        </span>
                      </label>
                      <input
                        id="algo-rsi-p"
                        type="range"
                        min={7}
                        max={21}
                        step={1}
                        value={algoConfig.rsiPeriod}
                        onChange={(e) =>
                          updateAlgo('rsiPeriod', Number(e.target.value))
                        }
                        className="w-full accent-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="algo-rsi-os"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Long &le;{' '}
                        <span className="font-mono text-[#10B981]">
                          {algoConfig.rsiOversold}
                        </span>
                      </label>
                      <input
                        id="algo-rsi-os"
                        type="range"
                        min={20}
                        max={45}
                        step={1}
                        value={algoConfig.rsiOversold}
                        onChange={(e) =>
                          updateAlgo('rsiOversold', Number(e.target.value))
                        }
                        className="w-full accent-[#10B981]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="algo-rsi-ob"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Short &ge;{' '}
                        <span className="font-mono text-[#F43F5E]">
                          {algoConfig.rsiOverbought}
                        </span>
                      </label>
                      <input
                        id="algo-rsi-ob"
                        type="range"
                        min={55}
                        max={82}
                        step={1}
                        value={algoConfig.rsiOverbought}
                        onChange={(e) =>
                          updateAlgo('rsiOverbought', Number(e.target.value))
                        }
                        className="w-full accent-[#F43F5E]"
                      />
                    </div>
                  </div>
                )}

                {algoConfig.primarySignal === 'bb_band' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="algo-bb-p"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        BB Period:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.bbPeriod}d
                        </span>
                      </label>
                      <input
                        id="algo-bb-p"
                        type="range"
                        min={10}
                        max={40}
                        step={1}
                        value={algoConfig.bbPeriod}
                        onChange={(e) =>
                          updateAlgo('bbPeriod', Number(e.target.value))
                        }
                        className="w-full accent-[#38BDF8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="algo-bb-sd"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Band Width:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.bbStdDev.toFixed(1)}σ
                        </span>
                      </label>
                      <input
                        id="algo-bb-sd"
                        type="range"
                        min={1.0}
                        max={2.6}
                        step={0.1}
                        value={algoConfig.bbStdDev}
                        onChange={(e) =>
                          updateAlgo('bbStdDev', Number(e.target.value))
                        }
                        className="w-full accent-[#38BDF8]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirmation Filters */}
              <div className="lg:col-span-4 p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-2.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-[#F8FAFC]">
                  Multi-Factor Confirmation Filters
                </div>
                <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={algoConfig.confirmWithMacd}
                    onChange={(e) => updateAlgo('confirmWithMacd', e.target.checked)}
                    className="rounded border-slate-300 dark:border-[#333333] accent-[#38BDF8]"
                  />
                  <span>MACD Histogram Directional Alignment</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={algoConfig.confirmWithRsiFilter}
                    onChange={(e) =>
                      updateAlgo('confirmWithRsiFilter', e.target.checked)
                    }
                    className="rounded border-slate-300 dark:border-[#333333] accent-[#38BDF8]"
                  />
                  <span>RSI Anti-Extreme Guard (&le;74 Long / &ge;26 Short)</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={algoConfig.confirmWithVolume}
                    onChange={(e) =>
                      updateAlgo('confirmWithVolume', e.target.checked)
                    }
                    className="rounded border-slate-300 dark:border-[#333333] accent-[#38BDF8]"
                  />
                  <span>Volume Confirmation (&ge; 1.15x 20D Avg)</span>
                </label>
              </div>

              {/* Risk & Position Sizing Engine */}
              <div className="lg:col-span-4 p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-[#F8FAFC]">
                  Dynamic Stop &amp; Sizing Engine
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="algo-stop-mode"
                      className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1"
                    >
                      Stop Engine
                    </label>
                    <select
                      id="algo-stop-mode"
                      value={algoConfig.stopMode}
                      onChange={(e) =>
                        updateAlgo('stopMode', e.target.value as StopMode)
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC]"
                    >
                      <option value="atr_trailing">ATR(14) Trailing</option>
                      <option value="fixed_pct">Fixed % Stop</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="algo-size-mode"
                      className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1"
                    >
                      Position Sizing
                    </label>
                    <select
                      id="algo-size-mode"
                      value={algoConfig.sizingMode}
                      onChange={(e) =>
                        updateAlgo('sizingMode', e.target.value as SizingMode)
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC]"
                    >
                      <option value="vol_targeted">Volatility-Targeted</option>
                      <option value="fixed_pct">Fixed % Allocation</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {algoConfig.stopMode === 'atr_trailing' && (
                    <div>
                      <label
                        htmlFor="algo-atr-mult"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        ATR Multiplier:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.atrMultiplier.toFixed(1)}x
                        </span>
                      </label>
                      <input
                        id="algo-atr-mult"
                        type="range"
                        min={1.0}
                        max={3.5}
                        step={0.1}
                        value={algoConfig.atrMultiplier}
                        onChange={(e) =>
                          updateAlgo('atrMultiplier', Number(e.target.value))
                        }
                        className="w-full accent-[#F43F5E]"
                      />
                    </div>
                  )}

                  {algoConfig.sizingMode === 'vol_targeted' && (
                    <div>
                      <label
                        htmlFor="algo-risk-budget"
                        className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1 tabular-nums"
                      >
                        Daily Risk Budget:{' '}
                        <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                          {algoConfig.targetRiskPct.toFixed(2)}%
                        </span>
                      </label>
                      <input
                        id="algo-risk-budget"
                        type="range"
                        min={0.5}
                        max={3.0}
                        step={0.25}
                        value={algoConfig.targetRiskPct}
                        onChange={(e) =>
                          updateAlgo('targetRiskPct', Number(e.target.value))
                        }
                        className="w-full accent-[#38BDF8]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Compiled Algorithm Specification & Grid Sweep Action Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
              <div className="space-y-1 font-mono text-[11px] text-slate-600 dark:text-[#94A3B8]">
                {result.algorithmSpec.map((line) => (
                  <div key={line} className="leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAlgoConfig(DEFAULT_ALGO_CONFIG);
                    setAppliedCandidateId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#171717] whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunSweep}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#38BDF8] text-slate-950 hover:bg-sky-300 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Parameter Grid Sweep</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Compact Rule Readout when in Preset Mode */}
        {labMode === 'preset' && (
          <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] font-mono text-[11px] text-slate-600 dark:text-[#94A3B8] space-y-0.5">
            {result.algorithmSpec.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        )}
      </section>

      {/* Parameter Grid Sweep Optimizer Results */}
      {labMode === 'algo' && visibleSweepResults && (
        <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#222222] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Algorithmic Parameter Optimization Grid — {activeStock.ticker}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Top 8 configurations ranked by risk-adjusted Sharpe Ratio across Fast/Slow windows and ATR multipliers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSweepResults(null)}
              className="text-xs text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]"
            >
              Dismiss
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                  <th className="py-2.5 px-4">Rank</th>
                  <th className="py-2.5 px-4">Configuration</th>
                  <th className="py-2.5 px-4 text-right">Return</th>
                  <th className="py-2.5 px-4 text-right">Sharpe</th>
                  <th className="py-2.5 px-4 text-right">Max DD</th>
                  <th className="py-2.5 px-4 text-right">Win Rate</th>
                  <th className="py-2.5 px-4 text-right">Profit Factor</th>
                  <th className="py-2.5 px-4 text-right">Trades</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                {visibleSweepResults.map((cand, idx) => {
                  const isApplied = appliedCandidateId === cand.id;
                  return (
                    <tr
                      key={cand.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#171717]/60"
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-[#8E8E93]">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-800 dark:text-[#F8FAFC]">
                        {cand.label}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums ${
                          cand.totalReturnPct >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F43F5E]'
                        }`}
                      >
                        {cand.totalReturnPct >= 0 ? '+' : ''}
                        {cand.totalReturnPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#38BDF8] tabular-nums">
                        {cand.sharpeRatio.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#F43F5E] tabular-nums">
                        {cand.maxDrawdownPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {cand.winRatePct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#10B981] tabular-nums">
                        {cand.profitFactor.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {cand.totalTrades}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleApplyCandidate(cand)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                            isApplied
                              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40'
                              : 'border border-slate-200 dark:border-[#333333] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]'
                          }`}
                        >
                          {isApplied ? 'Applied' : 'Apply'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Primary Performance Summary Strip */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-[#222222]">
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Strategy Return
            </div>
            <div
              className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                result.totalReturnPct >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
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
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Buy &amp; Hold Return
            </div>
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
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Strategy Sharpe
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#38BDF8] tabular-nums">
              {result.sharpeRatio.toFixed(2)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E8E93]">
              Risk-free 4.2%
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Max Drawdown
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#F43F5E] tabular-nums">
              {result.maxDrawdownPct.toFixed(2)}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
              Worst Day {result.worstDayPct.toFixed(2)}%
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Win Rate
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {result.winRatePct.toFixed(1)}%
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {result.totalTrades} closed trades
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Profit Factor
            </div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#10B981] tabular-nums">
              {result.profitFactor.toFixed(2)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E8E93]">
              Gross win / loss
            </div>
          </div>
        </div>

        {/* Institutional Algorithmic Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 border-t border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#222222] text-xs">
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-[#8E8E93]">Sortino Ratio</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {result.sortinoRatio.toFixed(2)}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-[#8E8E93]">Calmar Ratio</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {result.calmarRatio.toFixed(2)}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-[#8E8E93]">
              Expectancy / Trade
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                result.expectancyCurrency >= 0
                  ? 'text-[#10B981]'
                  : 'text-[#F43F5E]'
              }`}
            >
              {result.expectancyCurrency >= 0 ? '+' : '-'}$
              {Math.abs(result.expectancyCurrency).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-[#8E8E93]">Avg Hold Time</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {result.avgBarsHeld.toFixed(1)}d
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-[#8E8E93]">
              Long / Short Split
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              <span className="text-[#10B981]">{result.longTrades}L</span>
              {' / '}
              <span className="text-[#F43F5E]">{result.shortTrades}S</span>
            </span>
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
                  <th className="py-3 px-4">Side</th>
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
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${
                          tr.side === 'LONG'
                            ? 'bg-emerald-500/15 text-[#10B981]'
                            : 'bg-rose-500/15 text-[#F43F5E]'
                        }`}
                      >
                        {tr.side}
                      </span>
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
                        tr.returnPct >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    >
                      {tr.returnPct >= 0 ? '+' : ''}
                      {tr.returnPct.toFixed(2)}%
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        tr.pnlCurrency >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    >
                      {tr.pnlCurrency >= 0 ? '+' : '-'}$
                      {Math.abs(tr.pnlCurrency).toLocaleString('en-US', {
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
