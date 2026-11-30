import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, ExternalLink, Newspaper, RefreshCw } from 'lucide-react';
import type { MarketNewsItem, MarketOverviewPayload } from '../types/finance';
import { safeFetchJson } from '../utils/safeFetch';

interface MarketNewsViewProps {
  overview: MarketOverviewPayload;
  initialSymbol?: string;
}

const MAJOR_PUBLISHERS = [
  { name: 'Reuters Markets', url: 'https://www.reuters.com/markets/' },
  { name: 'CNBC Markets', url: 'https://www.cnbc.com/markets/' },
  { name: 'Bloomberg Markets', url: 'https://www.bloomberg.com/markets' },
  { name: 'Yahoo Finance', url: 'https://finance.yahoo.com/' },
  { name: 'Economic Times Markets', url: 'https://economictimes.indiatimes.com/markets' },
];

const QUICK_TICKER_PILLS = [
  { label: 'All', value: 'ALL' },
  { label: 'AMZN', value: 'AMZN' },
  { label: 'NVDA', value: 'NVDA' },
  { label: 'META', value: 'META' },
  { label: 'AAPL', value: 'AAPL' },
  { label: 'MSFT', value: 'MSFT' },
  { label: 'GOOGL', value: 'GOOGL' },
  { label: 'TSLA', value: 'TSLA' },
  { label: 'AMD', value: 'AMD' },
  { label: 'AVGO', value: 'AVGO' },
  { label: 'CRM', value: 'CRM' },
];

interface MacroCatalyst {
  id: string;
  region: 'US' | 'India' | 'Europe' | 'Global';
  event: string;
  windowLabel: string;
  impact: 'High' | 'Medium';
  focusAssets: string;
  note: string;
}

const MACRO_CATALYSTS: MacroCatalyst[] = [
  {
    id: 'fomc',
    region: 'US',
    event: 'FOMC Rate Decision & Dot Plot Projections',
    windowLabel: '18:00 UTC · Bi-quarterly / 6-week cycle',
    impact: 'High',
    focusAssets: 'ES1! · NVDA · EURUSD · GC1!',
    note: 'Primary driver for US Treasury yields, growth tech multiples, and USD pairs.',
  },
  {
    id: 'us_cpi',
    region: 'US',
    event: 'US Consumer Price Index (CPI / Core CPI)',
    windowLabel: '12:30 UTC · Monthly release',
    impact: 'High',
    focusAssets: 'SPY · BTCUSD · USDJPY · 6E1!',
    note: 'Core services inflation surprise directly reprices front-end rate expectations.',
  },
  {
    id: 'rbi_mpc',
    region: 'India',
    event: 'RBI Monetary Policy Committee (Repo Rate & Liquidity)',
    windowLabel: '04:30 UTC (10:00 IST) · Bi-monthly',
    impact: 'High',
    focusAssets: 'NIFTY50 · HDFCBANK · USDINR',
    note: 'Key catalyst for Nifty Bank credit spreads, INR carry, and domestic cyclicals.',
  },
  {
    id: 'india_gdp',
    region: 'India',
    event: 'India Quarterly GDP & Industrial Production (IIP)',
    windowLabel: '12:00 UTC (17:30 IST) · Quarterly',
    impact: 'Medium',
    focusAssets: 'RELIANCE · TCS · INFY · NIFTY50',
    note: 'Signals domestic capex strength and FII equity inflow appetite.',
  },
  {
    id: 'ecb_rate',
    region: 'Europe',
    event: 'ECB Main Refinancing Rate & Press Conference',
    windowLabel: '13:15 UTC · 6-week cycle',
    impact: 'High',
    focusAssets: 'EURUSD · 6E1! · GBPUSD',
    note: 'Governs EUR/USD rate differentials and Euro FX futures volatility.',
  },
  {
    id: 'us_nfp',
    region: 'Global',
    event: 'US Non-Farm Payrolls & Unemployment Rate',
    windowLabel: '12:30 UTC · First Friday monthly',
    impact: 'High',
    focusAssets: 'ES1! · GC1! · EURUSD · BTCUSD',
    note: 'High-impact macro volatility window across indices, gold, FX, and crypto.',
  },
];

function computeExchangeSessions(now: Date) {
  const day = now.getUTCDay(); // 0=Sun, 6=Sat
  const isWeekend = day === 0 || day === 6;
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();

  const specs = [
    { name: 'NYSE / NASDAQ', tz: 'New York', openUtc: 14 * 60 + 30, closeUtc: 21 * 60, alwaysOpen: false },
    { name: 'NSE / BSE', tz: 'Mumbai (IST)', openUtc: 3 * 60 + 45, closeUtc: 10 * 60, alwaysOpen: false },
    { name: 'LSE / FX London', tz: 'London', openUtc: 8 * 60, closeUtc: 16 * 60 + 30, alwaysOpen: false },
    { name: 'TSE Tokyo', tz: 'Tokyo', openUtc: 0, closeUtc: 6 * 60, alwaysOpen: false },
    { name: 'CME Globex / Crypto', tz: '24/5 & 24/7', openUtc: 0, closeUtc: 24 * 60, alwaysOpen: true },
  ];

  return specs.map((s) => {
    const open = s.alwaysOpen
      ? s.name.includes('Crypto')
        ? true
        : !isWeekend
      : !isWeekend && mins >= s.openUtc && mins < s.closeUtc;
    return { ...s, open };
  });
}

export function MarketNewsView({
  overview,
  initialSymbol = 'ALL',
}: MarketNewsViewProps) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [limit, setLimit] = useState(12);
  const [sentimentFilter, setSentimentFilter] = useState<'All' | 'Positive' | 'Neutral' | 'Cautious'>('All');
  const [macroRegion, setMacroRegion] = useState<'All' | 'US' | 'India' | 'Europe' | 'Global'>('All');
  const [news, setNews] = useState<MarketNewsItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [deduplicatedCount, setDeduplicatedCount] = useState(0);
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowUtc, setNowUtc] = useState(() => new Date());

  useEffect(() => {
    setSymbol(initialSymbol);
    setLimit(12);
  }, [initialSymbol]);

  useEffect(() => {
    const id = setInterval(() => setNowUtc(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const exchangeSessions = useMemo(() => computeExchangeSessions(nowUtc), [nowUtc]);
  const visibleMacro = useMemo(
    () =>
      macroRegion === 'All'
        ? MACRO_CATALYSTS
        : MACRO_CATALYSTS.filter((m) => m.region === macroRegion),
    [macroRegion]
  );

  const loadNews = async (
    targetSymbol = symbol,
    targetLimit = limit,
    targetSentiment = sentimentFilter,
    forceRefresh = false,
    isLoadMore = false
  ) => {
    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const qs = new URLSearchParams({
        symbol: targetSymbol,
        sentiment: targetSentiment,
        limit: String(targetLimit),
        offset: '0',
      });
      if (forceRefresh) qs.set('refresh', '1');

      const res = await safeFetchJson<{
        news?: MarketNewsItem[];
        totalCount?: number;
        deduplicatedCount?: number;
        sources?: string[];
      }>(`/api/news?${qs.toString()}`);
      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Failed to fetch market news');
      }
      const data = res.data;
      setNews(Array.isArray(data.news) ? data.news : []);
      setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : 0);
      setDeduplicatedCount(typeof data.deduplicatedCount === 'number' ? data.deduplicatedCount : 0);
      setSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'News service unavailable');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadNews(symbol, limit, sentimentFilter, false, limit > 12);
  }, [symbol, limit, sentimentFilter]);

  const handleSelectSymbol = (nextSymbol: string) => {
    setSymbol(nextSymbol);
    setLimit(12);
  };

  const handleSelectSentiment = (nextSentiment: 'All' | 'Positive' | 'Neutral' | 'Cautious') => {
    setSentimentFilter(nextSentiment);
    setLimit(12);
  };

  const visibleNews = news;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Market &amp; Company News
            </h2>
            <p className="mt-1 text-sm font-normal text-slate-500 dark:text-[#94A3B8]">
              Live multi-ticker headlines aggregated from Yahoo Finance, MarketWatch, and configured market wires.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={symbol}
              onChange={(e) => handleSelectSymbol(e.target.value)}
              aria-label="Filter news by ticker"
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            >
              <option value="ALL">General market news</option>
              <option value="GENERAL">Macro &amp; Quant</option>
              {overview.equities.map((eq) => (
                <option key={eq.ticker} value={eq.ticker}>
                  {eq.ticker} — {eq.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => loadNews(symbol, limit, sentimentFilter, true, false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg ai-cta whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh News
            </button>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] border border-transparent dark:border-[#222222] rounded-lg">
              {(['All', 'Positive', 'Neutral', 'Cautious'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSelectSentiment(s)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    sentimentFilter === s
                      ? 'bg-white dark:bg-[#171717] text-slate-900 dark:text-[#F8FAFC]'
                      : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Ticker Filter Chips + Deduplication Meta */}
        <div className="pt-3 border-t border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_TICKER_PILLS.map((pill) => {
              const active = symbol.toUpperCase() === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => handleSelectSymbol(pill.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                      : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-normal text-slate-500 dark:text-[#94A3B8] shrink-0 tabular-nums">
            Showing {visibleNews.length} of {totalCount}
            {deduplicatedCount > 0 ? ` · ${deduplicatedCount} duplicates removed` : ''}
            {sources.length > 0
              ? ` · ${sources.slice(0, 3).join(', ')}${sources.length > 3 ? ` +${sources.length - 3}` : ''}`
              : ''}
          </div>
        </div>

        {/* Official & Major News Sources */}
        <div className="pt-3 border-t border-slate-200 dark:border-[#222222]">
          <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93] mb-2">
            Official and major news sources
          </div>
          <div className="flex flex-wrap gap-2">
            {MAJOR_PUBLISHERS.map((pub) => (
              <a
                key={pub.name}
                href={pub.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#94A3B8] hover:border-[#38BDF8]/60 hover:text-slate-900 dark:hover:text-[#F8FAFC] transition-colors"
              >
                <span>{pub.name}</span>
                <ExternalLink className="w-3 h-3 text-slate-400 dark:text-[#8E8E93]" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {error ? (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-[#F43F5E]/40 bg-rose-50 dark:bg-[#F43F5E]/10 text-sm text-rose-800 dark:text-[#F43F5E]">
          {error}
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          <div className="h-44 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#222222] rounded-xl" />
          <div className="h-44 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#222222] rounded-xl" />
          <div className="h-44 bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#222222] rounded-xl" />
        </div>
      ) : visibleNews.length === 0 ? (
        <div className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-10 text-center">
          <Newspaper className="w-8 h-8 text-slate-400 dark:text-[#8E8E93] mx-auto" />
          <div className="mt-3 text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
            No news articles match this filter
          </div>
          <button
            type="button"
            onClick={() => {
              handleSelectSymbol('ALL');
              setSentimentFilter('All');
            }}
            className="mt-3 px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717]"
          >
            Show All News
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleNews.map((item) => (
              <article
                key={item.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] flex flex-col justify-between gap-4 hover:border-[#38BDF8]/40 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-normal text-slate-500 dark:text-[#8E8E93]">
                    <span className="truncate">
                      <strong className="font-semibold text-[#38BDF8]">
                        {item.symbol}
                      </strong>{' '}
                      · {item.source}
                    </span>
                    <span
                      className={`font-medium shrink-0 ${
                        item.sentiment === 'Positive'
                          ? 'text-[#10B981]'
                          : item.sentiment === 'Cautious'
                            ? 'text-[#F59E0B]'
                            : 'text-slate-500 dark:text-[#94A3B8]'
                      }`}
                    >
                      {item.sentiment}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold leading-snug text-slate-900 dark:text-[#F8FAFC]">
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#38BDF8] transition-colors inline-flex items-start gap-1.5"
                      >
                        <span>{item.headline}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1 text-[#64748B]" />
                      </a>
                    ) : (
                      item.headline
                    )}
                  </h3>

                  <p className="text-xs font-normal leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                    {item.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-[#222222] flex items-center justify-between text-xs font-normal text-slate-500 dark:text-[#8E8E93] tabular-nums">
                  <span>{item.publishedAt}</span>
                  <span>{item.category}</span>
                </div>
              </article>
            ))}
          </div>

          {news.length < totalCount && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => setLimit((prev) => prev + 6)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-800 dark:text-[#F8FAFC] hover:border-[#38BDF8]/50 hover:bg-slate-50 dark:hover:bg-[#171717] transition-colors disabled:opacity-60"
              >
                {loadingMore ? 'Loading more headlines...' : `More company news (+6 · ${totalCount - news.length} remaining)`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Global Exchange Session Clock & Macro Catalyst Calendar */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#222222]">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#38BDF8]" />
              <span>Global Exchange Session Clock &amp; Macro Catalyst Calendar</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
              UTC Reference: {nowUtc.toISOString().slice(0, 16).replace('T', ' ')} UTC
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'US', 'India', 'Europe', 'Global'] as const).map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setMacroRegion(reg)}
                className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
                  macroRegion === reg
                    ? 'border-transparent ai-cta'
                    : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>
        </div>

        {/* Live Session Status Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {exchangeSessions.map((sess) => (
            <div
              key={sess.name}
              className="p-3 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs"
            >
              <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">{sess.name}</div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">{sess.tz}</div>
              <div
                className={`mt-2 font-mono font-semibold ${
                  sess.open ? 'text-[#10B981]' : 'text-slate-500 dark:text-[#8E8E93]'
                }`}
              >
                {sess.open ? 'SESSION OPEN' : 'CLOSED'}
              </div>
            </div>
          ))}
        </div>

        {/* Macro Catalyst Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleMacro.map((ev) => (
            <div
              key={ev.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50/70 dark:bg-[#000000] space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-slate-500 dark:text-[#8E8E93]">
                  {ev.region} · {ev.impact} Impact
                </span>
                <Calendar className="w-3.5 h-3.5 text-[#38BDF8]" />
              </div>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                {ev.event}
              </div>
              <div className="text-xs font-mono text-[#38BDF8]">{ev.windowLabel}</div>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">{ev.note}</p>
              <div className="pt-2 border-t border-slate-200 dark:border-[#222222] text-[11px] font-mono text-slate-500 dark:text-[#8E8E93]">
                Watch: {ev.focusAssets}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
