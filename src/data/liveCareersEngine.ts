import type { CareerFeedStats, CareerOpportunity, CareerRegion } from '../types/finance';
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

interface AshbyJob {
  id: string;
  title: string;
  department?: string;
  team?: string;
  employmentType?: string;
  location?: string;
  publishedAt?: string;
  isListed?: boolean;
  isRemote?: boolean;
  workplaceType?: string;
  jobUrl?: string;
  applyUrl?: string;
  descriptionPlain?: string;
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

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category?: string;
  tags?: string[];
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

interface BoardConfig {
  slug: string;
  firm: string;
  companyWebsite: string;
  defaultDomain: CareerOpportunity['domain'];
  includeContent: boolean;
  isPureFinanceFirm?: boolean;
}

const GREENHOUSE_BOARDS: BoardConfig[] = [
  // Quant Trading, Market Makers & Hedge Funds
  {
    slug: 'janestreet',
    firm: 'Jane Street',
    companyWebsite: 'https://www.janestreet.com/join-jane-street/',
    defaultDomain: 'Trading & Markets',
    includeContent: true,
    isPureFinanceFirm: true,
  },
  {
    slug: 'towerresearchcapital',
    firm: 'Tower Research Capital',
    companyWebsite: 'https://www.tower-research.com/open-positions',
    defaultDomain: 'Quantitative Research',
    includeContent: true,
    isPureFinanceFirm: true,
  },
  {
    slug: 'imc',
    firm: 'IMC Trading',
    companyWebsite: 'https://www.imc.com/us/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: false,
    isPureFinanceFirm: true,
  },
  {
    slug: 'jumptrading',
    firm: 'Jump Trading',
    companyWebsite: 'https://www.jumptrading.com/careers/',
    defaultDomain: 'Quantitative Research',
    includeContent: false,
    isPureFinanceFirm: true,
  },
  {
    slug: 'akunacapital',
    firm: 'Akuna Capital',
    companyWebsite: 'https://akunacapital.com/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: false,
    isPureFinanceFirm: true,
  },
  {
    slug: 'point72',
    firm: 'Point72 / Cubist',
    companyWebsite: 'https://careers.point72.com/',
    defaultDomain: 'Quantitative Research',
    includeContent: false,
    isPureFinanceFirm: true,
  },
  {
    slug: 'aqr',
    firm: 'AQR Capital Management',
    companyWebsite: 'https://www.aqr.com/About-Us/Careers',
    defaultDomain: 'Asset Management',
    includeContent: false,
    isPureFinanceFirm: true,
  },
  // Brokerage, Payments, Banking & Digital-Asset Finance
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
  {
    slug: 'affirm',
    firm: 'Affirm',
    companyWebsite: 'https://www.affirm.com/careers',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'mercury',
    firm: 'Mercury',
    companyWebsite: 'https://mercury.com/jobs',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
  {
    slug: 'carta',
    firm: 'Carta',
    companyWebsite: 'https://carta.com/careers/',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
  {
    slug: 'chime',
    firm: 'Chime',
    companyWebsite: 'https://www.chime.com/careers/',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'sofi',
    firm: 'SoFi',
    companyWebsite: 'https://www.sofi.com/careers/',
    defaultDomain: 'Asset Management',
    includeContent: false,
  },
  {
    slug: 'ripple',
    firm: 'Ripple',
    companyWebsite: 'https://ripple.com/careers/',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'block',
    firm: 'Block',
    companyWebsite: 'https://block.xyz/careers',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'adyen',
    firm: 'Adyen',
    companyWebsite: 'https://careers.adyen.com/',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
  {
    slug: 'monzo',
    firm: 'Monzo',
    companyWebsite: 'https://monzo.com/careers/',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
  {
    slug: 'alpaca',
    firm: 'Alpaca Markets',
    companyWebsite: 'https://alpaca.markets/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: false,
    isPureFinanceFirm: true,
  },
  {
    slug: 'betterment',
    firm: 'Betterment',
    companyWebsite: 'https://www.betterment.com/careers',
    defaultDomain: 'Asset Management',
    includeContent: false,
  },
  {
    slug: 'fireblocks',
    firm: 'Fireblocks',
    companyWebsite: 'https://www.fireblocks.com/careers/',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
  {
    slug: 'gemini',
    firm: 'Gemini',
    companyWebsite: 'https://www.gemini.com/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: false,
  },
  {
    slug: 'n26',
    firm: 'N26',
    companyWebsite: 'https://n26.com/en-eu/careers',
    defaultDomain: 'Corporate Finance',
    includeContent: false,
  },
  {
    slug: 'bitpanda',
    firm: 'Bitpanda',
    companyWebsite: 'https://www.bitpanda.com/en/career',
    defaultDomain: 'FinTech Analytics',
    includeContent: false,
  },
];

const ASHBY_BOARDS: BoardConfig[] = [
  {
    slug: 'ramp',
    firm: 'Ramp',
    companyWebsite: 'https://ramp.com/careers',
    defaultDomain: 'Corporate Finance',
    includeContent: true,
  },
  {
    slug: 'kalshi',
    firm: 'Kalshi',
    companyWebsite: 'https://kalshi.com/careers',
    defaultDomain: 'Trading & Markets',
    includeContent: true,
    isPureFinanceFirm: true,
  },
  {
    slug: 'polymarket',
    firm: 'Polymarket',
    companyWebsite: 'https://polymarket.com/',
    defaultDomain: 'Trading & Markets',
    includeContent: true,
    isPureFinanceFirm: true,
  },
  {
    slug: 'paradigm',
    firm: 'Paradigm',
    companyWebsite: 'https://www.paradigm.xyz/',
    defaultDomain: 'Asset Management',
    includeContent: true,
    isPureFinanceFirm: true,
  },
];

let cachedLiveJobs: CareerOpportunity[] = [];
let cachedFeedStats: CareerFeedStats | null = null;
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
    loc.includes('pune') ||
    loc.includes('chennai')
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
    loc.includes('vienna') ||
    loc.includes('madrid') ||
    loc.includes('warsaw') ||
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
    loc.includes('greenwich') ||
    loc.includes('stamford') ||
    loc.includes('charlotte') ||
    loc.includes('toronto') ||
    loc.includes('usa') ||
    loc.includes('united states') ||
    loc.includes('canada') ||
    /\b(ny|il|ca|tx|ma|wa|fl|nj|ct|nc)\b/.test(loc)
  ) {
    return 'North America';
  }
  return 'Global / Remote';
}

function inferWorkMode(locationStr: string, explicitRemote?: boolean, workplaceType?: string): 'On-site' | 'Hybrid' | 'Remote' {
  if (explicitRemote || workplaceType?.toLowerCase() === 'remote') return 'Remote';
  if (workplaceType?.toLowerCase() === 'hybrid') return 'Hybrid';
  const loc = locationStr.toLowerCase();
  if (loc.includes('remote') || loc.includes('anywhere') || loc.includes('worldwide')) {
    return 'Remote';
  }
  if (loc.includes('hybrid')) return 'Hybrid';
  return 'On-site';
}

function inferRoleType(title: string): 'Internship' | 'Analyst' | 'Associate' {
  const t = title.toLowerCase();
  if (t.includes('intern') || t.includes('co-op') || t.includes('summer') || t.includes('campus') || t.includes('fellow') || t.includes('academy') || t.includes('graduate')) {
    return 'Internship';
  }
  if (t.includes('associate') || t.includes('vp') || t.includes('director') || t.includes('lead') || t.includes('senior') || t.includes('head') || t.includes('principal') || t.includes('manager')) {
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
  if (text.includes('quant') || text.includes('alpha') || text.includes('algorithmic') || text.includes('systematic')) {
    return 'Quantitative Research';
  }
  if (text.includes('trader') || text.includes('trading') || text.includes('market making') || text.includes('execution') || text.includes('derivatives') || text.includes('liquidity')) {
    return 'Trading & Markets';
  }
  if (text.includes('equity research') || text.includes('macro research') || text.includes('investment research')) {
    return 'Equity Research';
  }
  if (text.includes('investment banking') || text.includes('m&a') || text.includes('capital markets') || text.includes('origination')) {
    return 'Investment Banking';
  }
  if (text.includes('asset management') || text.includes('portfolio') || text.includes('wealth') || text.includes('fund') || text.includes('fiduciary')) {
    return 'Asset Management';
  }
  if (text.includes('fp&a') || text.includes('treasury') || text.includes('accounting') || text.includes('tax') || text.includes('corporate finance') || text.includes('controller') || text.includes('audit')) {
    return 'Corporate Finance';
  }
  if (text.includes('risk') || text.includes('fintech') || text.includes('payments') || text.includes('crypto') || text.includes('credit') || text.includes('underwrit') || text.includes('data')) {
    return 'FinTech Analytics';
  }
  return fallback;
}

function isFinanceRelevant(title: string, dept: string, board: BoardConfig): boolean {
  const text = `${title} ${dept}`.toLowerCase();
  if (board.isPureFinanceFirm) {
    return !/\b(janitor|chef|cook|receptionist|facilities|housekeep|barista|security guard)\b/.test(text);
  }
  return /(financ|quant|trad|risk|treasury|fp&a|invest|equity|market|analyst|billing|tax|audit|capital|portfolio|brokerage|crypto|payment|compliance|accounting|credit|underwrit|valuation|pricing|econom|clearing|margin|settlement|aml|fraud|lend|revenue|controller)/.test(
    text
  );
}

function formatPostedAgo(isoOrDate?: string): { label: string; ts: number } {
  if (!isoOrDate) return { label: 'Live', ts: 0 };
  const ts = Date.parse(isoOrDate);
  if (Number.isNaN(ts)) return { label: 'Live', ts: 0 };
  const diffHours = Math.max(1, Math.floor((Date.now() - ts) / (1000 * 60 * 60)));
  if (diffHours < 24) return { label: `${diffHours}h ago`, ts };
  const days = Math.floor(diffHours / 24);
  if (days < 30) return { label: `${days}d ago`, ts };
  return { label: `${Math.floor(days / 30)}mo ago`, ts };
}

function extractCompensation(text: string): string | null {
  if (!text) return null;
  const rangeMatch = text.match(
    /(?:USD|EUR|GBP|\$|£|€)\s?\d{2,3}(?:,\d{3}|\s?[kK])(?:\s?(?:[-–—]|to)\s?(?:USD|EUR|GBP|\$|£|€)?\s?\d{2,3}(?:,\d{3}|\s?[kK]))/
  );
  if (rangeMatch?.[0]) {
    return rangeMatch[0].replace(/\s+/g, ' ').trim();
  }
  return null;
}

const SKILL_MATCHERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bpython\b/i, label: 'Python' },
  { pattern: /\bc\+\+\b/i, label: 'C++' },
  { pattern: /\brust\b/i, label: 'Rust' },
  { pattern: /\bocaml\b/i, label: 'OCaml' },
  { pattern: /\bsql\b/i, label: 'SQL' },
  { pattern: /\btypescript\b/i, label: 'TypeScript' },
  { pattern: /\boptions?\b/i, label: 'Options Pricing' },
  { pattern: /\bfutures?\b/i, label: 'Futures & Derivatives' },
  { pattern: /\bfixed income\b/i, label: 'Fixed Income' },
  { pattern: /\bequities|equity\b/i, label: 'Equities' },
  { pattern: /\btreasury\b/i, label: 'Treasury & Liquidity' },
  { pattern: /\bfp&a\b/i, label: 'FP&A' },
  { pattern: /\baccounting|gaap|ifrs\b/i, label: 'GAAP / IFRS' },
  { pattern: /\bcredit risk|underwriting\b/i, label: 'Credit Risk' },
  { pattern: /\bmachine learning|\bml\b/i, label: 'Machine Learning' },
  { pattern: /\bstatistics|stochastic|probability\b/i, label: 'Probability & Stats' },
  { pattern: /\bmicrostructure|orderbook\b/i, label: 'Market Microstructure' },
  { pattern: /\bvaluation|dcf|excel\b/i, label: 'Valuation & Modeling' },
];

function extractTechnicalSkills(
  title: string,
  body: string,
  fallbackSkills: string[]
): string[] {
  const text = `${title} ${body}`;
  const found: string[] = [];
  for (const m of SKILL_MATCHERS) {
    if (m.pattern.test(text) && !found.includes(m.label)) {
      found.push(m.label);
      if (found.length >= 5) break;
    }
  }
  if (found.length >= 3) return found;
  for (const s of fallbackSkills) {
    if (!found.includes(s)) found.push(s);
    if (found.length >= 4) break;
  }
  return found;
}

function domainMetadata(domain: CareerOpportunity['domain']): {
  skills: string[];
  metrics: string[];
  responsibilities: string[];
} {
  switch (domain) {
    case 'Quantitative Research':
      return {
        skills: ['Python', 'C++ / Rust', 'Probability & Stats', 'Time-Series Modeling'],
        metrics: ['Sharpe Ratio', 'Rolling Volatility', 'Max Drawdown', 'Factor Beta'],
        responsibilities: [
          'Research quantitative alphas and statistical arbitrage signals on historical market data.',
          'Validate execution assumptions, slippage, and drawdown controls in backtesting.',
          'Partner with trading and core engineering teams on live production strategies.',
        ],
      };
    case 'Trading & Markets':
      return {
        skills: ['Options Pricing', 'Market Microstructure', 'Python', 'Risk Management'],
        metrics: ['Implied vs Realized Vol', '95% Historical VaR', 'Beta Exposure'],
        responsibilities: [
          'Monitor global market liquidity, spreads, and cross-asset pricing discrepancies.',
          'Evaluate risk sensitivity across equities, ETFs, futures, and FX derivatives.',
          'Refine algorithmic quoting and order routing parameters with research teams.',
        ],
      };
    case 'Asset Management':
      return {
        skills: ['Portfolio Construction', 'Factor Models', 'Python / SQL', 'Risk Attribution'],
        metrics: ['Sharpe Ratio', 'Correlation Matrix', 'Sector Dispersion'],
        responsibilities: [
          'Design systematic multi-asset allocation and portfolio rebalancing frameworks.',
          'Track factor exposures, drawdown limits, and tracking error versus benchmarks.',
          'Prepare analytical client memos and institutional investment reviews.',
        ],
      };
    case 'Corporate Finance':
      return {
        skills: ['Valuation & Modeling', 'FP&A', 'SQL', 'Treasury & Liquidity'],
        metrics: ['ROE', 'Profit Margin', 'Debt-to-Equity', 'Revenue Growth'],
        responsibilities: [
          'Build multi-currency treasury, liquidity forecasting, and capital allocation models.',
          'Support quarterly close, unit economics reporting, and regulatory compliance.',
          'Partner with product and executive leadership on strategic financial planning.',
        ],
      };
    case 'Investment Banking':
    case 'Equity Research':
      return {
        skills: ['Valuation & Modeling', 'Equities', 'Accounting & Comps', 'Capital Markets'],
        metrics: ['P/E Ratio', 'Profit Margin', 'ROE', 'Beta Exposure'],
        responsibilities: [
          'Build comparable company valuation tables and earnings sensitivity models.',
          'Analyze sector catalysts, capital structure transactions, and balance sheet health.',
          'Draft concise institutional research memos and market briefings.',
        ],
      };
    case 'FinTech Analytics':
    default:
      return {
        skills: ['SQL', 'Python / TypeScript', 'Credit Risk', 'Financial Systems'],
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
  const timer = setTimeout(() => controller.abort(), 5000);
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
      isFinanceRelevant(job.title, job.departments?.[0]?.name ?? '', board)
    );

    // Sort newest first inside each region so active postings always lead
    filtered.sort((a, b) => {
      const ta = Date.parse(a.first_published || a.updated_at || '') || 0;
      const tb = Date.parse(b.first_published || b.updated_at || '') || 0;
      return tb - ta;
    });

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
        picked.push(...regJobs.slice(0, 10));
      }
    }

    return picked.slice(0, 32).map((job) => {
      const loc = job.location?.name?.trim() || 'Global';
      const dept = job.departments?.[0]?.name ?? '';
      const domain = inferDomain(job.title, dept, board.defaultDomain);
      const meta = domainMetadata(domain);
      const rawText = job.content ? stripHtml(job.content) : '';
      const extractedComp = extractCompensation(rawText);
      const posted = formatPostedAgo(job.first_published || job.updated_at);
      const summary =
        rawText.length > 60
          ? `${rawText.slice(0, 310).trim()}...`
          : `Live open opportunity at ${board.firm} (${loc}) in ${domain}. Click Apply on Official Portal to review full qualifications and submit directly.`;

      return {
        id: `gh_${board.slug}_${job.id}`,
        title: job.title,
        firm: board.firm,
        domain,
        roleType: inferRoleType(job.title),
        location: loc,
        region: inferRegion(loc),
        workMode: inferWorkMode(loc),
        compensation: extractedComp || 'Posted on Official Firm Portal',
        experienceLevel:
          inferRoleType(job.title) === 'Internship'
            ? 'Student / University Track'
            : inferRoleType(job.title) === 'Associate'
              ? 'Senior / Lead / Associate'
              : 'Analyst / Early-to-Mid Career',
        postedAgo: posted.label,
        publishedTimestamp: posted.ts,
        deadline: 'Open · Rolling Review',
        summary,
        responsibilities: meta.responsibilities,
        technicalSkills: extractTechnicalSkills(job.title, rawText, meta.skills),
        recommendedMetrics: meta.metrics,
        applyUrl: job.absolute_url,
        companyWebsite: board.companyWebsite,
        sourceBoard: 'Greenhouse ATS',
        isLive: true,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAshbyBoard(board: BoardConfig): Promise<CareerOpportunity[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${board.slug}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: AshbyJob[] };
    const jobs = (Array.isArray(data.jobs) ? data.jobs : []).filter(
      (job) => job.isListed !== false && isFinanceRelevant(job.title, `${job.department ?? ''} ${job.team ?? ''}`, board)
    );

    jobs.sort((a, b) => (Date.parse(b.publishedAt || '') || 0) - (Date.parse(a.publishedAt || '') || 0));

    return jobs.slice(0, 24).map((job) => {
      const loc = job.location?.trim() || 'Global';
      const dept = `${job.department ?? ''} ${job.team ?? ''}`.trim();
      const domain = inferDomain(job.title, dept, board.defaultDomain);
      const meta = domainMetadata(domain);
      const rawText = (job.descriptionPlain || '').replace(/\s+/g, ' ').trim();
      const extractedComp = extractCompensation(rawText);
      const posted = formatPostedAgo(job.publishedAt);
      const summary =
        rawText.length > 60
          ? `${rawText.slice(0, 310).trim()}...`
          : `Live opening at ${board.firm} (${loc}) in ${domain}.`;

      return {
        id: `ash_${board.slug}_${job.id}`,
        title: job.title,
        firm: board.firm,
        domain,
        roleType: inferRoleType(job.title),
        location: loc,
        region: job.isRemote && !loc.toLowerCase().includes('new york') && !loc.toLowerCase().includes('san francisco')
          ? 'Global / Remote'
          : inferRegion(loc),
        workMode: inferWorkMode(loc, job.isRemote, job.workplaceType),
        compensation: extractedComp || 'Posted on Official Firm Portal',
        experienceLevel:
          inferRoleType(job.title) === 'Internship'
            ? 'Student / University Track'
            : inferRoleType(job.title) === 'Associate'
              ? 'Senior / Lead / Associate'
              : 'Analyst / Early-to-Mid Career',
        postedAgo: posted.label,
        publishedTimestamp: posted.ts,
        deadline: 'Open · Rolling Review',
        summary,
        responsibilities: meta.responsibilities,
        technicalSkills: extractTechnicalSkills(job.title, rawText, meta.skills),
        recommendedMetrics: meta.metrics,
        applyUrl: job.applyUrl || job.jobUrl || board.companyWebsite,
        companyWebsite: job.jobUrl || board.companyWebsite,
        sourceBoard: 'Ashby ATS',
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
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://jobicy.com/api/v2/remote-jobs?count=30&industry=finance', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: JobicyJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    return jobs.slice(0, 25).map((job) => {
      const loc = job.jobGeo || 'Anywhere / Remote';
      const domain = inferDomain(job.jobTitle, 'finance', 'Corporate Finance');
      const meta = domainMetadata(domain);
      const posted = formatPostedAgo(job.pubDate);
      const comp =
        job.annualSalaryMin && job.annualSalaryMax
          ? `${job.salaryCurrency || 'USD'} ${Number(job.annualSalaryMin).toLocaleString()} – ${Number(
              job.annualSalaryMax
            ).toLocaleString()}`
          : 'Competitive Remote Package';
      const excerpt = job.jobExcerpt ? stripHtml(job.jobExcerpt) : '';
      return {
        id: `jobicy_${job.id}`,
        title: decodeHtmlEntities(job.jobTitle),
        firm: decodeHtmlEntities(job.companyName),
        domain,
        roleType: inferRoleType(job.jobTitle),
        location: loc,
        region: inferRegion(loc) === 'Global / Remote' ? 'Global / Remote' : inferRegion(loc),
        workMode: 'Remote',
        compensation: comp,
        experienceLevel: job.jobLevel || 'Analyst / Professional',
        postedAgo: posted.label,
        publishedTimestamp: posted.ts,
        deadline: 'Open · Remote Hiring',
        summary: excerpt ? excerpt.slice(0, 300) : `Live remote finance role at ${job.companyName}.`,
        responsibilities: meta.responsibilities,
        technicalSkills: extractTechnicalSkills(job.jobTitle, excerpt, meta.skills),
        recommendedMetrics: meta.metrics,
        applyUrl: job.url,
        companyWebsite: job.url,
        sourceBoard: 'Jobicy Finance',
        isLive: true,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemotiveFinance(): Promise<CareerOpportunity[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://remotive.com/api/remote-jobs?category=finance-legal&limit=25', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: RemotiveJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    return jobs
      .filter((job) =>
        /(financ|account|fp&a|tax|audit|treasury|controller|analyst|risk|invest|underwrit|billing|quant|bookkeep|payroll)/i.test(
          `${job.title} ${(job.tags || []).join(' ')}`
        )
      )
      .slice(0, 15)
      .map((job) => {
        const loc = job.candidate_required_location || 'Worldwide / Remote';
        const domain = inferDomain(job.title, (job.tags || []).join(' '), 'Corporate Finance');
        const meta = domainMetadata(domain);
        const posted = formatPostedAgo(job.publication_date);
        const plain = job.description ? stripHtml(job.description) : '';
        return {
          id: `rem_${job.id}`,
          title: decodeHtmlEntities(job.title),
          firm: decodeHtmlEntities(job.company_name.trim()),
          domain,
          roleType: inferRoleType(job.title),
          location: loc,
          region: inferRegion(loc),
          workMode: 'Remote',
          compensation: job.salary?.trim() || 'Posted on Portal',
          experienceLevel: job.job_type || 'Full-Time Remote',
          postedAgo: posted.label,
          publishedTimestamp: posted.ts,
          deadline: 'Open · Remote Hiring',
          summary: plain ? `${plain.slice(0, 300)}...` : `Remote finance role at ${job.company_name}.`,
          responsibilities: meta.responsibilities,
          technicalSkills: extractTechnicalSkills(job.title, `${(job.tags || []).join(' ')} ${plain}`, meta.skills),
          recommendedMetrics: meta.metrics,
          applyUrl: job.url,
          companyWebsite: job.url,
          sourceBoard: 'Remotive Finance',
          isLive: true,
        };
      });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function buildFeedStats(careers: CareerOpportunity[]): CareerFeedStats {
  const firmMap = new Map<string, number>();
  const regionBreakdown: Record<CareerRegion, number> = {
    'North America': 0,
    India: 0,
    'Europe & UK': 0,
    APAC: 0,
    'Global / Remote': 0,
  };
  const sourceSet = new Set<string>();
  let liveRoles = 0;
  let internshipCount = 0;
  let remoteCount = 0;

  for (const job of careers) {
    firmMap.set(job.firm, (firmMap.get(job.firm) ?? 0) + 1);
    regionBreakdown[job.region] = (regionBreakdown[job.region] ?? 0) + 1;
    sourceSet.add(job.sourceBoard);
    if (job.isLive) liveRoles += 1;
    if (job.roleType === 'Internship') internshipCount += 1;
    if (job.workMode === 'Remote') remoteCount += 1;
  }

  const availableFirms = Array.from(firmMap.entries())
    .map(([firm, count]) => ({ firm, count }))
    .sort((a, b) => b.count - a.count || a.firm.localeCompare(b.firm));

  return {
    totalRoles: careers.length,
    liveRoles,
    firmsCount: availableFirms.length,
    internshipCount,
    remoteCount,
    sourcesActive: Array.from(sourceSet),
    availableFirms,
    regionBreakdown,
  };
}

export async function getLiveCareersFeed(forceRefresh = false): Promise<{
  careers: CareerOpportunity[];
  liveCount: number;
  syncedAt: string;
  portals: typeof CAREER_PORTALS;
  stats: CareerFeedStats;
}> {
  if (!forceRefresh && cachedLiveJobs.length > 0 && Date.now() - lastSyncedAt < CAREERS_CACHE_TTL_MS) {
    return {
      careers: cachedLiveJobs,
      liveCount: cachedLiveJobs.filter((c) => c.isLive).length,
      syncedAt: new Date(lastSyncedAt).toISOString(),
      portals: CAREER_PORTALS,
      stats: cachedFeedStats ?? buildFeedStats(cachedLiveJobs),
    };
  }

  const results = await Promise.all([
    ...GREENHOUSE_BOARDS.map((b) => fetchGreenhouseBoard(b)),
    ...ASHBY_BOARDS.map((b) => fetchAshbyBoard(b)),
    fetchJobicyFinance(),
    fetchRemotiveFinance(),
  ]);

  const rawCombined = results.flat();

  // Deduplicate by firm + normalized title + location
  const seen = new Set<string>();
  const deduped: CareerOpportunity[] = [];
  for (const item of rawCombined) {
    const key = `${item.firm.toLowerCase()}|${item.title.toLowerCase().trim()}|${item.location.toLowerCase().trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  // Sort newest live postings first, keeping fallback curated opportunities only if all live sources fail
  deduped.sort((a, b) => (b.publishedTimestamp ?? 0) - (a.publishedTimestamp ?? 0));

  const careers = deduped.length > 0 ? deduped : CAREER_OPPORTUNITIES;
  const stats = buildFeedStats(careers);
  cachedLiveJobs = careers;
  cachedFeedStats = stats;
  lastSyncedAt = Date.now();

  return {
    careers,
    liveCount: stats.liveRoles,
    syncedAt: new Date(lastSyncedAt).toISOString(),
    portals: CAREER_PORTALS,
    stats,
  };
}
