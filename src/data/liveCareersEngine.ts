import type { CareerOpportunity, CareerRegion } from '../types/finance';
import { CAREER_OPPORTUNITIES, CAREER_PORTALS } from './careersData.ts';

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
  content?: string;
  departments?: Array<{ name?: string }>;
}

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobType?: string[];
  jobLevel?: string;
  pubDate?: string;
  jobExcerpt?: string;
  annualSalaryMin?: string;
  annualSalaryMax?: string;
  salaryCurrency?: string;
}

interface BoardConfig {
  slug: string;
  firm: string;
  companyWebsite: string;
  defaultDomain: CareerOpportunity['domain'];
  includeContent: boolean;
}

const GREENHOUSE_BOARDS: BoardConfig[] = [
  {
    slug: 'janestreet',
    firm: 'Jane Street',
    companyWebsite: 'https://www.janestreet.com/join-jane-street/',
    defaultDomain: 'Trading & Markets',
    includeContent: true,
  },
  {
    slug: 'towerresearchcapital',
    firm: 'Tower Research Capital',
    companyWebsite: 'https://www.tower-research.com/open-positions',
    defaultDomain: 'Quantitative Research',
    includeContent: true,
  },
  {
    slug: 'imc',
    firm: 'IMC Trading',
    companyWebsite: 'https://www.imc.com/us/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: false,
  },
  {
    slug: 'jumptrading',
    firm: 'Jump Trading',
    companyWebsite: 'https://www.jumptrading.com/careers/',
    defaultDomain: 'Quantitative Research',
    includeContent: false,
  },
  {
    slug: 'akunacapital',
    firm: 'Akuna Capital',
    companyWebsite: 'https://akunacapital.com/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: false,
  },
  {
    slug: 'stripe',
    firm: 'Stripe',
    companyWebsite: 'https://stripe.com/jobs',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'robinhood',
    firm: 'Robinhood',
    companyWebsite: 'https://careers.robinhood.com/',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'coinbase',
    firm: 'Coinbase',
    companyWebsite: 'https://www.coinbase.com/careers',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'wise',
    firm: 'Wise',
    companyWebsite: 'https://wise.jobs/',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
  {
    slug: 'brex',
    firm: 'Brex',
    companyWebsite: 'https://www.brex.com/careers',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
];

let cachedLiveJobs: CareerOpportunity[] = [];
let lastSyncedAt = 0;
const CAREERS_CACHE_TTL_MS = 5 * 60 * 1000;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(html: string): string {
  const decoded = decodeHtmlEntities(html);
  return decoded
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferRegion(locationStr: string): CareerRegion {
  const loc = locationStr.toLowerCase();
  if (
    loc.includes('india') ||
    loc.includes('mumbai') ||
    loc.includes('gurgaon') ||
    loc.includes('gurugram') ||
    loc.includes('bengaluru') ||
    loc.includes('bangalore') ||
    loc.includes('hyderabad') ||
    loc.includes('delhi') ||
    loc.includes('pune')
  ) {
    return 'India';
  }
  if (
    loc.includes('london') ||
    loc.includes('amsterdam') ||
    loc.includes('dublin') ||
    loc.includes('europe') ||
    loc.includes('emea') ||
    loc.includes('uk') ||
    loc.includes('united kingdom') ||
    loc.includes('tallinn') ||
    loc.includes('zurich') ||
    loc.includes('paris') ||
    loc.includes('frankfurt') ||
    loc.includes('berlin') ||
    loc.includes('budapest')
  ) {
    return 'Europe & UK';
  }
  if (
    loc.includes('singapore') ||
    loc.includes('hong kong') ||
    loc.includes('sydney') ||
    loc.includes('tokyo') ||
    loc.includes('shanghai') ||
    loc.includes('seoul') ||
    loc.includes('apac') ||
    loc.includes('australia')
  ) {
    return 'APAC';
  }
  if (
    loc.includes('new york') ||
    loc.includes('chicago') ||
    loc.includes('san francisco') ||
    loc.includes('menlo park') ||
    loc.includes('seattle') ||
    loc.includes('austin') ||
    loc.includes('boston') ||
    loc.includes('toronto') ||
    loc.includes('usa') ||
    loc.includes('united states') ||
    loc.includes('canada') ||
    /\b(ny|il|ca|tx|ma|wa|fl|nj)\b/.test(loc)
  ) {
    return 'North America';
  }
  return 'Global / Remote';
}

function inferWorkMode(locationStr: string): 'On-site' | 'Hybrid' | 'Remote' {
  const loc = locationStr.toLowerCase();
  if (loc.includes('remote') || loc.includes('anywhere') || loc.includes('worldwide')) {
    return 'Remote';
  }
  if (loc.includes('hybrid')) return 'Hybrid';
  return 'On-site';
}

function inferRoleType(title: string): 'Internship' | 'Analyst' | 'Associate' {
  const t = title.toLowerCase();
  if (t.includes('intern') || t.includes('co-op') || t.includes('summer') || t.includes('campus') || t.includes('graduate')) {
    return 'Internship';
  }
  if (t.includes('associate') || t.includes('vp') || t.includes('director') || t.includes('lead') || t.includes('senior') || t.includes('manager')) {
    return 'Associate';
  }
  return 'Analyst';
}

function inferDomain(
  title: string,
  dept: string,
  fallback: CareerOpportunity['domain']
): CareerOpportunity['domain'] {
  const text = `${title} ${dept}`.toLowerCase();
  if (text.includes('quant') || text.includes('alpha') || text.includes('algorithmic')) {
    return 'Quantitative Research';
  }
  if (text.includes('trader') || text.includes('trading') || text.includes('market making') || text.includes('execution')) {
    return 'Trading & Markets';
  }
  if (text.includes('equity research') || text.includes('macro research')) {
    return 'Equity Research';
  }
  if (text.includes('investment banking') || text.includes('m&a') || text.includes('capital markets')) {
    return 'Investment Banking';
  }
  if (text.includes('asset management') || text.includes('portfolio') || text.includes('wealth')) {
    return 'Asset Management';
  }
  if (text.includes('fp&a') || text.includes('treasury') || text.includes('accounting') || text.includes('tax') || text.includes('corporate finance')) {
    return 'Corporate Finance';
  }
  if (text.includes('risk') || text.includes('fintech') || text.includes('payments') || text.includes('crypto') || text.includes('data')) {
    return 'FinTech Analytics';
  }
  return fallback;
}

function isFinanceRelevant(title: string, dept: string, firm: string): boolean {
  const text = `${title} ${dept} ${firm}`.toLowerCase();
  // Dedicated trading/quant firms: nearly all roles are directly finance/quant-tech relevant
  if (
    firm === 'Jane Street' ||
    firm === 'Tower Research Capital' ||
    firm === 'IMC Trading' ||
    firm === 'Jump Trading' ||
    firm === 'Akuna Capital'
  ) {
    return !text.includes('janitor') && !text.includes('chef') && !text.includes('receptionist');
  }
  return /(financ|quant|trad|risk|treasury|fp&a|invest|equity|market|analyst|billing|tax|audit|capital|portfolio|brokerage|crypto|payment|compliance|accounting|credit|underwrit|valuation|pricing|econom)/.test(
    text
  );
}

function formatPostedAgo(isoOrDate?: string): string {
  if (!isoOrDate) return 'Recently posted';
  const ts = Date.parse(isoOrDate);
  if (Number.isNaN(ts)) return 'Recently posted';
  const diffHours = Math.max(1, Math.floor((Date.now() - ts) / (1000 * 60 * 60)));
  if (diffHours < 24) return `${diffHours}h ago`;
  const days = Math.floor(diffHours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function domainMetadata(domain: CareerOpportunity['domain']): {
  skills: string[];
  metrics: string[];
  responsibilities: string[];
} {
  switch (domain) {
    case 'Quantitative Research':
      return {
        skills: ['Python', 'C++ / Rust', 'Probability & Statistics', 'Time-Series Modeling'],
        metrics: ['Sharpe Ratio', 'Rolling Volatility', 'Max Drawdown', 'Factor Beta'],
        responsibilities: [
          'Research quantitative alphas and statistical arbitrage signals on historical market data.',
          'Validate execution assumptions, slippage, and drawdown controls in backtesting.',
          'Partner with trading and core engineering teams on live production strategies.',
        ],
      };
    case 'Trading & Markets':
      return {
        skills: ['Options & Pricing', 'Market Microstructure', 'Python', 'Risk Management'],
        metrics: ['Implied vs Realized Vol', '95% Historical VaR', 'Beta Exposure'],
        responsibilities: [
          'Monitor global market liquidity, spreads, and cross-asset pricing discrepancies.',
          'Evaluate risk sensitivity across equities, ETFs, futures, and FX derivatives.',
          'Refine algorithmic quoting and order routing parameters with research teams.',
        ],
      };
    case 'Corporate Finance':
      return {
        skills: ['Financial Modeling', 'FP&A / Treasury', 'SQL', 'Variance Analysis'],
        metrics: ['ROE', 'Profit Margin', 'Debt-to-Equity', 'Revenue Growth'],
        responsibilities: [
          'Build multi-currency treasury, liquidity forecasting, and capital allocation models.',
          'Support quarterly close, unit economics reporting, and regulatory compliance.',
          'Partner with product and executive leadership on strategic financial planning.',
        ],
      };
    case 'FinTech Analytics':
    default:
      return {
        skills: ['SQL', 'Python / TypeScript', 'Risk Analytics', 'Financial Systems'],
        metrics: ['Sharpe Ratio', '95% Historical VaR', 'Correlation Matrix'],
        responsibilities: [
          'Analyze payment, brokerage, or digital-asset risk telemetry and capital flows.',
          'Build automated financial monitoring models and quantitative dashboards.',
          'Collaborate across engineering, compliance, and risk teams to scale platforms.',
        ],
      };
  }
}

async function fetchGreenhouseBoard(board: BoardConfig): Promise<CareerOpportunity[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs${
      board.includeContent ? '?content=true' : ''
    }`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: GreenhouseJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];

    const filtered = jobs.filter((job) =>
      isFinanceRelevant(job.title, job.departments?.[0]?.name ?? '', board.firm)
    );

    // Pick balanced mix across regions so India/Europe/APAC/US are all well represented
    const byRegion = new Map<CareerRegion, GreenhouseJob[]>();
    for (const job of filtered) {
      const reg = inferRegion(job.location?.name || '');
      const list = byRegion.get(reg) ?? [];
      list.push(job);
      byRegion.set(reg, list);
    }

    const picked: GreenhouseJob[] = [];
    const regionOrder: CareerRegion[] = [
      'India',
      'North America',
      'Europe & UK',
      'APAC',
      'Global / Remote',
    ];
    for (const reg of regionOrder) {
      const regJobs = byRegion.get(reg);
      if (regJobs && regJobs.length > 0) {
        picked.push(...regJobs.slice(0, 3));
      }
    }

    return picked.slice(0, 15).map((job) => {
      const loc = job.location?.name?.trim() || 'Global';
      const dept = job.departments?.[0]?.name ?? '';
      const domain = inferDomain(job.title, dept, board.defaultDomain);
      const meta = domainMetadata(domain);
      const rawText = job.content ? stripHtml(job.content) : '';
      const summary =
        rawText.length > 60
          ? `${rawText.slice(0, 290).trim()}...`
          : `Live open opportunity at ${board.firm} (${loc}) in ${domain}. Click Apply on Official Portal to inspect full qualifications and submit your application directly.`;

      return {
        id: `gh_${board.slug}_${job.id}`,
        title: job.title,
        firm: board.firm,
        domain,
        roleType: inferRoleType(job.title),
        location: loc,
        region: inferRegion(loc),
        workMode: inferWorkMode(loc),
        compensation: 'Posted on Official Firm Portal',
        experienceLevel:
          inferRoleType(job.title) === 'Internship'
            ? 'Student / University Track'
            : inferRoleType(job.title) === 'Associate'
              ? 'Experienced / Senior'
              : 'Analyst / Early-to-Mid Career',
        postedAgo: formatPostedAgo(job.first_published || job.updated_at),
        deadline: 'Open · Rolling Review',
        summary,
        responsibilities: meta.responsibilities,
        technicalSkills: meta.skills,
        recommendedMetrics: meta.metrics,
        applyUrl: job.absolute_url,
        companyWebsite: board.companyWebsite,
        sourceBoard: 'Greenhouse ATS Live',
        isLive: true,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJobicyFinance(): Promise<CareerOpportunity[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch('https://jobicy.com/api/v2/remote-jobs?count=12&industry=finance', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: JobicyJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    return jobs.slice(0, 10).map((job) => {
      const loc = job.jobGeo || 'Anywhere / Remote';
      const domain = inferDomain(job.jobTitle, 'finance', 'Corporate Finance');
      const meta = domainMetadata(domain);
      const comp =
        job.annualSalaryMin && job.annualSalaryMax
          ? `${job.salaryCurrency || 'USD'} ${Number(job.annualSalaryMin).toLocaleString()} – ${Number(
              job.annualSalaryMax
            ).toLocaleString()}`
          : 'Competitive Remote Package';
      return {
        id: `jobicy_${job.id}`,
        title: decodeHtmlEntities(job.jobTitle),
        firm: decodeHtmlEntities(job.companyName),
        domain,
        roleType: inferRoleType(job.jobTitle),
        location: loc,
        region: loc.toLowerCase().includes('india')
          ? 'India'
          : loc.toLowerCase().includes('europe') || loc.toLowerCase().includes('uk')
            ? 'Europe & UK'
            : 'Global / Remote',
        workMode: 'Remote',
        compensation: comp,
        experienceLevel: job.jobLevel || 'Analyst / Professional',
        postedAgo: formatPostedAgo(job.pubDate),
        deadline: 'Open · Remote Hiring',
        summary: job.jobExcerpt
          ? stripHtml(job.jobExcerpt).slice(0, 290)
          : `Live remote finance role at ${job.companyName}.`,
        responsibilities: meta.responsibilities,
        technicalSkills: meta.skills,
        recommendedMetrics: meta.metrics,
        applyUrl: job.url,
        companyWebsite: job.url,
        sourceBoard: 'Jobicy Live Finance Feed',
        isLive: true,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getLiveCareersFeed(forceRefresh = false): Promise<{
  careers: CareerOpportunity[];
  liveCount: number;
  syncedAt: string;
  portals: typeof CAREER_PORTALS;
}> {
  if (!forceRefresh && cachedLiveJobs.length > 0 && Date.now() - lastSyncedAt < CAREERS_CACHE_TTL_MS) {
    return {
      careers: cachedLiveJobs,
      liveCount: cachedLiveJobs.filter((c) => c.isLive).length,
      syncedAt: new Date(lastSyncedAt).toISOString(),
      portals: CAREER_PORTALS,
    };
  }

  const results = await Promise.all([
    ...GREENHOUSE_BOARDS.map((b) => fetchGreenhouseBoard(b)),
    fetchJobicyFinance(),
  ]);

  const combined = results.flat();
  const careers = combined.length > 0 ? combined : CAREER_OPPORTUNITIES;
  cachedLiveJobs = careers;
  lastSyncedAt = Date.now();

  return {
    careers,
    liveCount: careers.filter((c) => c.isLive).length,
    syncedAt: new Date(lastSyncedAt).toISOString(),
    portals: CAREER_PORTALS,
  };
}
