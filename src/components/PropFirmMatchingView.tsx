import { useEffect, useMemo, useState } from 'react';
import { Calculator, ExternalLink, ShieldCheck, Star } from 'lucide-react';
import { PROP_FIRMS } from '../data/propFirmsData';
import type { MarketOverviewPayload } from '../types/finance';

interface PropFirmMatchingViewProps {
  overview?: MarketOverviewPayload;
}

export function PropFirmMatchingView({ overview }: PropFirmMatchingViewProps) {
  const [assetFocus, setAssetFocus] = useState<string>('All');
  const [evaluationModel, setEvaluationModel] = useState<string>('All');
  const [minDrawdown, setMinDrawdown] = useState<number>(4);
  const [targetDailyDd, setTargetDailyDd] = useState<number>(2);
  const [targetAccountTier, setTargetAccountTier] = useState<number>(0); // 0 = Any size
  const [selectedFirmId, setSelectedFirmId] = useState<string>(PROP_FIRMS[0].id);
  const [compareIds, setCompareIds] = useState<string[]>(['ftmo', 'breakout-crypto', 'topstep']);

  // Interactive Challenge & Payout Simulator State
  const [simAccountSize, setSimAccountSize] = useState<number>(100000);
  const [simReturnPct, setSimReturnPct] = useState<number>(10);

  // Position Size & Live Volatility Risk Guard State
  const [riskPerTradePct, setRiskPerTradePct] = useState<number>(1.0);
  const [stopLossDistPct, setStopLossDistPct] = useState<number>(1.2);
  const [atrMultiplier, setAtrMultiplier] = useState<number>(1.5);
  const [volTicker, setVolTicker] = useState<string>('NVDA');

  const liveVolAssets = useMemo(() => overview?.equities ?? [], [overview?.equities]);

  const selectedVolAsset = useMemo(
    () => liveVolAssets.find((e) => e.ticker === volTicker) ?? liveVolAssets[0] ?? null,
    [liveVolAssets, volTicker]
  );

  // Compute 14-day Average True Range (ATR) directly from OHLC history
  const atrStats = useMemo(() => {
    if (!selectedVolAsset || selectedVolAsset.history.length < 15) {
      return { atrValue: 0, atrPct: 1.5 };
    }
    const hist = selectedVolAsset.history.slice(-16);
    const trueRanges: number[] = [];
    for (let i = 1; i < hist.length; i++) {
      const curr = hist[i];
      const prevClose = hist[i - 1].close;
      const tr = Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prevClose),
        Math.abs(curr.low - prevClose)
      );
      trueRanges.push(tr);
    }
    const atrValue =
      trueRanges.reduce((sum, v) => sum + v, 0) / Math.max(1, trueRanges.length);
    const atrPct =
      selectedVolAsset.currentPrice > 0
        ? (atrValue / selectedVolAsset.currentPrice) * 100
        : 1.5;
    return { atrValue, atrPct };
  }, [selectedVolAsset]);

  // When user picks a live symbol, update default stop-loss suggestion to ~1x daily 1-sigma move
  const handleSelectVolTicker = (ticker: string) => {
    setVolTicker(ticker);
    const asset = liveVolAssets.find((e) => e.ticker === ticker);
    if (asset && asset.risk.annualizedVolPct > 0) {
      const dailySigma = asset.risk.annualizedVolPct / Math.sqrt(252);
      setStopLossDistPct(Number(Math.min(5.0, Math.max(0.3, dailySigma)).toFixed(1)));
    }
  };

  const matchedFirms = useMemo(() => {
    return PROP_FIRMS.filter((firm) => {
      if (assetFocus !== 'All' && firm.assetFocus !== assetFocus) return false;
      if (evaluationModel !== 'All' && firm.evaluationModel !== evaluationModel) return false;
      if (firm.maxDrawdownPct < minDrawdown) return false;
      if (firm.dailyLossLimitPct < targetDailyDd) return false;
      if (targetAccountTier > 0 && firm.maxAllocationUsd < targetAccountTier) return false;
      return true;
    });
  }, [assetFocus, evaluationModel, minDrawdown, targetDailyDd, targetAccountTier]);

  const activeFirm = useMemo(
    () => matchedFirms.find((f) => f.id === selectedFirmId) ?? matchedFirms[0] ?? null,
    [matchedFirms, selectedFirmId]
  );

  // Sync simulator account tier when switching firm or solver target account size
  useEffect(() => {
    if (!activeFirm) return;
    if (targetAccountTier > 0 && activeFirm.accountTiers.includes(targetAccountTier)) {
      setSimAccountSize(targetAccountTier);
    } else if (!activeFirm.accountTiers.includes(simAccountSize)) {
      const mid =
        activeFirm.accountTiers[Math.floor(activeFirm.accountTiers.length / 2)] ??
        activeFirm.accountTiers[0];
      setSimAccountSize(mid);
    }
    setSimReturnPct(activeFirm.profitTargetPct);
  }, [activeFirm?.id, targetAccountTier]);

  const simNumbers = useMemo(() => {
    if (!activeFirm) return null;
    const isInr = activeFirm.currencyUnit === 'INR';
    const fxMult = isInr ? 84 : 1;
    const sym = isInr ? '₹' : '$';
    const capital = simAccountSize * fxMult;
    const maxDailyLossVal = (capital * activeFirm.dailyLossLimitPct) / 100;
    const maxTotalDd = (capital * activeFirm.maxDrawdownPct) / 100;
    const targetProfit = (capital * activeFirm.profitTargetPct) / 100;
    const grossGain = (capital * simReturnPct) / 100;
    const estimatedPayout = (grossGain * activeFirm.profitSplitPct) / 100;

    const dollarRiskPerTradeVal = (capital * riskPerTradePct) / 100;
    const recommendedNotionalVal =
      stopLossDistPct > 0 ? dollarRiskPerTradeVal / (stopLossDistPct / 100) : 0;

    const dailySigmaPct = selectedVolAsset
      ? selectedVolAsset.risk.annualizedVolPct / Math.sqrt(252)
      : 1.5;
    const atrStopPct = Math.max(0.25, atrStats.atrPct * atrMultiplier);
    const volSafeNotionalVal =
      atrStopPct > 0 ? dollarRiskPerTradeVal / (atrStopPct / 100) : 0;

    // Hard Daily Drawdown Guard: cap notional so a worst-case 1.5x ATR stop cannot exceed 90% of maxDailyLoss
    const hardGuardNotionalCap =
      atrStopPct > 0 ? (maxDailyLossVal * 0.9) / (atrStopPct / 100) : 0;
    const finalGuardedNotional = Math.min(volSafeNotionalVal, hardGuardNotionalCap);

    const fmt = (val: number) =>
      `${sym}${Math.round(val).toLocaleString(isInr ? 'en-IN' : 'en-US')}`;

    const sharePriceInUnit = selectedVolAsset
      ? isInr && selectedVolAsset.assetClass !== 'Indian Market'
        ? selectedVolAsset.currentPrice * 84
        : !isInr && selectedVolAsset.assetClass === 'Indian Market'
          ? selectedVolAsset.currentPrice / 84
          : selectedVolAsset.currentPrice
      : 0;

    const volSafeUnits =
      sharePriceInUnit > 0 ? Math.max(0, Math.floor(finalGuardedNotional / sharePriceInUnit)) : 0;
    const maxUnitsInsideDailyDd =
      sharePriceInUnit > 0 ? Math.max(0, Math.floor(hardGuardNotionalCap / sharePriceInUnit)) : 0;
    const worstCaseAtrLossVal = (finalGuardedNotional * atrStopPct) / 100;
    const fitsInsideDailyDd = worstCaseAtrLossVal <= maxDailyLossVal;

    return {
      sym,
      capitalFormatted: fmt(capital),
      maxDailyLoss: fmt(maxDailyLossVal),
      maxTotalDd: fmt(maxTotalDd),
      targetProfit: fmt(targetProfit),
      grossGain: fmt(grossGain),
      estimatedPayout: fmt(estimatedPayout),
      dollarRiskPerTrade: fmt(dollarRiskPerTradeVal),
      recommendedNotional: fmt(recommendedNotionalVal),
      dailySigmaPct,
      atrPct: atrStats.atrPct,
      atrStopPct,
      volSafeNotional: fmt(finalGuardedNotional),
      volSafeUnits,
      maxUnitsInsideDailyDd,
      worstCaseAtrLoss: fmt(worstCaseAtrLossVal),
      fitsInsideDailyDd,
      lossesToDailyLimit:
        riskPerTradePct > 0
          ? Math.floor(activeFirm.dailyLossLimitPct / riskPerTradePct)
          : 0,
      lossesToMaxDd:
        riskPerTradePct > 0
          ? Math.floor(activeFirm.maxDrawdownPct / riskPerTradePct)
          : 0,
    };
  }, [
    activeFirm,
    simAccountSize,
    simReturnPct,
    riskPerTradePct,
    stopLossDistPct,
    selectedVolAsset,
    atrStats,
    atrMultiplier,
  ]);

  const comparedFirms = useMemo(
    () => PROP_FIRMS.filter((f) => compareIds.includes(f.id)),
    [compareIds]
  );

  const toggleCompareFirm = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  return (
    <div className="space-y-6">
      {/* Preference Matching & Prop Firm Solver Controls */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Global Proprietary Firm Match &amp; Volatility Solver
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Solve for compatible prop firms by Account Size, Max Daily Drawdown %, Risk Per Trade %, and live symbol volatility—then verify Trustpilot scores and open official firm portals.
          </p>
        </div>

        {/* Quick Market Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            'All',
            'Forex & Currencies',
            'Crypto',
            'Futures & FX Futures',
            'Indian Markets (NSE/BSE)',
            'Equities & Multi-Asset',
          ].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setAssetFocus(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                assetFocus === cat
                  ? 'border-transparent ai-cta'
                  : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div>
            <label
              htmlFor="prop-account-size"
              className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5"
            >
              Target Account Size
            </label>
            <select
              id="prop-account-size"
              value={targetAccountTier}
              onChange={(e) => setTargetAccountTier(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value={0}>Any Account Size</option>
              <option value={25000}>$25,000+</option>
              <option value={50000}>$50,000+</option>
              <option value={100000}>$100,000+</option>
              <option value={200000}>$200,000+</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="prop-eval"
              className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5"
            >
              Evaluation Structure
            </label>
            <select
              id="prop-eval"
              value={evaluationModel}
              onChange={(e) => setEvaluationModel(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value="All">All Evaluation Models</option>
              <option value="1-Step">1-Step Evaluation</option>
              <option value="2-Step">2-Step Evaluation</option>
              <option value="Direct / Institutional">Direct / Institutional</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="prop-daily-dd"
              className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Min Daily Drawdown (<span className="font-mono">{targetDailyDd}%</span>)
            </label>
            <input
              id="prop-daily-dd"
              type="range"
              min={2}
              max={6}
              step={1}
              value={targetDailyDd}
              onChange={(e) => setTargetDailyDd(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
          </div>

          <div>
            <label
              htmlFor="prop-dd"
              className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5 tabular-nums"
            >
              Min Total Drawdown (<span className="font-mono">{minDrawdown}%</span>)
            </label>
            <input
              id="prop-dd"
              type="range"
              min={4}
              max={12}
              step={1}
              value={minDrawdown}
              onChange={(e) => setMinDrawdown(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
          </div>
        </div>
      </section>

      {/* Firm Comparison Table + Detail & Simulator Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Matched Prop Firms &amp; Desks ({matchedFirms.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Select a firm to simulate rules &amp; open links
            </span>
          </div>

          {matchedFirms.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
              No firms match your current drawdown, account size, or market filter.
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => {
                    setAssetFocus('All');
                    setEvaluationModel('All');
                    setMinDrawdown(4);
                    setTargetDailyDd(2);
                    setTargetAccountTier(0);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
                >
                  Reset Preferences
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-500 dark:text-[#8E8E93]">
                    <th className="py-3 px-4">Firm</th>
                    <th className="py-3 px-4">Market</th>
                    <th className="py-3 px-4">Model</th>
                    <th className="py-3 px-4 text-right">Max Cap</th>
                    <th className="py-3 px-4 text-right">Split</th>
                    <th className="py-3 px-4 text-right">Max DD</th>
                    <th className="py-3 px-4 text-right">Trustpilot</th>
                    <th className="py-3 px-4 text-right">Compare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                  {matchedFirms.map((firm) => {
                    const isSelected = activeFirm?.id === firm.id;
                    const isCompared = compareIds.includes(firm.id);
                    return (
                      <tr
                        key={firm.id}
                        onClick={() => setSelectedFirmId(firm.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-500/10 dark:bg-[#171717] border-l-2 border-l-[#38BDF8]'
                            : 'hover:bg-slate-50 dark:hover:bg-[#171717]/60'
                        }`}
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          <div>{firm.name}</div>
                          <div className="text-[11px] font-normal text-slate-500 dark:text-[#94A3B8] truncate max-w-[180px]">
                            {firm.markets.slice(0, 2).join(' · ')}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-[#94A3B8]">
                          {firm.assetFocus}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-[#94A3B8]">
                          {firm.evaluationModel}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {firm.currencyUnit === 'INR'
                            ? `₹${((firm.maxAllocationUsd * 84) / 100000).toFixed(0)}L`
                            : `$${(firm.maxAllocationUsd / 1000).toFixed(0)}K`}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#10B981] tabular-nums">
                          {firm.profitSplit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {firm.maxDrawdownPct}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {firm.trustpilotRating !== undefined ? (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                                firm.trustpilotRating >= 4.2
                                  ? 'badge-bullish'
                                  : 'bg-amber-500/15 text-[#F59E0B]'
                              }`}
                            >
                              <Star className="w-3 h-3 fill-current" />
                              {firm.trustpilotRating.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 dark:text-[#8E8E93]">
                              Inst. Desk
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCompareFirm(firm.id);
                            }}
                            className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                              isCompared
                                ? 'border-[#38BDF8]/60 bg-sky-500/15 text-[#38BDF8]'
                                : 'border-slate-200 dark:border-[#222222] text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                            }`}
                          >
                            {isCompared ? 'Added' : 'Compare'}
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

        {/* Right Detail Panel + Interactive Challenge Simulator + Direct Prop Firm Links */}
        <div className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          {!activeFirm || !simNumbers ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
              Adjust preferences to inspect a firm profile.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="pb-4 border-b border-slate-200 dark:border-[#222222]">
                <div className="text-xs font-mono text-[#38BDF8]">
                  {activeFirm.assetFocus} · {activeFirm.evaluationModel}
                </div>
                <h3 className="font-display mt-1 text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {activeFirm.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-[#8E8E93]">
                  Markets: {activeFirm.markets.join(' · ')}
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8]">
                  {activeFirm.bestFor}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Daily Loss Limit</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    {activeFirm.dailyLossLimitPct}% ({simNumbers.maxDailyLoss})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Min Trading Days</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    {activeFirm.minTradingDays === 0
                      ? 'No minimum'
                      : `${activeFirm.minTradingDays} days`}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Evaluation Fee Range</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {activeFirm.feeRange}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Payout Schedule</div>
                  <div className="mt-1 font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {activeFirm.payoutCadence}
                  </div>
                </div>
              </div>

              {/* Interactive Challenge & Payout Simulator */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Interactive Account &amp; Payout Simulator
                  </span>
                  <span className="font-mono text-xs text-[#38BDF8] tabular-nums">
                    {simNumbers.capitalFormatted}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {activeFirm.accountTiers.map((tier) => {
                    const isInr = activeFirm.currencyUnit === 'INR';
                    const label = isInr
                      ? `₹${((tier * 84) / 100000).toFixed(0)}L`
                      : `$${(tier / 1000).toFixed(0)}K`;
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setSimAccountSize(tier)}
                        className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors ${
                          simAccountSize === tier
                            ? 'border-transparent ai-cta'
                            : 'border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#171717]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-500 dark:text-[#94A3B8] mb-1">
                    <span>Simulated Return (<span className="font-mono">{simReturnPct}%</span>)</span>
                    <span className="font-mono text-slate-900 dark:text-[#F8FAFC]">
                      Target: {activeFirm.profitTargetPct}% ({simNumbers.targetProfit})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={25}
                    step={1}
                    value={simReturnPct}
                    onChange={(e) => setSimReturnPct(Number(e.target.value))}
                    className="w-full accent-[#38BDF8]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-[#222222] text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-[#8E8E93]">Max DD Cap</div>
                    <div className="font-mono font-semibold text-[#F43F5E] tabular-nums">
                      -{simNumbers.maxTotalDd}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-[#8E8E93]">Gross Gain</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {simNumbers.grossGain}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-[#8E8E93]">
                      Est. Payout ({activeFirm.profitSplitPct}%)
                    </div>
                    <div className="font-mono font-semibold text-[#10B981] tabular-nums">
                      {simNumbers.estimatedPayout}
                    </div>
                  </div>
                </div>
              </div>

              {/* Program Highlights */}
              <div className="pt-3 border-t border-slate-200 dark:border-[#222222]">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Program Highlights
                </h4>
                <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-[#94A3B8] list-disc pl-5">
                  {activeFirm.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>

                {/* Direct Prop Firm Links directly after Program Highlights */}
                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={activeFirm.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs rounded-lg ai-cta"
                  >
                    <span>Visit {activeFirm.name} Official Site</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={activeFirm.rulesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] transition-colors"
                  >
                    <span>Rules &amp; Objectives</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Trustpilot Verification & Community Rating */}
                <div className="mt-4 p-3.5 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-[#8E8E93]">
                      Trustpilot Rating
                    </div>
                    {activeFirm.trustpilotRating !== undefined ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((starIdx) => {
                            const filled = activeFirm.trustpilotRating! >= starIdx - 0.3;
                            return (
                              <span
                                key={starIdx}
                                className={`inline-flex items-center justify-center w-4 h-4 rounded-[3px] ${
                                  filled
                                    ? activeFirm.trustpilotRating! >= 4.2
                                      ? 'bg-[#10B981] text-[#000000]'
                                      : 'bg-[#F59E0B] text-[#000000]'
                                    : 'bg-slate-200 dark:bg-[#171717] text-slate-400 dark:text-[#8E8E93]'
                                }`}
                              >
                                <Star className="w-2.5 h-2.5 fill-current" />
                              </span>
                            );
                          })}
                        </div>
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {activeFirm.trustpilotRating.toFixed(1)} / 5.0
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                            activeFirm.trustpilotRating >= 4.2
                              ? 'badge-bullish'
                              : 'bg-amber-500/15 text-[#F59E0B]'
                          }`}
                        >
                          {activeFirm.trustpilotLabel} · {activeFirm.trustpilotReviews}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                        {activeFirm.trustpilotLabel ?? 'Institutional Prop Desk (Not Retail Rated)'}
                      </div>
                    )}
                  </div>

                  {activeFirm.trustpilotUrl && (
                    <a
                      href={activeFirm.trustpilotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-[#38BDF8] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors shrink-0"
                    >
                      <span>Trustpilot</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Volatility Position Size & Risk-of-Ruin Solver + Side-by-Side Firm Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {activeFirm && simNumbers && (
          <section className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#38BDF8]" />
                <span>Live Volatility Position Sizing Solver</span>
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-[#8E8E93]">
                {activeFirm.name} · {simNumbers.capitalFormatted}
              </span>
            </div>

            {liveVolAssets.length > 0 && (
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="prop-vol-ticker"
                    className="text-xs font-medium text-slate-600 dark:text-[#94A3B8]"
                  >
                    Live Volatility Risk Guard (14D ATR)
                  </label>
                  {selectedVolAsset && (
                    <span className="font-mono text-[11px] text-[#38BDF8] tabular-nums">
                      14D ATR: {simNumbers.atrPct.toFixed(2)}% · Stop ({atrMultiplier.toFixed(1)}x ATR): {simNumbers.atrStopPct.toFixed(2)}%
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    id="prop-vol-ticker"
                    value={selectedVolAsset?.ticker ?? volTicker}
                    onChange={(e) => handleSelectVolTicker(e.target.value)}
                    className="sm:col-span-2 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  >
                    {liveVolAssets.map((eq) => (
                      <option key={eq.ticker} value={eq.ticker}>
                        {eq.ticker} ({eq.currencySymbol ?? '$'}{eq.currentPrice.toFixed(eq.priceDecimals ?? 2)}) · Ann.Vol {eq.risk.annualizedVolPct.toFixed(1)}%
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="ATR stop-loss multiple"
                    value={atrMultiplier}
                    onChange={(e) => setAtrMultiplier(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  >
                    <option value={1.0}>1.0x ATR Stop</option>
                    <option value={1.5}>1.5x ATR Stop</option>
                    <option value={2.0}>2.0x ATR Stop</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums">
                  Risk per Trade: <span className="font-mono">{riskPerTradePct.toFixed(2)}%</span>
                </label>
                <input
                  type="range"
                  min={0.25}
                  max={3.0}
                  step={0.25}
                  value={riskPerTradePct}
                  onChange={(e) => setRiskPerTradePct(Number(e.target.value))}
                  className="w-full accent-[#38BDF8]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-[#94A3B8] mb-1.5 tabular-nums">
                  Manual Stop Distance: <span className="font-mono">{stopLossDistPct.toFixed(1)}%</span>
                </label>
                <input
                  type="range"
                  min={0.2}
                  max={5.0}
                  step={0.1}
                  value={stopLossDistPct}
                  onChange={(e) => setStopLossDistPct(Number(e.target.value))}
                  className="w-full accent-[#38BDF8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-[#222222] text-xs">
              <div>
                <div className="text-slate-500 dark:text-[#8E8E93]">Risk / Trade</div>
                <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {simNumbers.dollarRiskPerTrade}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#8E8E93]">Max Position Value</div>
                <div className="mt-1 font-mono font-semibold text-[#10B981] tabular-nums">
                  {simNumbers.recommendedNotional}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#8E8E93]">Daily Breach Buffer</div>
                <div className="mt-1 font-mono font-semibold text-[#F59E0B] tabular-nums">
                  {simNumbers.lossesToDailyLimit} losses
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-[#8E8E93]">Max DD Buffer</div>
                <div className="mt-1 font-mono font-semibold text-[#F43F5E] tabular-nums">
                  {simNumbers.lossesToMaxDd} losses
                </div>
              </div>
            </div>

            {selectedVolAsset && (
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-slate-500 dark:text-[#94A3B8]">
                      Risk-Guarded Size ({selectedVolAsset.ticker} · {atrMultiplier.toFixed(1)}x ATR stop):
                    </span>
                    <div className="font-mono font-semibold text-[#38BDF8] tabular-nums mt-0.5">
                      {simNumbers.volSafeNotional}
                      {simNumbers.volSafeUnits > 0 ? ` · ${simNumbers.volSafeUnits.toLocaleString()} max shares/units` : ''}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold shrink-0 ${
                      simNumbers.fitsInsideDailyDd ? 'text-[#10B981]' : 'text-[#F43F5E]'
                    }`}
                  >
                    {simNumbers.fitsInsideDailyDd ? 'DAILY DD SAFE' : 'CLAMPED TO DD'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#222222] text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] tabular-nums">
                  <span>Worst-case ATR loss: {simNumbers.worstCaseAtrLoss} / {simNumbers.maxDailyLoss} limit</span>
                  <span>Hard Daily Cap: {simNumbers.maxUnitsInsideDailyDd.toLocaleString()} units</span>
                </div>
              </div>
            )}
          </section>
        )}

        <section className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Side-by-Side Prop Firm Shortlist ({comparedFirms.length}/3)
            </h3>
            <span className="text-xs text-slate-500 dark:text-[#8E8E93]">
              Toggle up to 3 firms from the table above
            </span>
          </div>
          {comparedFirms.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
              Click Compare on any firm row above to stack payouts, drawdown limits, and official links side-by-side.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-500 dark:text-[#8E8E93]">
                    <th className="py-2.5 px-4">Metric</th>
                    {comparedFirms.map((f) => (
                      <th key={f.id} className="py-2.5 px-4 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {f.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#222222]">
                  <tr>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-[#94A3B8]">Markets</td>
                    {comparedFirms.map((f) => (
                      <td key={f.id} className="py-2.5 px-4 text-slate-700 dark:text-[#94A3B8]">
                        {f.assetFocus}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-[#94A3B8]">Split / Target</td>
                    {comparedFirms.map((f) => (
                      <td key={f.id} className="py-2.5 px-4 font-mono tabular-nums text-[#10B981]">
                        {f.profitSplit} · {f.profitTargetPct}%
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-[#94A3B8]">Daily / Max DD</td>
                    {comparedFirms.map((f) => (
                      <td key={f.id} className="py-2.5 px-4 font-mono tabular-nums">
                        {f.dailyLossLimitPct}% / {f.maxDrawdownPct}%
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-[#94A3B8]">Fee &amp; Payout</td>
                    {comparedFirms.map((f) => (
                      <td key={f.id} className="py-2.5 px-4 text-slate-700 dark:text-[#94A3B8]">
                        {f.feeRange} · {f.payoutCadence}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-[#94A3B8]">Trustpilot Rating</td>
                    {comparedFirms.map((f) => (
                      <td key={f.id} className="py-2.5 px-4 font-mono tabular-nums">
                        {f.trustpilotRating !== undefined ? (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              f.trustpilotRating >= 4.2 ? 'text-[#10B981]' : 'text-[#F59E0B]'
                            }`}
                          >
                            <Star className="w-3 h-3 fill-current" />
                            {f.trustpilotRating.toFixed(1)}/5 ({f.trustpilotReviews})
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-[#8E8E93]">
                            Institutional Desk
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-[#94A3B8]">Direct Link</td>
                    {comparedFirms.map((f) => (
                      <td key={f.id} className="py-2.5 px-4">
                        <a
                          href={f.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline font-medium"
                        >
                          <span>Official Site</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Trustpilot Prop Firm Ratings Directory */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Star className="w-4 h-4 text-[#10B981] fill-current" />
              <span>Prop Firm Trustpilot Ratings &amp; Verified Review Benchmarks</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
              Public Trustpilot scores across matched Forex, Crypto, Futures, and Equities firms (institutional Indian HFT desks do not maintain retail Trustpilot pages).
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-[#8E8E93] shrink-0">
            Showing {matchedFirms.length} firms
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {matchedFirms.map((firm) => {
            const isSelected = activeFirm?.id === firm.id;
            return (
              <div
                key={firm.id}
                onClick={() => setSelectedFirmId(firm.id)}
                className={`cursor-pointer rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-[#38BDF8] bg-sky-500/10 dark:bg-[#171717]'
                    : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] hover:bg-slate-100 dark:hover:bg-[#171717]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {firm.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#8E8E93]">
                      {firm.assetFocus}
                    </div>
                  </div>
                  {firm.trustpilotRating !== undefined ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-xs font-bold tabular-nums shrink-0 ${
                        firm.trustpilotRating >= 4.2
                          ? 'badge-bullish'
                          : 'bg-amber-500/15 text-[#F59E0B]'
                      }`}
                    >
                      <Star className="w-3 h-3 fill-current" />
                      {firm.trustpilotRating.toFixed(1)}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-200/70 dark:bg-[#171717] text-slate-500 dark:text-[#94A3B8] shrink-0">
                      B2B Desk
                    </span>
                  )}
                </div>

                {firm.trustpilotRating !== undefined ? (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#222222] text-[11px]">
                    <span className="text-slate-600 dark:text-[#94A3B8]">
                      {firm.trustpilotLabel} ·{' '}
                      <span className="font-mono">{firm.trustpilotReviews}</span>
                    </span>
                    {firm.trustpilotUrl && (
                      <a
                        href={firm.trustpilotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline font-medium shrink-0"
                      >
                        <span>Reviews</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#222222] text-[11px] text-slate-500 dark:text-[#8E8E93]">
                    {firm.trustpilotLabel ?? 'Institutional HFT / Quant Desk'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
