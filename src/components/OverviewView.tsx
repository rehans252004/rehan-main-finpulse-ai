import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlasData from 'world-atlas/countries-110m.json';
import type {
  ActiveModule,
  AssetClass,
  GlobalIndexQuote,
  MarketOverviewPayload,
  SectorName,
} from '../types/finance';

interface OverviewViewProps {
  overview: MarketOverviewPayload;
  onInspectStock: (ticker: string) => void;
  onNavigate: (module: ActiveModule) => void;
  onOpenSector?: (sector: SectorName) => void;
}

interface CountryFeature {
  id: string;
  name: string;
  d: string;
}

const POP_EASE = [0.16, 1, 0.3, 1] as const;

export function OverviewView({
  overview,
  onInspectStock,
  onNavigate,
  onOpenSector,
}: OverviewViewProps) {
  const [activeIndexPos, setActiveIndexPos] = useState(4);
  const [paused, setPaused] = useState(false);
  const [directoryTab, setDirectoryTab] = useState<AssetClass>('US Equities');
  const [directoryQuery, setDirectoryQuery] = useState('');
  const shouldReduceMotion = useReducedMotion();

  const indices = overview.globalIndices ?? [];
  const activeIndex: GlobalIndexQuote | undefined = indices[activeIndexPos] ?? indices[0];

  useEffect(() => {
    if (paused || indices.length <= 1) return;
    const id = setInterval(() => {
      setActiveIndexPos((prev) => (prev + 1) % indices.length);
    }, 6000);
    return () => clearInterval(id);
  }, [paused, indices.length]);

  const { countryPaths, projectedMarkers, indexByCountryIso } = useMemo(() => {
    const topo = worldAtlasData as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const geo = feature(topo, topo.objects.countries);
    const filteredFeatures = geo.features.filter((f) => String(f.id) !== '010');
    const filteredCollection = {
      type: 'FeatureCollection' as const,
      features: filteredFeatures,
    };

    const projection = geoNaturalEarth1().fitExtent(
      [
        [16, 14],
        [944, 426],
      ],
      filteredCollection
    );
    const pathGenerator = geoPath(projection);

    const paths: CountryFeature[] = filteredFeatures
      .map((f) => {
        const d = pathGenerator(f);
        if (!d) return null;
        return {
          id: String(f.id ?? ''),
          name: String(f.properties?.name ?? ''),
          d,
        };
      })
      .filter((x): x is CountryFeature => Boolean(x));

    const isoMap = new Map<string, { quote: GlobalIndexQuote; pos: number }>();
    const markers = indices.map((idx, pos) => {
      isoMap.set(idx.countryIso, { quote: idx, pos });
      const coords = projection([idx.lon, idx.lat]) ?? [480, 220];
      return {
        quote: idx,
        pos,
        x: coords[0],
        y: coords[1],
        lx: coords[0] + idx.labelDx,
        ly: coords[1] + idx.labelDy,
      };
    });

    return {
      countryPaths: paths,
      projectedMarkers: markers,
      indexByCountryIso: isoMap,
    };
  }, [indices]);

  const metrics = useMemo(() => {
    const eqs = overview.equities;
    const avgChange =
      eqs.reduce((sum, e) => sum + e.dayChangePct, 0) / Math.max(1, eqs.length);
    const sorted = [...eqs].sort((a, b) => b.dayChangePct - a.dayChangePct);
    return {
      trackedCount: eqs.length,
      avgChange,
      highest: sorted[0],
      lowest: sorted[sorted.length - 1],
      topMovers: sorted.slice(0, 5),
      topLosers: [...sorted].reverse().slice(0, 5),
    };
  }, [overview.equities]);

  const globalBreadth = useMemo(() => {
    const advancers = indices.filter((i) => i.changePct >= 0).length;
    const decliners = indices.length - advancers;
    return { advancers, decliners };
  }, [indices]);

  const directoryItems = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    return overview.equities.filter((e) => {
      if (e.assetClass !== directoryTab) return false;
      if (!q) return true;
      return (
        e.ticker.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.industry.toLowerCase().includes(q)
      );
    });
  }, [overview.equities, directoryTab, directoryQuery]);

  const assetCounts = useMemo(() => {
    const counts: Record<AssetClass, number> = {
      'US Equities': 0,
      'Indian Market': 0,
      Crypto: 0,
      Forex: 0,
      Futures: 0,
    };
    for (const eq of overview.equities) {
      counts[eq.assetClass] = (counts[eq.assetClass] ?? 0) + 1;
    }
    return counts;
  }, [overview.equities]);

  const cycleIndex = (delta: number) => {
    if (!indices.length) return;
    setActiveIndexPos((prev) => (prev + delta + indices.length) % indices.length);
  };

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A]">
          <div className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Instruments tracked
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
            {metrics.trackedCount}
          </div>
          <div className="mt-1.5 text-xs font-normal text-slate-500 dark:text-[#8E8E93]">
            {overview.liveQuoteCount > 0
              ? `${overview.liveQuoteCount} live Yahoo Finance quotes · US, NSE, Crypto, FX, Futures`
              : 'US, NSE, Crypto, Forex & Futures universe'}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A]">
          <div className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Average change (1D)
          </div>
          <div
            className={`mt-2 text-3xl font-bold tabular-nums ${
              metrics.avgChange >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
            }`}
          >
            {metrics.avgChange >= 0 ? '+' : ''}
            {metrics.avgChange.toFixed(2)}%
          </div>
          <div className="mt-1.5 text-xs font-normal text-slate-500 dark:text-[#8E8E93]">
            Equal-weighted daily return across universe
          </div>
        </div>

        <button
          type="button"
          onClick={() => onInspectStock(metrics.highest.ticker)}
          className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-left hover:bg-slate-50 dark:hover:bg-[#171717] hover:border-[#10B981]/60 transition-colors"
        >
          <div className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Highest performer
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
            {metrics.highest.name}
          </div>
          <div className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium badge-bullish tabular-nums">
            {metrics.highest.ticker} · {metrics.highest.dayChangePct >= 0 ? '+' : ''}
            {metrics.highest.dayChangePct.toFixed(2)}%
          </div>
        </button>

        <button
          type="button"
          onClick={() => onInspectStock(metrics.lowest.ticker)}
          className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-left hover:bg-slate-50 dark:hover:bg-[#171717] hover:border-[#F43F5E]/60 transition-colors"
        >
          <div className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Lowest performer
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
            {metrics.lowest.name}
          </div>
          <div className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium badge-bearish tabular-nums">
            {metrics.lowest.ticker} · {metrics.lowest.dayChangePct >= 0 ? '+' : ''}
            {metrics.lowest.dayChangePct.toFixed(2)}%
          </div>
        </button>
      </section>

      {/* Global Markets Interactive P&L World Map */}
      <section className="rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Global Markets P&amp;L Map
              </h2>
              <span className="px-2 py-0.5 rounded text-xs font-normal badge-bullish tabular-nums">
                {globalBreadth.advancers} Up
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-normal badge-bearish tabular-nums">
                {globalBreadth.decliners} Down
              </span>
            </div>
            <p className="text-xs font-normal text-slate-500 dark:text-[#94A3B8] mt-0.5">
              {indices.filter((i) => i.isLive).length > 0
                ? 'Live quotes via Yahoo Finance'
                : 'Global benchmark index series'}{' '}
              · 12 countries · instant P&amp;L coloring &amp; rotating spotlight
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => cycleIndex(-1)}
              aria-label="Previous global index"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
            >
              {paused ? (
                <Play className="w-3.5 h-3.5 text-[#38BDF8]" />
              ) : (
                <Pause className="w-3.5 h-3.5 text-[#38BDF8]" />
              )}
              <span>{paused ? 'Resume rotation' : 'Pause rotation'}</span>
            </button>
            <button
              type="button"
              onClick={() => cycleIndex(1)}
              aria-label="Next global index"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Real Natural Earth SVG Map with Country P&L Fills + Instant Labels */}
        <div className="relative bg-[#000000] border-b border-slate-200 dark:border-[#222222] px-3 sm:px-5 pt-4 pb-5 overflow-hidden">
          <svg
            viewBox="0 0 960 440"
            className="w-full h-auto max-h-[420px] select-none"
            role="img"
            aria-label="Interactive global stock market P&L map by country"
          >
            {/* Ocean coordinate grid */}
            <g stroke="#1A1A1A" strokeWidth="0.8">
              {[88, 176, 264, 352].map((y) => (
                <line key={`lat-${y}`} x1="0" y1={y} x2="960" y2={y} />
              ))}
              {[160, 320, 480, 640, 800].map((x) => (
                <line key={`lon-${x}`} x1={x} y1="0" x2={x} y2="440" />
              ))}
            </g>

            {/* Real World Country Polygons shaded by Gain/Loss */}
            <g>
              {countryPaths.map((c) => {
                const tracked = indexByCountryIso.get(c.id);
                let fill = '#171717';
                let stroke = '#2E2E2E';
                let strokeWidth = 0.6;
                const isSelected = tracked && tracked.pos === activeIndexPos;

                if (tracked) {
                  const isPos = tracked.quote.changePct >= 0;
                  if (isSelected) {
                    fill = isPos ? '#10B981' : '#F43F5E';
                    stroke = '#F8FAFC';
                    strokeWidth = 1.2;
                  } else {
                    fill = isPos ? '#0D7A59' : '#B91C1C';
                    stroke = isPos ? '#34D399' : '#FB7185';
                    strokeWidth = 0.9;
                  }
                }

                return (
                  <path
                    key={`${c.id}-${c.name}`}
                    d={c.d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    onMouseEnter={() => {
                      if (tracked) setActiveIndexPos(tracked.pos);
                    }}
                    onClick={() => {
                      if (tracked) setActiveIndexPos(tracked.pos);
                    }}
                    className={tracked ? 'cursor-pointer transition-colors duration-200' : ''}
                  />
                );
              })}
            </g>

            {/* Every Country P&L Callout Tag directly on the map */}
            <g>
              {projectedMarkers.map(({ quote, pos, x, y, lx, ly }) => {
                const isSelected = pos === activeIndexPos;
                const isPos = quote.changePct >= 0;
                const pctText = `${isPos ? '+' : ''}${quote.changePct.toFixed(2)}%`;
                const labelText = `${quote.countryCode} ${pctText}`;
                const boxWidth = Math.max(66, labelText.length * 6.5 + 12);
                const boxX = lx - boxWidth / 2;
                const boxY = ly - 10;

                return (
                  <g
                    key={quote.symbol}
                    onMouseEnter={() => setActiveIndexPos(pos)}
                    onClick={() => setActiveIndexPos(pos)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={x}
                      y1={y}
                      x2={lx}
                      y2={ly}
                      stroke={isPos ? '#10B981' : '#F43F5E'}
                      strokeOpacity={isSelected ? 0.95 : 0.6}
                      strokeWidth={isSelected ? 1.4 : 0.9}
                    />

                    {isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r={9}
                        fill={isPos ? 'rgba(16,185,129,0.28)' : 'rgba(244,63,94,0.28)'}
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 4.5 : 3.2}
                      fill={isPos ? '#10B981' : '#F43F5E'}
                      stroke="#000000"
                      strokeWidth="1.2"
                    />

                    <rect
                      x={boxX}
                      y={boxY}
                      width={boxWidth}
                      height={19}
                      rx={4}
                      fill={isSelected ? '#0A0A0A' : 'rgba(0, 0, 0, 0.92)'}
                      stroke={
                        isSelected
                          ? isPos
                            ? '#10B981'
                            : '#F43F5E'
                          : isPos
                            ? 'rgba(16, 185, 129, 0.55)'
                            : 'rgba(244, 63, 94, 0.55)'
                      }
                      strokeWidth={isSelected ? 1.3 : 0.8}
                    />
                    <text
                      x={lx}
                      y={ly + 3.2}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="Outfit, ui-sans-serif, system-ui, sans-serif"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isPos ? '#10B981' : '#F43F5E'}
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Bottom-Left Active Country Spotlight Overlay */}
          {activeIndex && (
            <div className="mt-3 sm:mt-0 sm:absolute sm:bottom-5 sm:left-5 px-4 py-2.5 rounded-lg border border-[#222222] bg-[#0A0A0A]/75 backdrop-blur-md shadow-lg">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#F8FAFC] tabular-nums">
                <span>{activeIndex.displayCode}</span>
                <span
                  className={
                    activeIndex.changePct >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                  }
                >
                  {activeIndex.changePct >= 0 ? '+' : ''}
                  {activeIndex.changePct.toFixed(2)}%
                </span>
                <span className="text-[11px] font-normal text-[#94A3B8]">
                  {activeIndex.isLive ? 'Live' : 'Model'}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-normal text-[#94A3B8] tabular-nums">
                {activeIndex.country} · {activeIndex.currency}{' '}
                {activeIndex.price.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
            </div>
          )}

          {/* Bottom-Right Map Color Key */}
          <div className="mt-2 sm:mt-0 sm:absolute sm:bottom-5 sm:right-5 px-3 py-1.5 rounded-lg border border-[#222222] bg-[#0A0A0A]/75 backdrop-blur-md flex items-center gap-4 text-[11px] font-normal text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0D7A59] border border-[#10B981]" />
              Gain (+%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#B91C1C] border border-[#F43F5E]" />
              Loss (-%)
            </span>
          </div>
        </div>

        {/* Clickable Global Indices Grid for instant country scanning */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-x divide-slate-200 dark:divide-[#222222]">
          {indices.map((idx, pos) => {
            const isSelected = pos === activeIndexPos;
            const isPos = idx.changePct >= 0;
            return (
              <button
                key={idx.symbol}
                type="button"
                onClick={() => setActiveIndexPos(pos)}
                className={`p-3.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-sky-50/70 dark:bg-[#171717]'
                    : 'hover:bg-slate-50 dark:hover:bg-[#171717]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                    {idx.countryCode} · {idx.displayCode}
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      isPos ? 'text-[#10B981]' : 'text-[#F43F5E]'
                    }`}
                  >
                    {isPos ? '+' : ''}
                    {idx.changePct.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-normal text-slate-500 dark:text-[#8E8E93] tabular-nums">
                  <span>{idx.country}</span>
                  <span>{idx.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Whole Sectors Animated Pop Grid */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: POP_EASE }}
        className="rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200 dark:border-[#222222]">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Market Sectors
            </h2>
            <p className="mt-0.5 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
              Equal-weighted 1D sector performance, aggregate market cap, and average valuation multiple.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sectors')}
            className="text-xs font-medium text-[#38BDF8] hover:underline self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            Open full heatmap
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {overview.sectors.map((sector, idx) => {
            const isPos = sector.avgDayChangePct >= 0;
            return (
              <motion.button
                key={sector.sector}
                type="button"
                onClick={() =>
                  onOpenSector ? onOpenSector(sector.sector) : onNavigate('sectors')
                }
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: shouldReduceMotion ? 0 : idx * 0.035,
                  ease: POP_EASE,
                }}
                whileHover={shouldReduceMotion ? undefined : { y: -3, scale: 1.02 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50/60 dark:bg-[#000000]/70 text-left hover:bg-slate-100/80 dark:hover:bg-[#171717] hover:border-[#38BDF8]/50 transition-colors will-change-transform flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {sector.sector}
                    </span>
                    <span
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        isPos ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {sector.avgDayChangePct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-normal text-slate-500 dark:text-[#94A3B8] tabular-nums">
                    Cap ${sector.totalMarketCapB.toLocaleString('en-US')}B · Avg P/E{' '}
                    {sector.avgPeRatio.toFixed(1)}x
                  </div>
                  {sector.topCompanies && sector.topCompanies.length > 0 && (
                    <div className="mt-1.5 text-xs font-normal text-slate-600 dark:text-[#CBD5E1] truncate">
                      {sector.topCompanies.join(' · ')}
                    </div>
                  )}
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-[#222222]/60 flex items-center justify-between text-xs font-normal text-slate-500 dark:text-[#8E8E93] tabular-nums">
                  <span>{sector.stockCount} stocks · Top {sector.topPerformer}</span>
                  <span>
                    {sector.avgYtdChangePct >= 0 ? '+' : ''}
                    {sector.avgYtdChangePct.toFixed(1)}% 1Y
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* Top Movers & Top Losers Animated Pop Panels */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Movers */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28, delay: shouldReduceMotion ? 0 : 0.08, ease: POP_EASE }}
          className="rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#222222]">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#10B981]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Top Movers
              </h2>
            </div>
            <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
              1D gainers
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {metrics.topMovers.map((eq, idx) => {
              const currency = eq.currencySymbol ?? '$';
              const decimals = eq.priceDecimals ?? 2;
              return (
                <motion.button
                  key={eq.ticker}
                  type="button"
                  onClick={() => onInspectStock(eq.ticker)}
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.93, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{
                    duration: 0.26,
                    delay: shouldReduceMotion ? 0 : 0.1 + idx * 0.045,
                    ease: POP_EASE,
                  }}
                  whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.015 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50/60 dark:bg-[#000000]/70 hover:bg-emerald-50/50 dark:hover:bg-[#171717] hover:border-[#10B981]/50 flex items-center justify-between gap-3 text-left transition-colors will-change-transform"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                        {eq.ticker}
                      </span>
                      <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8] truncate">
                        {eq.name}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-normal text-slate-500 dark:text-[#8E8E93]">
                      {eq.sector}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-[#10B981]">
                      {eq.dayChangePct >= 0 ? '+' : ''}
                      {eq.dayChangePct.toFixed(2)}%
                    </div>
                    <div className="mt-0.5 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                      {currency}
                      {eq.currentPrice.toLocaleString('en-US', {
                        minimumFractionDigits: decimals,
                        maximumFractionDigits: decimals,
                      })}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>

        {/* Top Losers */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28, delay: shouldReduceMotion ? 0 : 0.12, ease: POP_EASE }}
          className="rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#222222]">
            <div className="flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-[#F43F5E]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Top Losers
              </h2>
            </div>
            <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
              1D decliners
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {metrics.topLosers.map((eq, idx) => {
              const currency = eq.currencySymbol ?? '$';
              const decimals = eq.priceDecimals ?? 2;
              return (
                <motion.button
                  key={eq.ticker}
                  type="button"
                  onClick={() => onInspectStock(eq.ticker)}
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.93, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{
                    duration: 0.26,
                    delay: shouldReduceMotion ? 0 : 0.14 + idx * 0.045,
                    ease: POP_EASE,
                  }}
                  whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.015 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50/60 dark:bg-[#000000]/70 hover:bg-rose-50/50 dark:hover:bg-[#171717] hover:border-[#F43F5E]/50 flex items-center justify-between gap-3 text-left transition-colors will-change-transform"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                        {eq.ticker}
                      </span>
                      <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8] truncate">
                        {eq.name}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-normal text-slate-500 dark:text-[#8E8E93]">
                      {eq.sector}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-[#F43F5E]">
                      {eq.dayChangePct >= 0 ? '+' : ''}
                      {eq.dayChangePct.toFixed(2)}%
                    </div>
                    <div className="mt-0.5 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                      {currency}
                      {eq.currentPrice.toLocaleString('en-US', {
                        minimumFractionDigits: decimals,
                        maximumFractionDigits: decimals,
                      })}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* Stocks, Cryptos, Forex & Futures Discovery Directory */}
      <section className="rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#222222]">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Stocks, Cryptos, Forex &amp; Futures Directory
            </h2>
            <p className="mt-0.5 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
              Explore every tracked market class and click any instrument to inspect live TradingView charts and company fundamentals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={directoryQuery}
                onChange={(e) => setDirectoryQuery(e.target.value)}
                placeholder={`Filter ${directoryTab.toLowerCase()}...`}
                aria-label="Filter directory instruments"
                className="w-44 sm:w-52 pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            {(
              ['US Equities', 'Indian Market', 'Crypto', 'Forex', 'Futures'] as AssetClass[]
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setDirectoryTab(tab);
                  setDirectoryQuery('');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  directoryTab === tab
                    ? 'border-transparent ai-cta'
                    : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                }`}
              >
                {tab} ({assetCounts[tab]})
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3 max-h-[420px] overflow-y-auto pr-1">
          {directoryItems.map((eq, idx) => {
            const currency = eq.currencySymbol ?? '$';
            const decimals = eq.priceDecimals ?? 2;
            const isPos = eq.dayChangePct >= 0;
            const tvTarget =
              eq.tvSymbol || `${eq.exchangePrefix || 'NASDAQ'}:${eq.ticker}`;
            return (
              <motion.div
                key={eq.ticker}
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: shouldReduceMotion ? 0 : Math.min(idx, 12) * 0.02,
                  ease: POP_EASE,
                }}
                whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.02 }}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50/60 dark:bg-[#000000]/70 hover:bg-slate-100/80 dark:hover:bg-[#171717] hover:border-[#38BDF8]/50 text-left transition-colors will-change-transform flex flex-col justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onInspectStock(eq.ticker)}
                  className="text-left space-y-1.5 w-full"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {eq.ticker}
                    </span>
                    <span
                      className={`text-xs font-bold tabular-nums shrink-0 ${
                        isPos ? 'text-[#10B981]' : 'text-[#F43F5E]'
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {eq.dayChangePct.toFixed(2)}%
                    </span>
                  </div>
                  <div className="text-xs font-normal text-slate-600 dark:text-[#CBD5E1] truncate">
                    {eq.name}
                  </div>
                </button>
                <div className="flex items-center justify-between text-[11px] font-normal text-slate-500 dark:text-[#8E8E93] tabular-nums gap-1">
                  <button
                    type="button"
                    onClick={() => onInspectStock(eq.ticker)}
                    className="truncate text-left hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                  >
                    {eq.sector}
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {eq.assetClass === 'Futures' && (
                      <a
                        href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvTarget)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Open ${tvTarget} on TradingView`}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25"
                      >
                        <span>TV</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                    <span>
                      {currency}
                      {eq.currentPrice.toLocaleString('en-US', {
                        minimumFractionDigits: decimals,
                        maximumFractionDigits: decimals,
                      })}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Quick Navigation Strip to Core Modules */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('markets')}
          className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-left hover:bg-slate-50 dark:hover:bg-[#171717] hover:border-[#38BDF8]/50 transition-colors"
        >
          <div className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            Market Explorer &amp; TradingView
          </div>
          <p className="mt-1 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Inspect live equity quotes, interactive TradingView candlesticks, SMA overlays, and valuation metrics.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('supply_demand')}
          className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-left hover:bg-slate-50 dark:hover:bg-[#171717] hover:border-[#38BDF8]/50 transition-colors"
        >
          <div className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            Supply &amp; Demand Zones
          </div>
          <p className="mt-1 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Detect swing-pivot institutional accumulation and distribution price bands across timeframes.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-left hover:bg-slate-50 dark:hover:bg-[#171717] hover:border-[#38BDF8]/50 transition-colors"
        >
          <div className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            Automated Reports &amp; CSV
          </div>
          <p className="mt-1 text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
            Synthesize grounded equity research memos and download structured 252-day CSV datasets.
          </p>
        </button>
      </section>
    </div>
  );
}
