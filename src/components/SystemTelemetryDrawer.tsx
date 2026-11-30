import { Activity, Database, RefreshCw, ShieldCheck, X, Zap } from 'lucide-react';
import type { SystemMetrics } from '../types/finance';

interface SystemTelemetryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: SystemMetrics | null;
  onRefresh: () => void;
  refreshing?: boolean;
}

export function SystemTelemetryDrawer({
  isOpen,
  onClose,
  metrics,
  onRefresh,
  refreshing = false,
}: SystemTelemetryDrawerProps) {
  if (!isOpen) return null;

  const cacheHitRate = metrics?.cache_hit_rate ?? 0;
  const duplicatePct = metrics?.duplicate_news_filtered_pct ?? 0;
  const apiSaved = metrics?.api_calls_saved ?? 0;
  const avgLatency = metrics?.avg_latency_ms ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#000000]/65 backdrop-blur-xs print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="System Telemetry and Rate-Limit Resilience Monitor"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#0A0A0A] border-l border-slate-200 dark:border-[#222222] h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#38BDF8]" />
              <span>System Telemetry &amp; Resilience Monitor</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Live benchmarks from <span className="font-mono">/api/system/metrics</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close telemetry monitor"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Primary 4 Patent Proof KPIs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
              <div className="text-xs text-slate-500 dark:text-[#94A3B8]">Cache Hit Rate</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#10B981] tabular-nums">
                {cacheHitRate.toFixed(1)}%
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] tabular-nums">
                {metrics?.cache_entries ?? 0} TTL keys active
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
              <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Duplicate News Filtered
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#38BDF8] tabular-nums">
                {duplicatePct.toFixed(1)}%
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] tabular-nums">
                {metrics?.deduplicated_articles ?? 0} of {metrics?.news_raw_count ?? 0} raw removed
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
              <div className="text-xs text-slate-500 dark:text-[#94A3B8]">API Calls Saved</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {apiSaved.toLocaleString()}
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] tabular-nums">
                {metrics?.rate_limit_429_avoided ?? 0} burst hits absorbed
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
              <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Avg Query Latency
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {avgLatency.toFixed(1)} ms
              </div>
              <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] tabular-nums">
                {metrics?.live_symbols_count ?? 0} live instruments
              </div>
            </div>
          </div>

          {/* Rate-Limit Resilience Architecture Breakdown */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              <span>HTTP 429 Rate-Limit Resilience Policy</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">
              Quotes are cached using volatility-weighted TTL windows so high-beta assets stay fresh while stable blue-chip feeds avoid redundant upstream polling:
            </p>
            <div className="space-y-2 text-xs font-mono tabular-nums">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-[#222222]">
                <span className="text-slate-600 dark:text-[#94A3B8]">High Vol (&ge;38% ann.)</span>
                <span className="text-[#F59E0B] font-semibold">22s TTL</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-[#222222]">
                <span className="text-slate-600 dark:text-[#94A3B8]">Mid Vol (24%–37% ann.)</span>
                <span className="text-[#38BDF8] font-semibold">38s TTL</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-600 dark:text-[#94A3B8]">Low Vol (&lt;24% ann.)</span>
                <span className="text-[#10B981] font-semibold">55s TTL</span>
              </div>
            </div>
          </div>

          {/* Deduplication & Bandwidth Proof */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
              <Database className="w-4 h-4 text-[#38BDF8]" />
              <span>Multi-Source News Deduplication</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div>
                <span className="text-slate-500 dark:text-[#8E8E93]">Raw Wire Articles:</span>
                <div className="text-slate-900 dark:text-[#F8FAFC] font-semibold">
                  {metrics?.news_raw_count ?? 0}
                </div>
              </div>
              <div>
                <span className="text-slate-500 dark:text-[#8E8E93]">Unique Feed Served:</span>
                <div className="text-[#10B981] font-semibold">
                  {metrics?.news_unique_count ?? 0}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] pt-2 border-t border-slate-200 dark:border-[#222222] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />
              Server Uptime: {metrics?.uptime_sec ?? 0}s
            </span>
            <span>
              {metrics?.last_updated_iso
                ? metrics.last_updated_iso.slice(11, 19) + ' UTC'
                : 'Synced'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
