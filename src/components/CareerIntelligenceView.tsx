import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  Globe2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  CareerFeedStats,
  CareerOpportunity,
  CareerPortal,
  CareerPrepBrief,
  CareerRegion,
} from '../types/finance';
import { safeFetchJson } from '../utils/safeFetch';

interface CareerIntelligenceViewProps {
  initialRoleType?: 'All' | 'Internship' | 'Analyst' | 'Associate';
  initialQuery?: string;
}

const REGION_OPTIONS: ('All' | CareerRegion)[] = [
  'All',
  'North America',
  'India',
  'Europe & UK',
  'APAC',
  'Global / Remote',
];

const SAVED_CAREERS_KEY = 'finpulse_saved_careers';

export function CareerIntelligenceView({
  initialRoleType = 'All',
  initialQuery = '',
}: CareerIntelligenceViewProps) {
  const [careers, setCareers] = useState<CareerOpportunity[]>([]);
  const [portals, setPortals] = useState<CareerPortal[]>([]);
  const [stats, setStats] = useState<CareerFeedStats | null>(null);
  const [liveCount, setLiveCount] = useState(0);
  const [syncedAt, setSyncedAt] = useState<string>('');
  const [loadingList, setLoadingList] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [roleType, setRoleType] = useState<'All' | 'Internship' | 'Analyst' | 'Associate'>(
    initialRoleType
  );
  const [domain, setDomain] = useState<string>('All');
  const [region, setRegion] = useState<'All' | CareerRegion>('All');
  const [workMode, setWorkMode] = useState<'All' | 'On-site' | 'Hybrid' | 'Remote'>('All');
  const [firmFilter, setFirmFilter] = useState<string>('All');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [selectedId, setSelectedId] = useState<string>('');

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_CAREERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [prepBrief, setPrepBrief] = useState<CareerPrepBrief | null>(null);
  const [prepLoading, setPrepLoading] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [copiedRoleId, setCopiedRoleId] = useState<string | null>(null);
  const [copiedPrep, setCopiedPrep] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setRoleType(initialRoleType);
  }, [initialRoleType]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const toggleSaveRole = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(SAVED_CAREERS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const fetchCareers = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoadingList(true);
      }
      try {
        const params = new URLSearchParams({
          roleType,
          domain,
          region,
          workMode,
          firm: firmFilter,
          q: query,
          ...(forceRefresh ? { refresh: '1' } : {}),
        });
        const res = await safeFetchJson<{
          careers?: CareerOpportunity[];
          portals?: CareerPortal[];
          liveCount?: number;
          syncedAt?: string;
          stats?: CareerFeedStats;
        }>(`/api/careers?${params.toString()}`);
        const data = res.data;
        if (res.ok && data && Array.isArray(data.careers)) {
          setCareers(data.careers);
          if (data.careers.length > 0) {
            setSelectedId((prev) =>
              data.careers!.some((c: CareerOpportunity) => c.id === prev)
                ? prev
                : data.careers![0].id
            );
          } else {
            setSelectedId('');
          }
        }
        if (res.ok && data && Array.isArray(data.portals)) {
          setPortals(data.portals);
        }
        if (res.ok && data && typeof data.liveCount === 'number') {
          setLiveCount(data.liveCount);
        }
        if (res.ok && data && typeof data.syncedAt === 'string') {
          setSyncedAt(data.syncedAt);
        }
        if (res.ok && data && data.stats) {
          setStats(data.stats);
        }
      } finally {
        setLoadingList(false);
        setRefreshing(false);
      }
    },
    [roleType, domain, region, workMode, firmFilter, query]
  );

  useEffect(() => {
    fetchCareers(false);
  }, [fetchCareers]);

  const displayedCareers = useMemo(() => {
    if (!showSavedOnly) return careers;
    const savedSet = new Set(savedIds);
    return careers.filter((c) => savedSet.has(c.id));
  }, [careers, showSavedOnly, savedIds]);

  const activeRole = useMemo(
    () => displayedCareers.find((c) => c.id === selectedId) ?? displayedCareers[0] ?? null,
    [displayedCareers, selectedId]
  );

  const visiblePortals = useMemo(() => {
    if (region === 'All') return portals;
    return portals.filter((p) => p.region === region || p.region === 'Global');
  }, [portals, region]);

  useEffect(() => {
    setPrepBrief(null);
    setPrepError(null);
    setCopiedPrep(false);
  }, [activeRole?.id]);

  const generatePrepBrief = async () => {
    if (!activeRole) return;
    setPrepLoading(true);
    setPrepError(null);
    try {
      const res = await safeFetchJson<CareerPrepBrief>('/api/careers/prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: activeRole.id, role: activeRole }),
      });
      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Failed to generate preparation brief');
      }
      setPrepBrief(res.data);
    } catch (err) {
      setPrepError(err instanceof Error ? err.message : 'Unable to generate study brief');
    } finally {
      setPrepLoading(false);
    }
  };

  const handleCopyPortalLink = async (role: CareerOpportunity) => {
    try {
      await navigator.clipboard.writeText(role.applyUrl);
      setCopiedRoleId(role.id);
      setTimeout(() => setCopiedRoleId(null), 1800);
    } catch {}
  };

  const handleCopyPrepPlan = async () => {
    if (!prepBrief || !activeRole) return;
    const text = [
      `${activeRole.title} — ${activeRole.firm} (${activeRole.location})`,
      `Apply: ${activeRole.applyUrl}`,
      '',
      `Overview: ${prepBrief.readinessOverview}`,
      '',
      'Core Technical Topics:',
      ...prepBrief.technicalTopics.map((t) => `- ${t}`),
      '',
      'Sample Interview Questions:',
      ...prepBrief.sampleInterviewQuestions.map((q) => `- ${q}`),
      '',
      '4-Step Study Roadmap:',
      ...prepBrief.studyPlanSteps.map((s, idx) => `${idx + 1}. ${s}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrep(true);
      setTimeout(() => setCopiedPrep(false), 1800);
    } catch {}
  };

  const resetAllFilters = () => {
    setRoleType('All');
    setDomain('All');
    setRegion('All');
    setWorkMode('All');
    setFirmFilter('All');
    setShowSavedOnly(false);
    setQuery('');
  };

  const syncedTimeLabel = syncedAt
    ? new Date(syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className="space-y-6">
      {/* Career Intelligence Header & Filter Bar */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#10B981] mb-1.5 tabular-nums">
                <span>Live ATS Feed</span>
                <span aria-hidden="true">·</span>
                <span>{liveCount} open roles synced</span>
                {stats && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{stats.firmsCount} verified employers</span>
                  </>
                )}
                {syncedTimeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-[#8E8E93]">Updated {syncedTimeLabel}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] text-balance">
                Global Finance &amp; Quantitative Career Intelligence
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8] max-w-2xl">
                Real-time internships, analyst, and quantitative openings pulled directly from Greenhouse, Ashby, Jobicy, and Remotive employer boards across North America, India, Europe &amp; UK, APAC, and Remote.
              </p>
            </div>

            <button
              type="button"
              onClick={() => fetchCareers(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#38BDF8] ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing ATS...' : 'Refresh Live Jobs'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {/* Location / Region Tabs with live regional counts */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-[#8E8E93] mr-1">
                <Globe2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                Region:
              </span>
              {REGION_OPTIONS.map((reg) => {
                const count =
                  reg === 'All'
                    ? stats?.totalRoles
                    : stats?.regionBreakdown?.[reg];
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegion(reg)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      region === reg
                        ? 'border-transparent ai-cta'
                        : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                    }`}
                  >
                    {reg === 'All' ? 'All Regions' : reg}
                    {typeof count === 'number' ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>

            {/* Search, Role Type & Saved Toggle */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search firm, city (Mumbai, London, NY, Singapore), Python, Quant..."
                  aria-label="Search finance careers"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-lg border border-transparent dark:border-[#222222]">
                {(['All', 'Internship', 'Analyst', 'Associate'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setRoleType(type)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      roleType === type
                        ? 'ai-cta'
                        : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowSavedOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  showSavedOnly
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                    : 'border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#171717]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Saved ({savedIds.length})</span>
              </button>
            </div>

            {/* Domain, Firm & Work Mode Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                aria-label="Filter by finance domain"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#000000] text-slate-800 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              >
                <option value="All">All Domains</option>
                <option value="Quantitative Research">Quantitative Research</option>
                <option value="Trading & Markets">Trading &amp; Markets</option>
                <option value="FinTech Analytics">FinTech Analytics</option>
                <option value="Corporate Finance">Corporate Finance</option>
                <option value="Investment Banking">Investment Banking</option>
                <option value="Equity Research">Equity Research</option>
                <option value="Asset Management">Asset Management</option>
              </select>

              <select
                value={firmFilter}
                onChange={(e) => setFirmFilter(e.target.value)}
                aria-label="Filter by employer firm"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#000000] text-slate-800 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8] max-w-[230px]"
              >
                <option value="All">
                  All Employers ({stats?.availableFirms.length ?? 0})
                </option>
                {(stats?.availableFirms ?? []).map((item) => (
                  <option key={item.firm} value={item.firm}>
                    {item.firm} ({item.count})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#000000] rounded-lg border border-transparent dark:border-[#222222]">
                {(['All', 'On-site', 'Hybrid', 'Remote'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setWorkMode(mode)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      workMode === mode
                        ? 'bg-white dark:bg-[#171717] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#333333]'
                        : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    {mode === 'All' ? 'All Modes' : mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 relative min-h-[200px] bg-[#000000]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/career_finance_hub_1795965108232.jpg"
              alt="Finance students collaborating at quantitative research monitors"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0A0A0A] to-[#000000] flex items-center justify-center">
              <Briefcase className="w-10 h-10 text-[#38BDF8]" />
            </div>
          )}
        </div>
      </section>

      {/* Live ATS Coverage Strip (4 columns, tabular numerals) */}
      {stats && (
        <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#222222]">
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Live ATS Roles</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {stats.liveRoles.toLocaleString()}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8] truncate">
              {stats.sourcesActive.join(' · ')}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Active Hiring Firms</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#38BDF8] tabular-nums">
              {stats.firmsCount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8] truncate">
              Quant funds, market makers &amp; FinTechs
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Internships &amp; Campus</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#10B981] tabular-nums">
              {stats.internshipCount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
              Summer, co-op &amp; graduate tracks
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-[#8E8E93]">Remote Finance Roles</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {stats.remoteCount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {displayedCareers.length} shown in current view
            </div>
          </div>
        </section>
      )}

      {/* Split Role Directory & Role Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {showSavedOnly ? 'Saved Opportunities' : 'Live Open Opportunities'}
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-[#8E8E93] tabular-nums">
              {displayedCareers.length} roles
            </span>
          </div>

          {loadingList ? (
            <div className="p-5 space-y-3 animate-pulse">
              <div className="h-16 bg-slate-100 dark:bg-[#171717] rounded-lg" />
              <div className="h-16 bg-slate-100 dark:bg-[#171717] rounded-lg" />
              <div className="h-16 bg-slate-100 dark:bg-[#171717] rounded-lg" />
              <div className="h-16 bg-slate-100 dark:bg-[#171717] rounded-lg" />
            </div>
          ) : displayedCareers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
              {showSavedOnly
                ? 'You have not bookmarked any roles matching the current filters yet.'
                : 'No open roles match your current region, employer, or keyword filters.'}
              <div className="mt-3">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717]"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#222222] max-h-[650px] overflow-y-auto">
              {displayedCareers.map((item) => {
                const isSelected = activeRole?.id === item.id;
                const isSaved = savedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`relative transition-colors ${
                      isSelected
                        ? 'bg-sky-500/10 dark:bg-[#171717]'
                        : 'hover:bg-slate-50 dark:hover:bg-[#171717]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="w-full p-4 pr-11 text-left"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500 dark:text-[#8E8E93] truncate">
                          {item.domain} · {item.roleType} · {item.workMode}
                        </span>
                        <span className="font-mono text-[11px] text-[#10B981] shrink-0">
                          {item.isLive ? item.sourceBoard : 'Verified Portal'}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] text-left">
                        {item.title}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#94A3B8]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-[#38BDF8] shrink-0" />
                          <span className="truncate">
                            {item.firm} · {item.location}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E8E93] tabular-nums shrink-0">
                          {item.postedAgo}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaveRole(item.id)}
                      aria-label={isSaved ? 'Remove bookmark' : 'Bookmark role'}
                      title={isSaved ? 'Saved role' : 'Save role'}
                      className={`absolute right-3 top-4 p-1.5 rounded-md transition-colors ${
                        isSaved
                          ? 'text-[#38BDF8]'
                          : 'text-slate-400 dark:text-[#71717a] hover:text-[#38BDF8]'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-7 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 sm:p-6">
          {!activeRole ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
              Select a role on the left to inspect requirements, apply directly, or generate an interview study plan.
            </div>
          ) : (
            <div className="space-y-6">
              <header className="pb-5 border-b border-slate-200 dark:border-[#222222] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#38BDF8]">
                      <span>{activeRole.domain}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeRole.roleType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeRole.region}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#10B981]">{activeRole.sourceBoard}</span>
                    </div>
                    <h3 className="font-display mt-1.5 text-xl font-bold text-slate-900 dark:text-[#F8FAFC] text-balance">
                      {activeRole.title}
                    </h3>
                    <div className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
                      {activeRole.firm} · {activeRole.location} ({activeRole.workMode})
                    </div>
                  </div>
                </div>

                {/* Direct Official Application Links + Bookmark + AI Study Prep */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={activeRole.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-lg ai-cta whitespace-nowrap shrink-0"
                  >
                    <span>Apply on Official Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <a
                    href={activeRole.companyWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{activeRole.firm} Careers</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8]" />
                  </a>

                  <button
                    type="button"
                    disabled={prepLoading}
                    onClick={generatePrepBrief}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#38BDF8]/40 bg-sky-500/10 text-sky-700 dark:text-[#38BDF8] hover:bg-sky-500/20 disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {prepLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Building Study Plan...</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Interview &amp; Study Prep</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleSaveRole(activeRole.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${savedIds.includes(activeRole.id) ? 'text-[#38BDF8] fill-current' : ''}`}
                    />
                    <span>{savedIds.includes(activeRole.id) ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyPortalLink(activeRole)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedRoleId === activeRole.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </header>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-200 dark:border-[#222222] text-xs">
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Compensation</div>
                  <div className="mt-1 font-mono font-medium text-[#10B981] tabular-nums">
                    {activeRole.compensation}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Posting Status</div>
                  <div className="mt-1 font-mono font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    {activeRole.postedAgo} · {activeRole.deadline}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8E8E93]">Key FinPulse Indicators</div>
                  <div className="mt-1 font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {activeRole.recommendedMetrics.join(' · ')}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Role Overview
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-[#94A3B8]">
                  {activeRole.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Core Responsibilities
                  </h4>
                  <ul className="mt-2 space-y-2 text-sm text-slate-700 dark:text-[#94A3B8] list-disc pl-5">
                    {activeRole.responsibilities.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Technical Stack &amp; Track
                  </h4>
                  <p className="mt-2 text-sm text-slate-700 dark:text-[#94A3B8] leading-relaxed">
                    {activeRole.technicalSkills.join(' · ')}
                  </p>
                  <p className="mt-2 text-xs font-mono text-slate-500 dark:text-[#8E8E93]">
                    Level: {activeRole.experienceLevel}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-[#8E8E93]">
                    Practice analyzing {activeRole.recommendedMetrics.join(', ')} inside FinPulse Market &amp; Risk Lab before technical interviews.
                  </p>
                </div>
              </div>

              {prepError && (
                <div className="p-4 rounded-lg border border-rose-200 dark:border-[#F43F5E]/40 bg-rose-50 dark:bg-[#F43F5E]/10 text-xs text-rose-700 dark:text-[#F43F5E]">
                  {prepError}
                </div>
              )}

              {prepBrief && (
                <div className="pt-5 border-t border-slate-200 dark:border-[#222222] space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                      Tailored Interview &amp; Technical Preparation Brief
                    </h4>
                    <button
                      type="button"
                      onClick={handleCopyPrepPlan}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717] whitespace-nowrap shrink-0"
                    >
                      {copiedPrep ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          <span>Copied Brief</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Brief</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-[#94A3B8]">
                    {prepBrief.readinessOverview}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <h5 className="text-xs font-semibold text-[#38BDF8]">
                        Core Technical Topics
                      </h5>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-[#94A3B8] list-disc pl-4">
                        {prepBrief.technicalTopics.map((t, idx) => (
                          <li key={idx}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h5 className="text-xs font-semibold text-[#38BDF8]">
                        Sample Interview Questions
                      </h5>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-[#94A3B8] list-disc pl-4">
                        {prepBrief.sampleInterviewQuestions.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h5 className="text-xs font-semibold text-[#38BDF8]">
                      4-Step Study Roadmap
                    </h5>
                    <ol className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-[#94A3B8] list-decimal pl-4">
                      {prepBrief.studyPlanSteps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Verified Global Career Portals Directory */}
      {visiblePortals.length > 0 && (
        <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Official Finance, Investment Banking, Quant &amp; FinTech Career Websites
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
                Direct links to verified employer career portals and global finance job boards across North America, India, Europe &amp; UK, APAC, and Remote.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-[#8E8E93] tabular-nums shrink-0">
              {visiblePortals.length} portals
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visiblePortals.map((portal) => (
              <a
                key={portal.name}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] hover:border-[#38BDF8]/60 hover:bg-slate-100 dark:hover:bg-[#171717] p-3.5 transition-colors flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-[#38BDF8] transition-colors">
                      {portal.name}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-[#10B981]">
                    {portal.category} · {portal.region}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-[#94A3B8] line-clamp-2">
                    {portal.description}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
