import type { DailyPricePoint, SupplyDemandZone } from '../types/finance';

function collectZones(
  history: DailyPricePoint[],
  currentPrice: number,
  decimals: number,
  minReactionPct: number
): { supplyCandidates: SupplyDemandZone[]; demandCandidates: SupplyDemandZone[] } {
  const lookback = 5;
  const supplyCandidates: SupplyDemandZone[] = [];
  const demandCandidates: SupplyDemandZone[] = [];
  const breakThreshold = minReactionPct < 1.0 ? 0.0035 : 0.01;
  const nearThresholdPct = minReactionPct < 1.0 ? 1.2 : 2.5;

  for (let i = lookback; i < history.length - lookback; i++) {
    const pt = history[i];
    let isSwingHigh = true;
    let isSwingLow = true;

    for (let k = 1; k <= lookback; k++) {
      if (history[i - k].high >= pt.high || history[i + k].high > pt.high) {
        isSwingHigh = false;
      }
      if (history[i - k].low <= pt.low || history[i + k].low < pt.low) {
        isSwingLow = false;
      }
    }

    if (isSwingHigh && pt.high > 0) {
      const futureLow = Math.min(
        ...history.slice(i + 1, Math.min(history.length, i + 12)).map((p) => p.low)
      );
      const reactionPct = Number((((pt.high - futureLow) / pt.high) * 100).toFixed(2));
      if (reactionPct >= minReactionPct) {
        const bandWidthFactor = minReactionPct < 1.0 ? 0.996 : 0.988;
        const lowPrice = Number(
          Math.max(Math.min(pt.open, pt.close), pt.high * bandWidthFactor).toFixed(decimals)
        );
        const highPrice = Number(pt.high.toFixed(decimals));
        const midpoint = Number(((lowPrice + highPrice) / 2).toFixed(decimals));
        const distancePct =
          currentPrice > 0
            ? Number((((midpoint - currentPrice) / currentPrice) * 100).toFixed(2))
            : 0;
        const touches = history
          .slice(i + 1)
          .filter((h) => h.high >= lowPrice && h.low <= highPrice).length;

        supplyCandidates.push({
          id: `sup_${pt.date}`,
          type: 'Supply',
          lowPrice: Math.min(lowPrice, highPrice),
          highPrice: Math.max(lowPrice, highPrice),
          midpoint,
          pivotDate: pt.date,
          touches: Math.max(1, Math.min(touches + 1, 6)),
          reactionPct,
          distancePct,
          status:
            currentPrice > highPrice * (1 + breakThreshold)
              ? 'Broken'
              : Math.abs(distancePct) <= nearThresholdPct
                ? 'Near Test'
                : 'Active',
        });
      }
    }

    if (isSwingLow && pt.low > 0) {
      const futureHigh = Math.max(
        ...history.slice(i + 1, Math.min(history.length, i + 12)).map((p) => p.high)
      );
      const reactionPct = Number((((futureHigh - pt.low) / pt.low) * 100).toFixed(2));
      if (reactionPct >= minReactionPct) {
        const bandWidthFactor = minReactionPct < 1.0 ? 1.004 : 1.012;
        const lowPrice = Number(pt.low.toFixed(decimals));
        const highPrice = Number(
          Math.min(Math.max(pt.open, pt.close), pt.low * bandWidthFactor).toFixed(decimals)
        );
        const midpoint = Number(((lowPrice + highPrice) / 2).toFixed(decimals));
        const distancePct =
          currentPrice > 0
            ? Number((((midpoint - currentPrice) / currentPrice) * 100).toFixed(2))
            : 0;
        const touches = history
          .slice(i + 1)
          .filter((h) => h.low <= highPrice && h.high >= lowPrice).length;

        demandCandidates.push({
          id: `dem_${pt.date}`,
          type: 'Demand',
          lowPrice: Math.min(lowPrice, highPrice),
          highPrice: Math.max(lowPrice, highPrice),
          midpoint,
          pivotDate: pt.date,
          touches: Math.max(1, Math.min(touches + 1, 6)),
          reactionPct,
          distancePct,
          status:
            currentPrice < lowPrice * (1 - breakThreshold)
              ? 'Broken'
              : Math.abs(distancePct) <= nearThresholdPct
                ? 'Near Test'
                : 'Active',
        });
      }
    }
  }

  return { supplyCandidates, demandCandidates };
}

export function detectSupplyDemandZones(
  history: DailyPricePoint[],
  currentPrice: number,
  decimals = 2
): SupplyDemandZone[] {
  if (history.length < 20) return [];

  const safeDecimals = Math.max(0, Math.min(8, decimals));
  let { supplyCandidates, demandCandidates } = collectZones(
    history,
    currentPrice,
    safeDecimals,
    1.8
  );

  // Low-volatility pairs (such as G10 FX or pegged crosses) typically swing 0.4%–1.5%
  if (supplyCandidates.length === 0 || demandCandidates.length === 0) {
    const fallback = collectZones(history, currentPrice, safeDecimals, 0.45);
    if (supplyCandidates.length === 0) supplyCandidates = fallback.supplyCandidates;
    if (demandCandidates.length === 0) demandCandidates = fallback.demandCandidates;
  }

  // Keep the most relevant recent / active zones (top 3 Supply + top 3 Demand)
  const topSupply = supplyCandidates
    .sort(
      (a, b) =>
        (a.status === 'Broken' ? 1 : 0) - (b.status === 'Broken' ? 1 : 0) ||
        b.reactionPct - a.reactionPct
    )
    .slice(0, 3);
  const topDemand = demandCandidates
    .sort(
      (a, b) =>
        (a.status === 'Broken' ? 1 : 0) - (b.status === 'Broken' ? 1 : 0) ||
        b.reactionPct - a.reactionPct
    )
    .slice(0, 3);

  return [...topSupply, ...topDemand].sort((a, b) => b.midpoint - a.midpoint);
}
