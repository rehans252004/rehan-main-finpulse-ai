import { useEffect, useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type {
  GeneratedReport,
  MarketOverviewPayload,
  PortfolioPosition,
} from '../types/finance';
import { safeFetchJson } from '../utils/safeFetch';

interface ResearchReportsViewProps {
  overview: MarketOverviewPayload;
  defaultTicker: string;
  autoTriggerSignal?: number;
  jarvisQueryTrace?: string[];
  positions?: PortfolioPosition[];
}

export function ResearchReportsView({
  overview,
  defaultTicker,
  autoTriggerSignal = 0,
  jarvisQueryTrace = [],
  positions = [],
}: ResearchReportsViewProps) {
  const [ticker, setTicker] = useState(defaultTicker || 'NVDA');
  const [compareTicker, setCompareTicker] = useState<string>('');
  const [focus, setFocus] = useState<'equity_brief' | 'risk_memo' | 'sector_note'>(
    'equity_brief'
  );
  const [loading, setLoading] = useState(false);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<GeneratedReport[]>([]);
  const [activeReport, setActiveReport] = useState<GeneratedReport | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    if (defaultTicker) {
      setTicker(defaultTicker);
    }
  }, [defaultTicker]);

  const generateAuditSnapshot = async (
    targetTicker = ticker,
    targetPeer = compareTicker,
    targetFocus = focus
  ) => {
    setSnapshotLoading(true);
    setError(null);
    try {
      const res = await safeFetchJson<GeneratedReport>('/api/reports/audit-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: targetTicker,
          compareTicker: targetPeer || undefined,
          focus: targetFocus,
          jarvisQueryTrace,
          positions,
        }),
      });
      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Failed to build audit snapshot');
      }
      const data = res.data;
      setReports((prev) => [data, ...prev]);
      setActiveReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate snapshot');
    } finally {
      setSnapshotLoading(false);
    }
  };

  const generateReport = async (
    targetTicker = ticker,
    targetPeer = compareTicker,
    targetFocus = focus
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await safeFetchJson<GeneratedReport>('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: targetTicker,
          compareTicker: targetPeer || undefined,
          focus: targetFocus,
          jarvisQueryTrace,
        }),
      });
      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Failed to generate financial report');
      }
      const data = res.data;
      setReports((prev) => [data, ...prev]);
      setActiveReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoTriggerSignal > 0 && defaultTicker) {
      generateAuditSnapshot(defaultTicker, '', focus);
    }
  }, [autoTriggerSignal]);

  const selectedEquity =
    overview.equities.find((e) => e.ticker === ticker) ?? overview.equities[0];

  const downloadCsv = () => {
    const header = [
      'Date',
      'Ticker',
      'Open',
      'High',
      'Low',
      'Close',
      'Volume_M',
      'SMA20',
      'SMA50',
      'RollingVol20_Pct',
      'DailyReturn_Pct',
    ].join(',');
    const dec = selectedEquity.priceDecimals ?? 2;
    const rows = selectedEquity.history.map((pt) =>
      [
        pt.date,
        selectedEquity.ticker,
        pt.open.toFixed(dec),
        pt.high.toFixed(dec),
        pt.low.toFixed(dec),
        pt.close.toFixed(dec),
        pt.volume.toFixed(2),
        pt.sma20 !== null ? pt.sma20.toFixed(dec) : '',
        pt.sma50 !== null ? pt.sma50.toFixed(dec) : '',
        pt.rollingVol20 !== null ? pt.rollingVol20.toFixed(2) : '',
        (pt.dailyReturn * 100).toFixed(4),
      ].join(',')
    );
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FinPulse_${selectedEquity.ticker}_252D_Analytics.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAuditJson = (report: GeneratedReport) => {
    const payload = {
      platform: 'FinPulse AI',
      exportedAt: new Date().toISOString(),
      report: {
        id: report.id,
        ticker: report.ticker,
        companyName: report.companyName,
        compareTicker: report.compareTicker ?? null,
        focus: report.focus,
        headline: report.headline,
        executiveSummary: report.executiveSummary,
        valuationAnalysis: report.valuationAnalysis,
        riskAndVolatilityAssessment: report.riskAndVolatilityAssessment,
        catalystsAndOutlook: report.catalystsAndOutlook,
        keyTakeaways: report.keyTakeaways,
      },
      auditTrail: report.auditTrail ?? null,
      groundedSnapshot: report.groundedSnapshot ?? null,
      portfolioPositions: positions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FinPulse_${report.ticker}_Audit_Snapshot.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadMarkdown = (report: GeneratedReport) => {
    const auditBlock = report.auditTrail
      ? `\n## Cryptographic Audit Trail & Data Provenance
- **Verification Mode:** ${report.auditTrail.verificationMode}
- **${report.auditTrail.hashAlgorithm} Data-Integrity Hash:** \`${report.auditTrail.integrityHash}\`
- **Snapshot Timestamp:** ${report.auditTrail.snapshotTimestamp}
- **Data Providers:** ${report.auditTrail.dataProviders
          .map((p) => `${p.ticker} (${p.source} @ ${p.timestamp})`)
          .join(' | ')}
- **Deterministic Query Trace:**
${report.auditTrail.jarvisQueryTrace.map((q) => `  - \`${q}\``).join('\n')}
`
      : '';

    const md = `# ${report.headline}

- **Ticker:** ${report.ticker} (${report.companyName})
- **Report Type:** ${report.focus.replace('_', ' ')}
${report.compareTicker ? `- **Peer Benchmark:** ${report.compareTicker}\n` : ''}- **Generated:** ${new Date(report.generatedAt).toLocaleString()}

## Executive Summary
${report.executiveSummary}

## Valuation & Fundamental Analysis
${report.valuationAnalysis}

## Risk & Volatility Assessment
${report.riskAndVolatilityAssessment}

## Key Catalysts & Outlook
${report.catalystsAndOutlook.map((c) => `- ${c}`).join('\n')}

## Key Takeaways
${report.keyTakeaways.map((k) => `- ${k}`).join('\n')}
${auditBlock}
---
*${report.methodologyNote}*
`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FinPulse_${report.ticker}_${report.focus}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Banner + Generator Controls */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[200px] bg-[#000000]">
          {!coverFailed ? (
            <img
              src="/src/assets/images/finpulse_research_cover_1795965107076.jpg"
              alt="Modern glass financial research center atrium"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0A0A0A] to-[#000000] flex items-center justify-center p-6">
              <FileText className="w-10 h-10 text-[#38BDF8]" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#000000]/90 via-[#000000]/40 to-transparent flex flex-col justify-end p-6">
            <div className="text-xs font-mono font-medium text-[#38BDF8]">
              Audit-Verified Research Reports
            </div>
            <h2 className="font-display mt-1 text-xl font-bold text-[#F8FAFC] text-balance">
              SHA-256 Equity &amp; Provenance Briefs
            </h2>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="report-ticker"
                className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5"
              >
                Primary Equity
              </label>
              <select
                id="report-ticker"
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                {overview.equities.map((eq) => (
                  <option key={eq.ticker} value={eq.ticker}>
                    {eq.ticker} — {eq.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-peer"
                className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5"
              >
                Comparison Peer (Optional)
              </label>
              <select
                id="report-peer"
                value={compareTicker}
                onChange={(e) => setCompareTicker(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                <option value="">None</option>
                {overview.equities
                  .filter((e) => e.ticker !== ticker)
                  .map((eq) => (
                    <option key={eq.ticker} value={eq.ticker}>
                      {eq.ticker} — {eq.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-focus"
                className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5"
              >
                Analytical Focus
              </label>
              <select
                id="report-focus"
                value={focus}
                onChange={(e) =>
                  setFocus(e.target.value as 'equity_brief' | 'risk_memo' | 'sector_note')
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                <option value="equity_brief">Equity Research Brief</option>
                <option value="risk_memo">Risk &amp; Volatility Memo</option>
                <option value="sector_note">Sector Positioning Note</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
              {selectedEquity.ticker}: {selectedEquity.currencySymbol ?? '$'}
              {selectedEquity.currentPrice.toFixed(selectedEquity.priceDecimals ?? 2)} ·{' '}
              {selectedEquity.fundamentals.peRatio > 0
                ? `P/E ${selectedEquity.fundamentals.peRatio.toFixed(1)}x`
                : selectedEquity.assetClass}{' '}
              · Vol {selectedEquity.risk.annualizedVolPct.toFixed(1)}%
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Download CSV
              </button>

              <button
                type="button"
                disabled={snapshotLoading || loading}
                onClick={() => generateAuditSnapshot()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/12 text-sky-700 dark:text-[#38BDF8] hover:bg-[#38BDF8]/20 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {snapshotLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Hashing...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Audit Snapshot (SHA-256)
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={loading || snapshotLoading}
                onClick={() => generateReport()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs rounded-lg ai-cta disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Synthesizing...
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    AI Research Brief
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-[#F43F5E]/40 bg-rose-50 dark:bg-[#F43F5E]/10 text-sm text-rose-800 dark:text-[#F43F5E]">
          {error}
        </div>
      )}

      {/* Active Report + Session Archive */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-6 sm:p-8">
          {loading || snapshotLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-6 bg-slate-200 dark:bg-[#171717] rounded w-3/4" />
              <div className="h-4 bg-slate-200 dark:bg-[#171717] rounded w-1/3" />
              <div className="h-24 bg-slate-100 dark:bg-[#000000] rounded w-full mt-6" />
              <div className="h-24 bg-slate-100 dark:bg-[#000000] rounded w-full" />
            </div>
          ) : !activeReport ? (
            <div className="py-12 text-center max-w-md mx-auto">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                No Report Generated Yet
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-[#94A3B8]">
                Generate an instant SHA-256 Audit Snapshot (no API key needed) or synthesize an AI brief, then export verified JSON, Markdown, or PDF.
              </p>
              <button
                type="button"
                onClick={() => generateAuditSnapshot()}
                className="mt-5 px-4 py-2 text-xs font-semibold rounded-lg ai-cta"
              >
                Generate {ticker} Audit Snapshot
              </button>
            </div>
          ) : (
            <article className="space-y-6">
              <header className="pb-5 border-b border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#38BDF8]">
                    FinPulse AI Research Brief · {activeReport.ticker}
                    {activeReport.compareTicker ? ` vs ${activeReport.compareTicker}` : ''}
                  </div>
                  <h3 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] text-balance">
                    {activeReport.headline}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadAuditJson(activeReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    JSON Audit
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdown(activeReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Markdown
                  </button>
                </div>
              </header>

              <section>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Executive Summary
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-[#94A3B8]">
                  {activeReport.executiveSummary}
                </p>
              </section>

              <section className="pt-4 border-t border-slate-200 dark:border-[#222222]">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Valuation &amp; Fundamental Performance
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-[#94A3B8]">
                  {activeReport.valuationAnalysis}
                </p>
              </section>

              <section className="pt-4 border-t border-slate-200 dark:border-[#222222]">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Risk &amp; Volatility Profile
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-[#94A3B8]">
                  {activeReport.riskAndVolatilityAssessment}
                </p>
              </section>

              <div className="pt-4 border-t border-slate-200 dark:border-[#222222] grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Key Catalysts &amp; Drivers
                  </h4>
                  <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-[#94A3B8] list-disc pl-5">
                    {activeReport.catalystsAndOutlook.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Research Takeaways
                  </h4>
                  <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-[#94A3B8] list-disc pl-5">
                    {activeReport.keyTakeaways.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* SHA-256 Data Provenance & Audit Trail */}
              {activeReport.auditTrail && (
                <section className="p-4 rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                      <span>Data Provenance &amp; Cryptographic Audit Trail</span>
                    </div>
                    <span className="font-mono text-[#10B981]">
                      {activeReport.auditTrail.verificationMode}
                    </span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px]">
                    <div className="break-all text-slate-700 dark:text-[#94A3B8]">
                      <span className="text-slate-500 dark:text-[#8E8E93]">
                        {activeReport.auditTrail.hashAlgorithm} Digest:{' '}
                      </span>
                      <span className="text-[#38BDF8]">
                        {activeReport.auditTrail.integrityHash}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-[#94A3B8]">
                      <span className="text-slate-500 dark:text-[#8E8E93]">Snapshot UTC: </span>
                      {activeReport.auditTrail.snapshotTimestamp}
                    </div>
                    <div className="text-slate-600 dark:text-[#94A3B8]">
                      <span className="text-slate-500 dark:text-[#8E8E93]">Providers: </span>
                      {activeReport.auditTrail.dataProviders
                        .map((p) => `${p.ticker} (${p.source} @ ${p.timestamp})`)
                        .join(' · ')}
                    </div>
                    <div className="text-slate-600 dark:text-[#94A3B8]">
                      <span className="text-slate-500 dark:text-[#8E8E93]">Query Trace: </span>
                      {activeReport.auditTrail.jarvisQueryTrace.join(' -> ')}
                    </div>
                  </div>
                </section>
              )}

              <footer className="pt-4 border-t border-slate-200 dark:border-[#222222] text-xs text-slate-500 dark:text-[#8E8E93]">
                {activeReport.methodologyNote}
              </footer>
            </article>
          )}
        </div>

        {/* Right 4 cols: Session Report Archive */}
        <aside className="xl:col-span-4 space-y-6">
          <div className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Generated Archive
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-[#8E8E93] tabular-nums">
                {reports.length} briefs
              </span>
            </div>
            {reports.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 dark:text-[#94A3B8]">
                Reports and SHA-256 Audit Snapshots generated during this session will appear here for quick switching and export.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-[#222222]">
                {reports.map((rpt) => (
                  <button
                    key={rpt.id}
                    type="button"
                    onClick={() => setActiveReport(rpt)}
                    className={`w-full px-5 py-3.5 text-left transition-colors ${
                      activeReport?.id === rpt.id
                        ? 'bg-sky-500/10 dark:bg-[#171717]'
                        : 'hover:bg-slate-50 dark:hover:bg-[#171717]/60'
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold text-[#38BDF8]">
                      {rpt.ticker}
                      {rpt.compareTicker ? ` / ${rpt.compareTicker}` : ''} ·{' '}
                      {rpt.focus.replace('_', ' ')}
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] line-clamp-2">
                      {rpt.headline}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
