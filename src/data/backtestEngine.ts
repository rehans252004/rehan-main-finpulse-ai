import type { DailyPricePoint } from '../types/finance';

export type BacktestStrategyId =
  | 'sma_crossover'
  | 'ema_macd_momentum'
  | 'rsi_reversion'
  | 'bollinger_reversion'
  | 'donchian_breakout'
  | 'algo_custom';

export type ExecutionDirection = 'long_only' | 'short_only' | 'long_short';
export type StopMode = 'fixed_pct' | 'atr_trailing';
export type SizingMode = 'fixed_pct' | 'vol_targeted';

export type AlgoIndicator =
  | 'ema_cross'
  | 'sma_cross'
  | 'rsi_14'
  | 'macd_hist'
  | 'bb_band'
  | 'donchian_breakout';

export interface AlgoRuleConfig {
  direction: ExecutionDirection;
  fastPeriod: number;
  slowPeriod: number;
  rsiPeriod: number;
  rsiOversold: number;
  rsiOverbought: number;
  bbPeriod: number;
  bbStdDev: number;
  primarySignal: AlgoIndicator;
  confirmWithMacd: boolean;
  confirmWithRsiFilter: boolean;
  confirmWithVolume: boolean;
  stopMode: StopMode;
  atrMultiplier: number;
  sizingMode: SizingMode;
  targetRiskPct: number;
}

export interface BacktestConfig {
  strategyId: BacktestStrategyId;
  initialCapital: number;
  allocationPct: number;
  stopLossPct: number;
  takeProfitPct: number;
  feeBps: number;
  algo?: AlgoRuleConfig;
}

export interface BacktestTrade {
  id: number;
  side: 'LONG' | 'SHORT';
  entryDate: string;
  exitDate: string;
  entryPrice: number;
  exitPrice: number;
  returnPct: number;
  pnlCurrency: number;
  barsHeld: number;
  exitReason:
    | 'Signal'
    | 'Stop Loss'
    | 'ATR Trailing Stop'
    | 'Take Profit'
    | 'End of Window';
}

export interface BacktestCurvePoint {
  date: string;
  strategyEquity: number;
  buyHoldEquity: number;
  drawdownPct: number;
}

export interface BacktestResult {
  strategyId: BacktestStrategyId;
  strategyName: string;
  totalReturnPct: number;
  buyHoldReturnPct: number;
  excessReturnPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  expectancyCurrency: number;
  avgBarsHeld: number;
  maxDrawdownPct: number;
  worstDayPct: number;
  winRatePct: number;
  profitFactor: number;
  totalTrades: number;
  longTrades: number;
  shortTrades: number;
  finalEquity: number;
  passedDaily5Pct: boolean;
  passedMaxDd10Pct: boolean;
  curve: BacktestCurvePoint[];
  trades: BacktestTrade[];
  algorithmSpec: string[];
}

export interface OptimizationCandidate {
  id: string;
  label: string;
  fastPeriod: number;
  slowPeriod: number;
  atrMultiplier: number;
  stopLossPct: number;
  totalReturnPct: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
  winRatePct: number;
  profitFactor: number;
  totalTrades: number;
}

export const DEFAULT_ALGO_CONFIG: AlgoRuleConfig = {
  direction: 'long_short',
  fastPeriod: 12,
  slowPeriod: 26,
  rsiPeriod: 14,
  rsiOversold: 34,
  rsiOverbought: 68,
  bbPeriod: 20,
  bbStdDev: 1.6,
  primarySignal: 'ema_cross',
  confirmWithMacd: true,
  confirmWithRsiFilter: true,
  confirmWithVolume: false,
  stopMode: 'atr_trailing',
  atrMultiplier: 1.8,
  sizingMode: 'vol_targeted',
  targetRiskPct: 1.25,
};

const STRATEGY_NAMES: Record<BacktestStrategyId, string> = {
  sma_crossover: 'SMA 20 / 50 Trend Crossover',
  ema_macd_momentum: 'EMA 12 / 26 + MACD Momentum',
  rsi_reversion: 'RSI(14) Oversold Mean Reversion',
  bollinger_reversion: 'Bollinger 20D Mean Reversion',
  donchian_breakout: 'Donchian 20D / 10D Breakout',
  algo_custom: 'Custom Algorithmic Strategy',
};

function computeSmaSeries(values: number[], period: number): Array<number | null> {
  const p = Math.max(2, Math.floor(period));
  const out: Array<number | null> = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= p) sum -= values[i - p];
    if (i >= p - 1) out[i] = sum / p;
  }
  return out;
}

function computeEmaSeries(values: number[], period: number): Array<number | null> {
  const p = Math.max(2, Math.floor(period));
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < p) return out;
  const k = 2 / (p + 1);
  let ema = values.slice(0, p).reduce((a, b) => a + b, 0) / p;
  out[p - 1] = ema;
  for (let i = p; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function computeRsiSeries(values: number[], period: number): Array<number | null> {
  const p = Math.max(2, Math.floor(period));
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= p) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= p; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= p;
  avgLoss /= p;
  out[p] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = p + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (p - 1) + gain) / p;
    avgLoss = (avgLoss * (p - 1) + loss) / p;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function computeAtrSeries(history: DailyPricePoint[], period = 14): number[] {
  const atr = new Array<number>(history.length).fill(0);
  if (history.length === 0) return atr;
  const trs = history.map((bar, i) => {
    if (i === 0) return Math.max(0.0001, bar.high - bar.low);
    const prevClose = history[i - 1].close;
    return Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - prevClose),
      Math.abs(bar.low - prevClose),
      0.0001
    );
  });
  let rolling = 0;
  for (let i = 0; i < trs.length; i++) {
    rolling += trs[i];
    if (i >= period) rolling -= trs[i - period];
    const denom = Math.min(i + 1, period);
    atr[i] = rolling / denom;
  }
  return atr;
}

function rollingMeanAndStd(values: number[], endIdx: number, window: number) {
  const start = Math.max(0, endIdx - window + 1);
  const slice = values.slice(start, endIdx + 1);
  const mean = slice.reduce((a, b) => a + b, 0) / Math.max(1, slice.length);
  const variance =
    slice.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) /
    Math.max(1, slice.length);
  return { mean, std: Math.sqrt(variance) };
}

function buildAlgorithmSpec(
  strategyId: BacktestStrategyId,
  config: BacktestConfig
): string[] {
  if (strategyId !== 'algo_custom') {
    const presetSpecs: Record<Exclude<BacktestStrategyId, 'algo_custom'>, string[]> = {
      sma_crossover: [
        'SIGNAL: LONG when SMA(20) crosses above SMA(50); EXIT when SMA(20) < SMA(50)',
        `RISK: Fixed Stop -${config.stopLossPct}% | Take Profit +${config.takeProfitPct}% | Size ${config.allocationPct}%`,
      ],
      ema_macd_momentum: [
        'SIGNAL: LONG when EMA(12) > EMA(26) AND MACD Histogram > 0; EXIT on MACD < 0 or EMA cross down',
        `RISK: Fixed Stop -${config.stopLossPct}% | Take Profit +${config.takeProfitPct}% | Fee ${config.feeBps} bps`,
      ],
      rsi_reversion: [
        'SIGNAL: LONG when RSI(14) < 32 (oversold); EXIT when RSI(14) >= 58',
        `RISK: Fixed Stop -${config.stopLossPct}% | Take Profit +${config.takeProfitPct}% | Fee ${config.feeBps} bps`,
      ],
      bollinger_reversion: [
        'SIGNAL: LONG when Close < BB_Lower(20, 1.5σ); EXIT when Close >= SMA(20)',
        `RISK: Fixed Stop -${config.stopLossPct}% | Take Profit +${config.takeProfitPct}% | Fee ${config.feeBps} bps`,
      ],
      donchian_breakout: [
        'SIGNAL: LONG on Close > High(20D); EXIT on Close < Low(10D)',
        `RISK: Fixed Stop -${config.stopLossPct}% | Take Profit +${config.takeProfitPct}% | Fee ${config.feeBps} bps`,
      ],
    };
    return presetSpecs[strategyId];
  }

  const a = config.algo ?? DEFAULT_ALGO_CONFIG;
  const sigLabel =
    a.primarySignal === 'ema_cross'
      ? `EMA(${a.fastPeriod}) / EMA(${a.slowPeriod}) Crossover`
      : a.primarySignal === 'sma_cross'
        ? `SMA(${a.fastPeriod}) / SMA(${a.slowPeriod}) Crossover`
        : a.primarySignal === 'rsi_14'
          ? `RSI(${a.rsiPeriod}) Thresholds (${a.rsiOversold}/${a.rsiOverbought})`
          : a.primarySignal === 'macd_hist'
            ? `MACD(${a.fastPeriod},${a.slowPeriod},9) Histogram Flip`
            : a.primarySignal === 'bb_band'
              ? `Bollinger(${a.bbPeriod}, ${a.bbStdDev}σ) Band Reversion`
              : `Donchian(${a.slowPeriod}D / ${a.fastPeriod}D) Breakout`;

  const filters: string[] = [];
  if (a.confirmWithMacd) filters.push('MACD_Hist Alignment');
  if (a.confirmWithRsiFilter) filters.push(`RSI(${a.rsiPeriod}) Anti-Extreme Guard`);
  if (a.confirmWithVolume) filters.push('Volume >= 1.15x Avg20');

  const stopStr =
    a.stopMode === 'atr_trailing'
      ? `ATR(14) x ${a.atrMultiplier.toFixed(1)} Trailing Stop`
      : `Fixed Stop -${config.stopLossPct}%`;

  const sizeStr =
    a.sizingMode === 'vol_targeted'
      ? `Vol-Targeted (${a.targetRiskPct}% daily risk budget, cap ${config.allocationPct}%)`
      : `Fixed Allocation ${config.allocationPct}%`;

  return [
    `EXECUTION: ${a.direction.replace('_', ' ').toUpperCase()} | PRIMARY: ${sigLabel}`,
    `FILTERS: ${filters.length > 0 ? filters.join(' + ') : 'None (Pure Primary Signal)'}`,
    `RISK & SIZING: ${stopStr} | TP +${config.takeProfitPct}% | ${sizeStr} | Fee ${config.feeBps} bps`,
  ];
}

export function runStrategyBacktest(
  history: DailyPricePoint[],
  config: BacktestConfig
): BacktestResult {
  const {
    strategyId,
    initialCapital,
    allocationPct,
    stopLossPct,
    takeProfitPct,
    feeBps,
  } = config;
  const algo = config.algo ?? DEFAULT_ALGO_CONFIG;
  const algorithmSpec = buildAlgorithmSpec(strategyId, config);

  if (history.length < 30) {
    return {
      strategyId,
      strategyName: STRATEGY_NAMES[strategyId],
      totalReturnPct: 0,
      buyHoldReturnPct: 0,
      excessReturnPct: 0,
      sharpeRatio: 0,
      sortinoRatio: 0,
      calmarRatio: 0,
      expectancyCurrency: 0,
      avgBarsHeld: 0,
      maxDrawdownPct: 0,
      worstDayPct: 0,
      winRatePct: 0,
      profitFactor: 0,
      totalTrades: 0,
      longTrades: 0,
      shortTrades: 0,
      finalEquity: initialCapital,
      passedDaily5Pct: true,
      passedMaxDd10Pct: true,
      curve: [],
      trades: [],
      algorithmSpec,
    };
  }

  const closes = history.map((h) => h.close);
  const volumes = history.map((h) => h.volume);
  const feeRate = Math.max(0, feeBps) / 10000;
  const maxAlloc = Math.min(1, Math.max(0.1, allocationPct / 100));

  // Precompute technical series
  const fastP = Math.max(3, Math.min(algo.fastPeriod, algo.slowPeriod - 2));
  const slowP = Math.max(fastP + 2, algo.slowPeriod);
  const smaFast = computeSmaSeries(closes, fastP);
  const smaSlow = computeSmaSeries(closes, slowP);
  const emaFast = computeEmaSeries(closes, fastP);
  const emaSlow = computeEmaSeries(closes, slowP);
  const ema12 = computeEmaSeries(closes, 12);
  const ema26 = computeEmaSeries(closes, 26);

  const macdLine = closes.map((_, i) =>
    ema12[i] !== null && ema26[i] !== null ? ema12[i]! - ema26[i]! : 0
  );
  const macdSignal = computeEmaSeries(macdLine, 9);
  const macdHist = macdLine.map((v, i) =>
    macdSignal[i] !== null ? v - macdSignal[i]! : 0
  );

  const rsiSeries = computeRsiSeries(closes, algo.rsiPeriod);
  const atrSeries = computeAtrSeries(history, 14);
  const volAvg20 = computeSmaSeries(volumes, 20);

  let equity = initialCapital;
  let peakEquity = initialCapital;
  let maxDd = 0;
  let worstDayPct = 0;

  let positionSide: 'LONG' | 'SHORT' | null = null;
  let entryIdx = 0;
  let entryPrice = 0;
  let entryDate = '';
  let positionCapital = 0;
  let trailingStopPrice = 0;
  let entryFeePaid = 0;

  const curve: BacktestCurvePoint[] = [];
  const trades: BacktestTrade[] = [];
  const dailyStratReturns: number[] = [];

  const startPrice = closes[0] || 1;
  let prevEquity = initialCapital;

  const warmup = strategyId === 'algo_custom' ? Math.max(26, slowP) : 20;

  for (let i = 0; i < history.length; i++) {
    const bar = history[i];
    const prevClose = i > 0 ? history[i - 1].close : bar.close;

    // 1) Mark-to-market active position
    if (positionSide && i > 0 && prevClose > 0) {
      const rawStepRet = (bar.close - prevClose) / prevClose;
      const signedRet = positionSide === 'LONG' ? rawStepRet : -rawStepRet;
      const pnlStep = positionCapital * signedRet;
      equity += pnlStep;
      positionCapital = Math.max(0, positionCapital + pnlStep);
    }

    // 2) Evaluate Exit Rules
    if (positionSide) {
      const rawMovePct = ((bar.close - entryPrice) / entryPrice) * 100;
      const openReturnPct = positionSide === 'LONG' ? rawMovePct : -rawMovePct;

      // Update ATR trailing stop ratchet
      if (strategyId === 'algo_custom' && algo.stopMode === 'atr_trailing') {
        const dist = atrSeries[i] * algo.atrMultiplier;
        if (positionSide === 'LONG') {
          trailingStopPrice = Math.max(trailingStopPrice, bar.close - dist);
        } else {
          trailingStopPrice = Math.min(trailingStopPrice, bar.close + dist);
        }
      }

      let exitReason: BacktestTrade['exitReason'] | null = null;

      if (
        strategyId === 'algo_custom' &&
        algo.stopMode === 'atr_trailing' &&
        ((positionSide === 'LONG' && bar.close <= trailingStopPrice) ||
          (positionSide === 'SHORT' && bar.close >= trailingStopPrice))
      ) {
        exitReason = 'ATR Trailing Stop';
      } else if (stopLossPct > 0 && openReturnPct <= -stopLossPct) {
        exitReason = 'Stop Loss';
      } else if (takeProfitPct > 0 && openReturnPct >= takeProfitPct) {
        exitReason = 'Take Profit';
      } else if (i === history.length - 1) {
        exitReason = 'End of Window';
      } else if (strategyId === 'sma_crossover') {
        if (bar.sma20 !== null && bar.sma50 !== null && bar.sma20 < bar.sma50) {
          exitReason = 'Signal';
        }
      } else if (strategyId === 'ema_macd_momentum') {
        if (
          ema12[i] !== null &&
          ema26[i] !== null &&
          (ema12[i]! < ema26[i]! || macdHist[i] < 0)
        ) {
          exitReason = 'Signal';
        }
      } else if (strategyId === 'rsi_reversion') {
        if (rsiSeries[i] !== null && rsiSeries[i]! >= 58) {
          exitReason = 'Signal';
        }
      } else if (strategyId === 'bollinger_reversion') {
        const { mean } = rollingMeanAndStd(closes, i, 20);
        if (bar.close >= mean) {
          exitReason = 'Signal';
        }
      } else if (strategyId === 'donchian_breakout') {
        const lookbackStart = Math.max(0, i - 10);
        const low10 = Math.min(...history.slice(lookbackStart, i).map((p) => p.low));
        if (i > 10 && bar.close < low10) {
          exitReason = 'Signal';
        }
      } else if (strategyId === 'algo_custom') {
        // Exit on reverse primary signal
        if (algo.primarySignal === 'ema_cross') {
          if (emaFast[i] !== null && emaSlow[i] !== null) {
            if (positionSide === 'LONG' && emaFast[i]! < emaSlow[i]!) exitReason = 'Signal';
            if (positionSide === 'SHORT' && emaFast[i]! > emaSlow[i]!) exitReason = 'Signal';
          }
        } else if (algo.primarySignal === 'sma_cross') {
          if (smaFast[i] !== null && smaSlow[i] !== null) {
            if (positionSide === 'LONG' && smaFast[i]! < smaSlow[i]!) exitReason = 'Signal';
            if (positionSide === 'SHORT' && smaFast[i]! > smaSlow[i]!) exitReason = 'Signal';
          }
        } else if (algo.primarySignal === 'rsi_14') {
          const r = rsiSeries[i];
          if (r !== null) {
            if (positionSide === 'LONG' && r >= 55) exitReason = 'Signal';
            if (positionSide === 'SHORT' && r <= 45) exitReason = 'Signal';
          }
        } else if (algo.primarySignal === 'macd_hist') {
          if (positionSide === 'LONG' && macdHist[i] < 0) exitReason = 'Signal';
          if (positionSide === 'SHORT' && macdHist[i] > 0) exitReason = 'Signal';
        } else if (algo.primarySignal === 'bb_band') {
          const { mean } = rollingMeanAndStd(closes, i, algo.bbPeriod);
          if (positionSide === 'LONG' && bar.close >= mean) exitReason = 'Signal';
          if (positionSide === 'SHORT' && bar.close <= mean) exitReason = 'Signal';
        } else if (algo.primarySignal === 'donchian_breakout') {
          const slice = history.slice(Math.max(0, i - fastP), i);
          if (slice.length > 0) {
            const lo = Math.min(...slice.map((p) => p.low));
            const hi = Math.max(...slice.map((p) => p.high));
            if (positionSide === 'LONG' && bar.close < lo) exitReason = 'Signal';
            if (positionSide === 'SHORT' && bar.close > hi) exitReason = 'Signal';
          }
        }
      }

      if (exitReason) {
        const exitFee = positionCapital * feeRate;
        equity -= exitFee;
        const netPct = openReturnPct - feeRate * 200;
        const priorRealized = trades.reduce((s, t) => s + t.pnlCurrency, 0);
        const netPnl = equity - (initialCapital + priorRealized);

        trades.push({
          id: trades.length + 1,
          side: positionSide,
          entryDate,
          exitDate: bar.date,
          entryPrice,
          exitPrice: bar.close,
          returnPct: Number(netPct.toFixed(2)),
          pnlCurrency: Number(netPnl.toFixed(2)),
          barsHeld: Math.max(1, i - entryIdx),
          exitReason,
        });
        positionSide = null;
        positionCapital = 0;
        entryFeePaid = 0;
      }
    }

    // 3) Evaluate Entry Rules if flat
    if (!positionSide && i >= warmup && i < history.length - 1) {
      let desiredSide: 'LONG' | 'SHORT' | null = null;

      if (strategyId === 'sma_crossover') {
        const prevBar = history[i - 1];
        if (
          bar.sma20 !== null &&
          bar.sma50 !== null &&
          prevBar.sma20 !== null &&
          prevBar.sma50 !== null
        ) {
          if (bar.sma20 > bar.sma50 && prevBar.sma20 <= prevBar.sma50) {
            desiredSide = 'LONG';
          } else if (i === 50 && bar.sma20 > bar.sma50) {
            desiredSide = 'LONG';
          }
        }
      } else if (strategyId === 'ema_macd_momentum') {
        if (
          ema12[i] !== null &&
          ema26[i] !== null &&
          ema12[i]! > ema26[i]! &&
          macdHist[i] > 0 &&
          macdHist[i - 1] <= 0
        ) {
          desiredSide = 'LONG';
        }
      } else if (strategyId === 'rsi_reversion') {
        if (rsiSeries[i] !== null && rsiSeries[i]! < 32) {
          desiredSide = 'LONG';
        }
      } else if (strategyId === 'bollinger_reversion') {
        const { mean, std } = rollingMeanAndStd(closes, i, 20);
        if (bar.close < mean - 1.5 * std) {
          desiredSide = 'LONG';
        }
      } else if (strategyId === 'donchian_breakout') {
        const high20 = Math.max(...history.slice(i - 20, i).map((p) => p.high));
        if (bar.close > high20) {
          desiredSide = 'LONG';
        }
      } else if (strategyId === 'algo_custom') {
        let longTrigger = false;
        let shortTrigger = false;

        if (algo.primarySignal === 'ema_cross') {
          if (
            emaFast[i] !== null &&
            emaSlow[i] !== null &&
            emaFast[i - 1] !== null &&
            emaSlow[i - 1] !== null
          ) {
            longTrigger =
              (emaFast[i]! > emaSlow[i]! && emaFast[i - 1]! <= emaSlow[i - 1]!) ||
              (i === warmup && emaFast[i]! > emaSlow[i]!);
            shortTrigger =
              (emaFast[i]! < emaSlow[i]! && emaFast[i - 1]! >= emaSlow[i - 1]!) ||
              (i === warmup && emaFast[i]! < emaSlow[i]!);
          }
        } else if (algo.primarySignal === 'sma_cross') {
          if (
            smaFast[i] !== null &&
            smaSlow[i] !== null &&
            smaFast[i - 1] !== null &&
            smaSlow[i - 1] !== null
          ) {
            longTrigger =
              (smaFast[i]! > smaSlow[i]! && smaFast[i - 1]! <= smaSlow[i - 1]!) ||
              (i === warmup && smaFast[i]! > smaSlow[i]!);
            shortTrigger =
              (smaFast[i]! < smaSlow[i]! && smaFast[i - 1]! >= smaSlow[i - 1]!) ||
              (i === warmup && smaFast[i]! < smaSlow[i]!);
          }
        } else if (algo.primarySignal === 'rsi_14') {
          const r = rsiSeries[i];
          if (r !== null) {
            longTrigger = r <= algo.rsiOversold;
            shortTrigger = r >= algo.rsiOverbought;
          }
        } else if (algo.primarySignal === 'macd_hist') {
          longTrigger = macdHist[i] > 0 && macdHist[i - 1] <= 0;
          shortTrigger = macdHist[i] < 0 && macdHist[i - 1] >= 0;
        } else if (algo.primarySignal === 'bb_band') {
          const { mean, std } = rollingMeanAndStd(closes, i, algo.bbPeriod);
          longTrigger = bar.close < mean - algo.bbStdDev * std;
          shortTrigger = bar.close > mean + algo.bbStdDev * std;
        } else if (algo.primarySignal === 'donchian_breakout') {
          const slice = history.slice(Math.max(0, i - slowP), i);
          if (slice.length > 0) {
            const hi = Math.max(...slice.map((p) => p.high));
            const lo = Math.min(...slice.map((p) => p.low));
            longTrigger = bar.close > hi;
            shortTrigger = bar.close < lo;
          }
        }

        // Confirmation filters
        if (algo.confirmWithMacd) {
          if (macdHist[i] <= 0) longTrigger = false;
          if (macdHist[i] >= 0) shortTrigger = false;
        }
        if (algo.confirmWithRsiFilter && rsiSeries[i] !== null) {
          if (rsiSeries[i]! > 74) longTrigger = false;
          if (rsiSeries[i]! < 26) shortTrigger = false;
        }
        if (algo.confirmWithVolume && volAvg20[i] !== null && volAvg20[i]! > 0) {
          const volOk = bar.volume >= volAvg20[i]! * 1.15;
          if (!volOk) {
            longTrigger = false;
            shortTrigger = false;
          }
        }

        if (longTrigger && algo.direction !== 'short_only') {
          desiredSide = 'LONG';
        } else if (shortTrigger && algo.direction !== 'long_only') {
          desiredSide = 'SHORT';
        }
      }

      if (desiredSide) {
        let effectiveAlloc = maxAlloc;
        if (strategyId === 'algo_custom' && algo.sizingMode === 'vol_targeted') {
          const dailyVolPct =
            bar.rollingVol20 !== null && bar.rollingVol20 > 0
              ? bar.rollingVol20 / Math.sqrt(252)
              : (atrSeries[i] / Math.max(1e-6, bar.close)) * 100;
          const volRatio = dailyVolPct > 0.05 ? algo.targetRiskPct / dailyVolPct : maxAlloc;
          effectiveAlloc = Math.min(maxAlloc, Math.max(0.15, volRatio));
        }

        positionSide = desiredSide;
        entryIdx = i;
        entryPrice = bar.close;
        entryDate = bar.date;
        positionCapital = equity * effectiveAlloc;
        entryFeePaid = positionCapital * feeRate;
        equity -= entryFeePaid;

        if (strategyId === 'algo_custom' && algo.stopMode === 'atr_trailing') {
          const dist = atrSeries[i] * algo.atrMultiplier;
          trailingStopPrice =
            desiredSide === 'LONG' ? bar.close - dist : bar.close + dist;
        }
      }
    }

    peakEquity = Math.max(peakEquity, equity);
    const ddPct = peakEquity > 0 ? ((equity - peakEquity) / peakEquity) * 100 : 0;
    if (ddPct < maxDd) maxDd = ddPct;

    if (i > 0 && prevEquity > 0) {
      const dRet = (equity - prevEquity) / prevEquity;
      dailyStratReturns.push(dRet);
      if (dRet * 100 < worstDayPct) {
        worstDayPct = dRet * 100;
      }
    }
    prevEquity = equity;

    const buyHoldEquity = initialCapital * (bar.close / startPrice);
    curve.push({
      date: bar.date,
      strategyEquity: Number(equity.toFixed(2)),
      buyHoldEquity: Number(buyHoldEquity.toFixed(2)),
      drawdownPct: Number(ddPct.toFixed(2)),
    });
  }

  const finalEquity = equity;
  const totalReturnPct = ((finalEquity - initialCapital) / initialCapital) * 100;
  const buyHoldReturnPct =
    ((closes[closes.length - 1] - startPrice) / startPrice) * 100;

  const meanDaily =
    dailyStratReturns.reduce((a, b) => a + b, 0) / Math.max(1, dailyStratReturns.length);
  const stdDaily = Math.sqrt(
    dailyStratReturns.reduce((s, r) => s + (r - meanDaily) ** 2, 0) /
      Math.max(1, dailyStratReturns.length)
  );
  const sharpeRatio =
    stdDaily > 0 ? (meanDaily * 252 - 0.042) / (stdDaily * Math.sqrt(252)) : 0;

  const downsideRets = dailyStratReturns.filter((r) => r < 0);
  const downsideDev = Math.sqrt(
    downsideRets.reduce((s, r) => s + r * r, 0) / Math.max(1, dailyStratReturns.length)
  );
  const sortinoRatio =
    downsideDev > 0 ? (meanDaily * 252 - 0.042) / (downsideDev * Math.sqrt(252)) : 0;
  const calmarRatio =
    maxDd < -0.1 ? totalReturnPct / Math.abs(maxDd) : totalReturnPct > 0 ? 4.0 : 0;

  const winners = trades.filter((t) => t.pnlCurrency > 0);
  const losers = trades.filter((t) => t.pnlCurrency <= 0);
  const winRatePct = trades.length > 0 ? (winners.length / trades.length) * 100 : 0;
  const grossWin = winners.reduce((s, t) => s + t.pnlCurrency, 0);
  const grossLoss = Math.abs(losers.reduce((s, t) => s + t.pnlCurrency, 0));
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 3.5 : 0;

  const totalPnl = trades.reduce((s, t) => s + t.pnlCurrency, 0);
  const expectancyCurrency = trades.length > 0 ? totalPnl / trades.length : 0;
  const avgBarsHeld =
    trades.length > 0
      ? trades.reduce((s, t) => s + t.barsHeld, 0) / trades.length
      : 0;

  const longTrades = trades.filter((t) => t.side === 'LONG').length;
  const shortTrades = trades.filter((t) => t.side === 'SHORT').length;

  return {
    strategyId,
    strategyName: STRATEGY_NAMES[strategyId],
    totalReturnPct: Number(totalReturnPct.toFixed(2)),
    buyHoldReturnPct: Number(buyHoldReturnPct.toFixed(2)),
    excessReturnPct: Number((totalReturnPct - buyHoldReturnPct).toFixed(2)),
    sharpeRatio: Number(sharpeRatio.toFixed(2)),
    sortinoRatio: Number(sortinoRatio.toFixed(2)),
    calmarRatio: Number(calmarRatio.toFixed(2)),
    expectancyCurrency: Number(expectancyCurrency.toFixed(2)),
    avgBarsHeld: Number(avgBarsHeld.toFixed(1)),
    maxDrawdownPct: Number(maxDd.toFixed(2)),
    worstDayPct: Number(worstDayPct.toFixed(2)),
    winRatePct: Number(winRatePct.toFixed(1)),
    profitFactor: Number(Math.min(9.99, profitFactor).toFixed(2)),
    totalTrades: trades.length,
    longTrades,
    shortTrades,
    finalEquity: Number(finalEquity.toFixed(2)),
    passedDaily5Pct: worstDayPct > -5,
    passedMaxDd10Pct: maxDd > -10,
    curve,
    trades: [...trades].reverse(),
    algorithmSpec,
  };
}

export function runAlgorithmicGridSweep(
  history: DailyPricePoint[],
  baseConfig: BacktestConfig
): OptimizationCandidate[] {
  const baseAlgo = baseConfig.algo ?? DEFAULT_ALGO_CONFIG;
  const fastOptions = [8, 12, 16];
  const slowOptions = [21, 30, 45];
  const atrOptions = [1.4, 2.0];
  const candidates: OptimizationCandidate[] = [];

  for (const fastPeriod of fastOptions) {
    for (const slowPeriod of slowOptions) {
      if (fastPeriod >= slowPeriod - 3) continue;
      for (const atrMultiplier of atrOptions) {
        const res = runStrategyBacktest(history, {
          ...baseConfig,
          strategyId: 'algo_custom',
          algo: {
            ...baseAlgo,
            fastPeriod,
            slowPeriod,
            atrMultiplier,
          },
        });
        candidates.push({
          id: `opt_${fastPeriod}_${slowPeriod}_${atrMultiplier}`,
          label: `Fast ${fastPeriod} / Slow ${slowPeriod} · ${
            baseAlgo.stopMode === 'atr_trailing' ? `${atrMultiplier}x ATR` : `${baseConfig.stopLossPct}% SL`
          }`,
          fastPeriod,
          slowPeriod,
          atrMultiplier,
          stopLossPct: baseConfig.stopLossPct,
          totalReturnPct: res.totalReturnPct,
          sharpeRatio: res.sharpeRatio,
          maxDrawdownPct: res.maxDrawdownPct,
          winRatePct: res.winRatePct,
          profitFactor: res.profitFactor,
          totalTrades: res.totalTrades,
        });
      }
    }
  }

  return candidates
    .sort((a, b) => {
      // Rank primarily by Sharpe, breaking ties with totalReturnPct while penalizing zero trades
      if (a.totalTrades === 0 && b.totalTrades > 0) return 1;
      if (b.totalTrades === 0 && a.totalTrades > 0) return -1;
      if (Math.abs(b.sharpeRatio - a.sharpeRatio) > 0.05) {
        return b.sharpeRatio - a.sharpeRatio;
      }
      return b.totalReturnPct - a.totalReturnPct;
    })
    .slice(0, 8);
}
