import type { DailyPricePoint } from '../types/finance';

export type BacktestStrategyId =
  | 'sma_crossover'
  | 'bollinger_reversion'
  | 'donchian_breakout';

export interface BacktestConfig {
  strategyId: BacktestStrategyId;
  initialCapital: number;
  allocationPct: number;
  stopLossPct: number;
  takeProfitPct: number;
  feeBps: number;
}

export interface BacktestTrade {
  id: number;
  entryDate: string;
  exitDate: string;
  entryPrice: number;
  exitPrice: number;
  returnPct: number;
  pnlCurrency: number;
  barsHeld: number;
  exitReason: 'Signal' | 'Stop Loss' | 'Take Profit' | 'End of Window';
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
  maxDrawdownPct: number;
  worstDayPct: number;
  winRatePct: number;
  profitFactor: number;
  totalTrades: number;
  finalEquity: number;
  passedDaily5Pct: boolean;
  passedMaxDd10Pct: boolean;
  curve: BacktestCurvePoint[];
  trades: BacktestTrade[];
}

const STRATEGY_NAMES: Record<BacktestStrategyId, string> = {
  sma_crossover: 'SMA 20 / 50 Trend Crossover',
  bollinger_reversion: 'Bollinger 20D Mean Reversion',
  donchian_breakout: 'Donchian 20D / 10D Breakout',
};

function rollingMeanAndStd(values: number[], endIdx: number, window: number) {
  const start = Math.max(0, endIdx - window + 1);
  const slice = values.slice(start, endIdx + 1);
  const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
  const variance =
    slice.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) /
    Math.max(1, slice.length);
  return { mean, std: Math.sqrt(variance) };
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

  if (history.length < 30) {
    return {
      strategyId,
      strategyName: STRATEGY_NAMES[strategyId],
      totalReturnPct: 0,
      buyHoldReturnPct: 0,
      excessReturnPct: 0,
      sharpeRatio: 0,
      maxDrawdownPct: 0,
      worstDayPct: 0,
      winRatePct: 0,
      profitFactor: 0,
      totalTrades: 0,
      finalEquity: initialCapital,
      passedDaily5Pct: true,
      passedMaxDd10Pct: true,
      curve: [],
      trades: [],
    };
  }

  const closes = history.map((h) => h.close);
  const feeRate = Math.max(0, feeBps) / 10000;
  const alloc = Math.min(1, Math.max(0.1, allocationPct / 100));

  let equity = initialCapital;
  let peakEquity = initialCapital;
  let maxDd = 0;
  let worstDayPct = 0;

  let inPosition = false;
  let entryIdx = 0;
  let entryPrice = 0;
  let entryDate = '';
  let positionCapital = 0;

  const curve: BacktestCurvePoint[] = [];
  const trades: BacktestTrade[] = [];
  const dailyStratReturns: number[] = [];

  const startPrice = closes[0] || 1;
  let prevEquity = initialCapital;

  for (let i = 0; i < history.length; i++) {
    const bar = history[i];
    const prevClose = i > 0 ? history[i - 1].close : bar.close;

    // Update mark-to-market equity if holding from prior bar
    if (inPosition && i > 0 && prevClose > 0) {
      const barRet = (bar.close - prevClose) / prevClose;
      const pnlStep = positionCapital * barRet;
      equity += pnlStep;
      positionCapital += pnlStep;
    }

    // Check stop loss / take profit / strategy exit
    if (inPosition) {
      const openReturnPct = ((bar.close - entryPrice) / entryPrice) * 100;
      let exitReason: BacktestTrade['exitReason'] | null = null;

      if (stopLossPct > 0 && openReturnPct <= -stopLossPct) {
        exitReason = 'Stop Loss';
      } else if (takeProfitPct > 0 && openReturnPct >= takeProfitPct) {
        exitReason = 'Take Profit';
      } else if (i === history.length - 1) {
        exitReason = 'End of Window';
      } else if (strategyId === 'sma_crossover') {
        if (bar.sma20 !== null && bar.sma50 !== null && bar.sma20 < bar.sma50) {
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
      }

      if (exitReason) {
        const exitFee = positionCapital * feeRate;
        equity -= exitFee;
        const grossPct = ((bar.close - entryPrice) / entryPrice) * 100;
        const netPct = grossPct - feeRate * 200;
        const netPnl =
          equity - (initialCapital + trades.reduce((s, t) => s + t.pnlCurrency, 0));

        trades.push({
          id: trades.length + 1,
          entryDate,
          exitDate: bar.date,
          entryPrice,
          exitPrice: bar.close,
          returnPct: Number(netPct.toFixed(2)),
          pnlCurrency: Number(netPnl.toFixed(2)),
          barsHeld: Math.max(1, i - entryIdx),
          exitReason,
        });
        inPosition = false;
        positionCapital = 0;
      }
    } else if (i >= 20 && i < history.length - 1) {
      // Check entry rules
      let shouldEnter = false;
      if (strategyId === 'sma_crossover') {
        const prevBar = history[i - 1];
        if (
          bar.sma20 !== null &&
          bar.sma50 !== null &&
          prevBar.sma20 !== null &&
          prevBar.sma50 !== null
        ) {
          shouldEnter = bar.sma20 > bar.sma50 && prevBar.sma20 <= prevBar.sma50;
          if (i === 50 && bar.sma20 > bar.sma50) shouldEnter = true;
        }
      } else if (strategyId === 'bollinger_reversion') {
        const { mean, std } = rollingMeanAndStd(closes, i, 20);
        const lowerBand = mean - 1.5 * std;
        shouldEnter = bar.close < lowerBand;
      } else if (strategyId === 'donchian_breakout') {
        const high20 = Math.max(...history.slice(i - 20, i).map((p) => p.high));
        shouldEnter = bar.close > high20;
      }

      if (shouldEnter) {
        inPosition = true;
        entryIdx = i;
        entryPrice = bar.close;
        entryDate = bar.date;
        positionCapital = equity * alloc;
        equity -= positionCapital * feeRate;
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
    stdDaily > 0 ? ((meanDaily * 252 - 0.042) / (stdDaily * Math.sqrt(252))) : 0;

  const winners = trades.filter((t) => t.pnlCurrency > 0);
  const losers = trades.filter((t) => t.pnlCurrency <= 0);
  const winRatePct = trades.length > 0 ? (winners.length / trades.length) * 100 : 0;
  const grossWin = winners.reduce((s, t) => s + t.pnlCurrency, 0);
  const grossLoss = Math.abs(losers.reduce((s, t) => s + t.pnlCurrency, 0));
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 3.5 : 0;

  return {
    strategyId,
    strategyName: STRATEGY_NAMES[strategyId],
    totalReturnPct: Number(totalReturnPct.toFixed(2)),
    buyHoldReturnPct: Number(buyHoldReturnPct.toFixed(2)),
    excessReturnPct: Number((totalReturnPct - buyHoldReturnPct).toFixed(2)),
    sharpeRatio: Number(sharpeRatio.toFixed(2)),
    maxDrawdownPct: Number(maxDd.toFixed(2)),
    worstDayPct: Number(worstDayPct.toFixed(2)),
    winRatePct: Number(winRatePct.toFixed(1)),
    profitFactor: Number(Math.min(9.99, profitFactor).toFixed(2)),
    totalTrades: trades.length,
    finalEquity: Number(finalEquity.toFixed(2)),
    passedDaily5Pct: worstDayPct > -5,
    passedMaxDd10Pct: maxDd > -10,
    curve,
    trades: [...trades].reverse(),
  };
}
