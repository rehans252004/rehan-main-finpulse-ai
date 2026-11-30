import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { DailyPricePoint } from '../types/finance';

interface TradingViewChartProps {
  symbol: string;
  tvSymbol?: string;
  exchangePrefix?: string;
  history?: DailyPricePoint[];
  isDark: boolean;
}

type TvInterval = '5' | '15' | '60' | '240' | 'D' | 'W';
type TvStyle = '1' | '8' | '3' | '0';
type StudyId =
  | 'MASimple@tv-basicstudies'
  | 'RSI@tv-basicstudies'
  | 'MACD@tv-basicstudies'
  | 'BB@tv-basicstudies';

export function TradingViewChart({
  symbol,
  tvSymbol: explicitTvSymbol,
  exchangePrefix = 'NASDAQ',
  history = [],
  isDark,
}: TradingViewChartProps) {
  const [interval, setInterval] = useState<TvInterval>('D');
  const [chartStyle, setChartStyle] = useState<TvStyle>('1');
  const [activeStudies, setActiveStudies] = useState<StudyId[]>([
    'MASimple@tv-basicstudies',
  ]);
  const [renderFallback, setRenderFallback] = useState(false);

  const widgetContainerRef = useRef<HTMLDivElement | null>(null);
  const tvSymbol = explicitTvSymbol || `${exchangePrefix}:${symbol}`;
  const theme = isDark ? 'dark' : 'light';

  const toggleStudy = (study: StudyId) => {
    setActiveStudies((prev) =>
      prev.includes(study) ? prev.filter((s) => s !== study) : [...prev, study]
    );
  };

  useEffect(() => {
    if (renderFallback) return;
    const container = widgetContainerRef.current;
    if (!container) return;

    container.replaceChildren();

    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget';
    widgetDiv.style.height = '100%';
    widgetDiv.style.width = '100%';

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src =
      'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol: tvSymbol,
      interval,
      timezone: 'Etc/UTC',
      theme,
      style: chartStyle,
      locale: 'en',
      backgroundColor: isDark ? '#000000' : '#FFFFFF',
      gridColor: isDark ? 'rgba(38, 38, 38, 0.7)' : 'rgba(226, 232, 240, 0.7)',
      hide_top_toolbar: false,
      hide_side_toolbar: false,
      allow_symbol_change: true,
      save_image: true,
      withdateranges: true,
      studies: activeStudies,
      support_host: 'https://www.tradingview.com',
    });

    script.onerror = () => {
      setRenderFallback(true);
    };

    container.appendChild(widgetDiv);
    container.appendChild(script);

    return () => {
      container.replaceChildren();
    };
  }, [tvSymbol, interval, chartStyle, theme, isDark, activeStudies, renderFallback]);

  const candles = useMemo(() => history.slice(-65), [history]);
  const ohlcBounds = useMemo(() => {
    if (!candles.length) return { min: 0, max: 100 };
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const min = Math.min(...lows);
    const max = Math.max(...highs);
    const pad = (max - min) * 0.08 || 0.001;
    return { min: min - pad, max: max + pad };
  }, [candles]);

  return (
    <div className="space-y-3">
      {/* Pro TradingView Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] border border-slate-200 dark:border-[#222222] rounded-lg">
            {(
              [
                { id: '5', label: '5m' },
                { id: '15', label: '15m' },
                { id: '60', label: '1H' },
                { id: '240', label: '4H' },
                { id: 'D', label: '1D' },
                { id: 'W', label: '1W' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setInterval(item.id)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  interval === item.id
                    ? 'ai-cta'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] border border-slate-200 dark:border-[#222222] rounded-lg">
            {(
              [
                { id: '1', label: 'Candles' },
                { id: '8', label: 'Heikin Ashi' },
                { id: '3', label: 'Area' },
                { id: '0', label: 'Bars' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setChartStyle(st.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartStyle === st.id
                    ? 'bg-white dark:bg-[#171717] text-slate-900 dark:text-[#F8FAFC] shadow-xs'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'MASimple@tv-basicstudies', label: 'SMA' },
              { id: 'RSI@tv-basicstudies', label: 'RSI' },
              { id: 'MACD@tv-basicstudies', label: 'MACD' },
              { id: 'BB@tv-basicstudies', label: 'BB' },
            ] as const
          ).map((study) => {
            const active = activeStudies.includes(study.id);
            return (
              <button
                key={study.id}
                type="button"
                onClick={() => toggleStudy(study.id)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                    : 'border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]'
                }`}
              >
                {study.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setRenderFallback((prev) => !prev)}
            className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]"
          >
            {renderFallback ? 'TradingView Live' : 'Local Candles'}
          </button>

          <a
            href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSymbol)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-mono font-medium text-sky-600 dark:text-[#38BDF8] hover:underline whitespace-nowrap"
          >
            <span>{tvSymbol}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {!renderFallback ? (
        <div className="w-full h-[520px] rounded-xl overflow-hidden border border-slate-200 dark:border-[#222222] bg-[#000000]">
          <div
            ref={widgetContainerRef}
            className="tradingview-widget-container w-full h-full"
          />
        </div>
      ) : (
        <div className="w-full h-[520px] rounded-xl border border-slate-200 dark:border-[#222222] bg-[#000000] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-[#94A3B8]">
            <span>{tvSymbol} · Local OHLC Candlestick Fallback (65 Sessions)</span>
            <span>
              Range {ohlcBounds.min.toFixed(4)} – {ohlcBounds.max.toFixed(4)}
            </span>
          </div>
          <svg viewBox="0 0 900 420" className="w-full h-full">
            {[84, 168, 252, 336].map((y) => (
              <line key={y} x1="0" y1={y} x2="900" y2={y} stroke="#222222" strokeWidth="1" />
            ))}
            {candles.map((c, idx) => {
              const step = 880 / Math.max(1, candles.length);
              const x = 10 + idx * step + step / 2;
              const scaleY = (v: number) =>
                400 - ((v - ohlcBounds.min) / (ohlcBounds.max - ohlcBounds.min)) * 380;
              const yHigh = scaleY(c.high);
              const yLow = scaleY(c.low);
              const yOpen = scaleY(c.open);
              const yClose = scaleY(c.close);
              const isUp = c.close >= c.open;
              const color = isUp ? '#10B981' : '#F43F5E';
              const bodyTop = Math.min(yOpen, yClose);
              const bodyH = Math.max(2, Math.abs(yClose - yOpen));
              return (
                <g key={c.date}>
                  <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="1.2" />
                  <rect
                    x={x - Math.max(2, step * 0.32)}
                    y={bodyTop}
                    width={Math.max(4, step * 0.64)}
                    height={bodyH}
                    fill={color}
                    rx="1"
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
