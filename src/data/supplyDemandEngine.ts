import type { DailyPricePoint, SupplyDemandZone } from '../types/finance';

export function detectSupplyDemandZones(
  history: DailyPricePoint[],
  currentPrice: number
): SupplyDemandZone[] {
  if (history.length < 20) return [];

  const lookback = 5;
  const supplyCandidates: SupplyDemandZone[] = [];
  const demandCandidates: SupplyDemandZone[] = [];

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

    if (isSwingHigh) {
      const futureLow = Math.min(
        ...history.slice(i + 1, Math.min(history.length, i + 12)).map((p) => p.low)
      );
      const reactionPct = Number((((pt.high - futureLow) / pt.high) * 100).toFixed(2));
      if (reactionPct >= 1.8) {
        const lowPrice = Number(Math.max(pt.open, pt.close, pt.high * 0.988).toFixed(2));
        const highPrice = Number(pt.high.toFixed(2));
        const midpoint = Number(((lowPrice + highPrice) / 2).toFixed(2));
        const distancePct = Number((((midpoint - currentPrice) / currentPrice) * 100).toFixed(2));
        const touches = history
          .slice(i + 1)
          .filter((h) => h.high >= lowPrice && h.low <= highPrice).length;

        supplyCandidates.push({
          id: `sup_${pt.date}`,
          type: 'Supply',
          lowPrice,
          highPrice,
          midpoint,
          pivotDate: pt.date,
          touches: Math.max(1, Math.min(touches + 1, 6)),
          reactionPct,
          distancePct,
          status:
            currentPrice > highPrice * 1.01
              ? 'Broken'
              : Math.abs(distancePct) <= 2.5
                ? 'Near Test'
                : 'Active',
        });
      }
    }

    if (isSwingLow) {
      const futureHigh = Math.max(
        ...history.slice(i + 1, Math.min(history.length, i + 12)).map((p) => p.high)
      );
      const reactionPct = Number((((futureHigh - pt.low) / pt.low) * 100).toFixed(2));
      if (reactionPct >= 1.8) {
        const lowPrice = Number(pt.low.toFixed(2));
        const highPrice = Number(Math.min(pt.open, pt.close, pt.low * 1.012).toFixed(2));
        const midpoint = Number(((lowPrice + highPrice) / 2).toFixed(2));
        const distancePct = Number((((midpoint - currentPrice) / currentPrice) * 100).toFixed(2));
        const touches = history
          .slice(i + 1)
          .filter((h) => h.low <= highPrice && h.high >= lowPrice).length;

        demandCandidates.push({
          id: `dem_${pt.date}`,
          type: 'Demand',
          lowPrice,
          highPrice,
          midpoint,
          pivotDate: pt.date,
          touches: Math.max(1, Math.min(touches + 1, 6)),
          reactionPct,
          distancePct,
          status:
            currentPrice < lowPrice * 0.99
              ? 'Broken'
              : Math.abs(distancePct) <= 2.5
                ? 'Near Test'
                : 'Active',
        });
      }
    }
  }

  // Keep the most relevant recent / active zones (top 3 Supply + top 3 Demand)
  const topSupply = supplyCandidates
    .sort((a, b) => (a.status === 'Broken' ? 1 : 0) - (b.status === 'Broken' ? 1 : 0) || b.reactionPct - a.reactionPct)
    .slice(0, 3);
  const topDemand = demandCandidates
    .sort((a, b) => (a.status === 'Broken' ? 1 : 0) - (b.status === 'Broken' ? 1 : 0) || b.reactionPct - a.reactionPct)
    .slice(0, 3);

  return [...topSupply, ...topDemand].sort((a, b) => b.midpoint - a.midpoint);
}
