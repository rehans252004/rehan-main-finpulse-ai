import type {
  AssetClass,
  DailyPricePoint,
  Fundamentals,
  GlobalIndexQuote,
  MarketOverviewPayload,
  RiskMetrics,
  SectorName,
  SectorSummary,
  StockEquity,
} from '../types/finance';

export interface StockSeed {
  ticker: string;
  assetClass?: AssetClass;
  yahooSymbol?: string;
  tvSymbol?: string;
  exchangePrefix?: string;
  currencySymbol?: string;
  priceDecimals?: number;
  name: string;
  sector: SectorName;
  industry: string;
  description: string;
  startPrice: number;
  annualDrift: number;
  idioVol: number;
  marketBeta: number;
  sectorBeta: number;
  baseVolumeM: number;
  fundamentals: Fundamentals;
}

export const ALL_SECTORS: SectorName[] = [
  'Technology',
  'Communication Services',
  'Financials',
  'Healthcare',
  'Consumer',
  'Industrials',
  'Energy',
  'Materials',
  'Utilities',
  'Real Estate',
];

function makeSeed(
  ticker: string,
  name: string,
  sector: SectorName,
  industry: string,
  description: string,
  startPrice: number,
  marketCapB: number,
  peRatio: number,
  opts: Partial<StockSeed> = {}
): StockSeed {
  const f = opts.fundamentals;
  return {
    ticker,
    name,
    sector,
    industry,
    description,
    startPrice,
    annualDrift: opts.annualDrift ?? 0.16,
    idioVol: opts.idioVol ?? 0.2,
    marketBeta: opts.marketBeta ?? 1.0,
    sectorBeta: opts.sectorBeta ?? 0.72,
    baseVolumeM: opts.baseVolumeM ?? 8.5,
    assetClass: opts.assetClass,
    yahooSymbol: opts.yahooSymbol,
    tvSymbol: opts.tvSymbol,
    exchangePrefix: opts.exchangePrefix,
    currencySymbol: opts.currencySymbol,
    priceDecimals: opts.priceDecimals,
    fundamentals: f ?? {
      marketCapB,
      peRatio,
      forwardPe: peRatio > 0 ? Number((peRatio * 0.86).toFixed(1)) : 0,
      roePct: 22.4,
      debtToEquity: 0.65,
      revenueGrowthPct: 9.8,
      profitMarginPct: 18.5,
      dividendYieldPct: 1.2,
      eps: peRatio > 0 ? Number((startPrice / peRatio).toFixed(2)) : 0,
    },
  };
}

const STOCK_SEEDS: StockSeed[] = [
  // ================= US EQUITIES: TECHNOLOGY =================
  {
    ticker: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Technology',
    industry: 'Consumer Hardware & Services',
    description: 'Designs consumer electronics, custom Apple Silicon, and recurring digital ecosystem services globally.',
    startPrice: 186.4,
    annualDrift: 0.21,
    idioVol: 0.17,
    marketBeta: 1.08,
    sectorBeta: 0.72,
    baseVolumeM: 54.2,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 3420, peRatio: 32.8, forwardPe: 28.9, roePct: 147.2, debtToEquity: 1.45, revenueGrowthPct: 6.4, profitMarginPct: 26.3, dividendYieldPct: 0.44, eps: 6.88 },
  },
  {
    ticker: 'MSFT',
    name: 'Microsoft Corp.',
    sector: 'Technology',
    industry: 'Enterprise Cloud & Software',
    description: 'Global leader in Azure enterprise cloud infrastructure, productivity software, and AI platforms.',
    startPrice: 378.2,
    annualDrift: 0.24,
    idioVol: 0.16,
    marketBeta: 1.05,
    sectorBeta: 0.78,
    baseVolumeM: 22.8,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 3190, peRatio: 35.1, forwardPe: 30.2, roePct: 36.8, debtToEquity: 0.38, revenueGrowthPct: 15.6, profitMarginPct: 35.9, dividendYieldPct: 0.72, eps: 12.14 },
  },
  {
    ticker: 'NVDA',
    name: 'NVIDIA Corp.',
    sector: 'Technology',
    industry: 'Semiconductors & AI Compute',
    description: 'Accelerated computing pioneer supplying data center GPUs, interconnects, and CUDA software.',
    startPrice: 74.5,
    annualDrift: 0.56,
    idioVol: 0.34,
    marketBeta: 1.62,
    sectorBeta: 1.15,
    baseVolumeM: 310.4,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 3360, peRatio: 52.4, forwardPe: 34.8, roePct: 115.4, debtToEquity: 0.17, revenueGrowthPct: 94.2, profitMarginPct: 55.0, dividendYieldPct: 0.03, eps: 2.61 },
  },
  {
    ticker: 'AVGO',
    name: 'Broadcom Inc.',
    sector: 'Technology',
    industry: 'Semiconductors & Infrastructure Software',
    description: 'Supplies custom AI ASICs, high-speed networking silicon, and VMware enterprise cloud software.',
    startPrice: 132.0,
    annualDrift: 0.34,
    idioVol: 0.26,
    marketBeta: 1.32,
    sectorBeta: 0.96,
    baseVolumeM: 28.4,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 845, peRatio: 46.2, forwardPe: 29.8, roePct: 41.2, debtToEquity: 1.02, revenueGrowthPct: 44.1, profitMarginPct: 26.8, dividendYieldPct: 1.24, eps: 4.86 },
  },
  {
    ticker: 'AMD',
    name: 'Advanced Micro Devices',
    sector: 'Technology',
    industry: 'Semiconductors',
    description: 'Designs high-performance CPUs, data center AI accelerators, and adaptive compute silicon.',
    startPrice: 138.0,
    annualDrift: 0.18,
    idioVol: 0.36,
    marketBeta: 1.54,
    sectorBeta: 1.08,
    baseVolumeM: 48.9,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 248, peRatio: 44.6, forwardPe: 29.4, roePct: 11.8, debtToEquity: 0.05, revenueGrowthPct: 17.8, profitMarginPct: 14.2, dividendYieldPct: 0.0, eps: 3.42 },
  },
  makeSeed('ORCL', 'Oracle Corp.', 'Technology', 'Enterprise Database & Cloud', 'Provides autonomous cloud databases, OCI AI compute clusters, and enterprise ERP suites.', 118.0, 442, 34.8, { exchangePrefix: 'NYSE', annualDrift: 0.28, baseVolumeM: 11.2 }),
  makeSeed('CRM', 'Salesforce Inc.', 'Technology', 'Enterprise SaaS & AI Agents', 'Leading CRM cloud platform unifying customer data, Slack collaboration, and autonomous enterprise workflows.', 268.0, 294, 41.2, { exchangePrefix: 'NYSE', annualDrift: 0.2, baseVolumeM: 6.8 }),
  makeSeed('QCOM', 'Qualcomm Inc.', 'Technology', 'Wireless & Edge AI Silicon', 'Designs Snapdragon mobile SoCs, 5G RF modems, and automotive connectivity platforms.', 158.0, 188, 19.6, { exchangePrefix: 'NASDAQ', annualDrift: 0.17, baseVolumeM: 8.9 }),
  makeSeed('ADBE', 'Adobe Inc.', 'Technology', 'Creative & Document Cloud', 'Global standard for creative media authoring, Firefly generative tools, and enterprise digital documents.', 512.0, 218, 36.4, { exchangePrefix: 'NASDAQ', annualDrift: 0.12, baseVolumeM: 3.6 }),
  makeSeed('PLTR', 'Palantir Technologies', 'Technology', 'Enterprise AI & Decision Platforms', 'Builds Foundry, Gotham, and AIP software platforms for defense and commercial data operations.', 24.5, 138, 86.0, { exchangePrefix: 'NYSE', annualDrift: 0.62, idioVol: 0.48, marketBeta: 1.48, baseVolumeM: 64.0 }),

  // ================= US EQUITIES: COMMUNICATION SERVICES =================
  makeSeed('GOOGL', 'Alphabet Inc.', 'Communication Services', 'Search, Cloud & Digital Ads', 'Parent of Google Search, YouTube, Waymo autonomous driving, and Google Cloud AI infrastructure.', 152.0, 2160, 23.4, { exchangePrefix: 'NASDAQ', annualDrift: 0.24, marketBeta: 1.12, baseVolumeM: 28.5 }),
  makeSeed('META', 'Meta Platforms Inc.', 'Communication Services', 'Social Platforms & AI Infrastructure', 'Operates Facebook, Instagram, WhatsApp, open-weights Llama AI models, and Reality Labs.', 468.0, 1480, 27.2, { exchangePrefix: 'NASDAQ', annualDrift: 0.32, marketBeta: 1.28, baseVolumeM: 16.4 }),
  makeSeed('NFLX', 'Netflix Inc.', 'Communication Services', 'Global Streaming Media', 'World’s leading paid streaming entertainment platform with ad-supported and live sports tiers.', 592.0, 342, 42.6, { exchangePrefix: 'NASDAQ', annualDrift: 0.34, marketBeta: 1.24, baseVolumeM: 4.8 }),
  makeSeed('DIS', 'Walt Disney Co.', 'Communication Services', 'Media, Parks & Streaming', 'Diversified entertainment powerhouse spanning Disney+, ESPN sports rights, studios, and theme parks.', 102.0, 196, 21.8, { exchangePrefix: 'NYSE', annualDrift: 0.09, baseVolumeM: 9.7 }),
  makeSeed('TMUS', 'T-Mobile US Inc.', 'Communication Services', '5G Wireless Telecom', 'Leading U.S. 5G wireless carrier with industry-leading postpaid subscriber growth and spectrum depth.', 164.0, 254, 23.1, { exchangePrefix: 'NASDAQ', annualDrift: 0.22, marketBeta: 0.62, baseVolumeM: 5.1 }),

  // ================= US EQUITIES: FINANCIALS =================
  {
    ticker: 'JPM',
    name: 'JPMorgan Chase & Co.',
    sector: 'Financials',
    industry: 'Diversified Banking',
    description: 'Largest U.S. banking institution spanning commercial banking, investment banking, and asset management.',
    startPrice: 176.5,
    annualDrift: 0.25,
    idioVol: 0.16,
    marketBeta: 1.06,
    sectorBeta: 0.85,
    baseVolumeM: 9.6,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 668, peRatio: 13.1, forwardPe: 12.6, roePct: 17.6, debtToEquity: 1.18, revenueGrowthPct: 11.2, profitMarginPct: 31.8, dividendYieldPct: 2.15, eps: 18.24 },
  },
  {
    ticker: 'GS',
    name: 'Goldman Sachs Group',
    sector: 'Financials',
    industry: 'Investment Banking & Markets',
    description: 'Premier institutional investment bank focused on M&A advisory, FICC, equities, and wealth management.',
    startPrice: 385.0,
    annualDrift: 0.28,
    idioVol: 0.2,
    marketBeta: 1.24,
    sectorBeta: 0.92,
    baseVolumeM: 2.7,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 178, peRatio: 15.8, forwardPe: 13.4, roePct: 12.9, debtToEquity: 2.34, revenueGrowthPct: 14.5, profitMarginPct: 24.4, dividendYieldPct: 2.08, eps: 35.12 },
  },
  {
    ticker: 'V',
    name: 'Visa Inc.',
    sector: 'Financials',
    industry: 'Payment Networks',
    description: 'Global digital payment network facilitating secure transaction clearing across 200+ territories.',
    startPrice: 262.0,
    annualDrift: 0.17,
    idioVol: 0.13,
    marketBeta: 0.92,
    sectorBeta: 0.56,
    baseVolumeM: 6.4,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 598, peRatio: 30.2, forwardPe: 26.5, roePct: 50.1, debtToEquity: 0.52, revenueGrowthPct: 10.4, profitMarginPct: 54.6, dividendYieldPct: 0.76, eps: 10.18 },
  },
  makeSeed('MA', 'Mastercard Inc.', 'Financials', 'Payment Networks', 'Global payment technology connecting consumers, merchants, and issuers worldwide.', 448.0, 476, 35.6, { exchangePrefix: 'NYSE', annualDrift: 0.18, baseVolumeM: 2.9 }),
  makeSeed('BAC', 'Bank of America Corp.', 'Financials', 'Money-Center Banking', 'Major U.S. retail, commercial, and Merrill wealth management banking franchise.', 34.5, 348, 13.8, { exchangePrefix: 'NYSE', annualDrift: 0.21, baseVolumeM: 38.4 }),
  makeSeed('BLK', 'BlackRock Inc.', 'Financials', 'Asset Management & ETFs', 'World’s largest asset manager operating iShares ETFs and the Aladdin institutional risk platform.', 795.0, 152, 23.4, { exchangePrefix: 'NYSE', annualDrift: 0.2, baseVolumeM: 0.9 }),
  makeSeed('BRK-B', 'Berkshire Hathaway (B)', 'Financials', 'Diversified Conglomerate & Insurance', 'Multi-sector holding company spanning GEICO insurance, BNSF rail, energy, and public equity stakes.', 402.0, 995, 21.5, { exchangePrefix: 'NYSE', tvSymbol: 'NYSE:BRK.B', annualDrift: 0.16, marketBeta: 0.78, baseVolumeM: 4.1 }),

  // ================= US EQUITIES: HEALTHCARE =================
  {
    ticker: 'LLY',
    name: 'Eli Lilly & Co.',
    sector: 'Healthcare',
    industry: 'Biopharmaceuticals',
    description: 'Research-driven pharmaceutical leader in metabolic therapeutics, oncology, and immunology.',
    startPrice: 642.0,
    annualDrift: 0.34,
    idioVol: 0.25,
    marketBeta: 0.58,
    sectorBeta: 0.76,
    baseVolumeM: 3.4,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 814, peRatio: 68.5, forwardPe: 41.2, roePct: 62.4, debtToEquity: 2.1, revenueGrowthPct: 32.1, profitMarginPct: 22.8, dividendYieldPct: 0.62, eps: 12.88 },
  },
  {
    ticker: 'UNH',
    name: 'UnitedHealth Group',
    sector: 'Healthcare',
    industry: 'Managed Healthcare & Optum',
    description: 'Integrated healthcare benefits and Optum technology-enabled health services platform.',
    startPrice: 508.0,
    annualDrift: 0.1,
    idioVol: 0.18,
    marketBeta: 0.62,
    sectorBeta: 0.84,
    baseVolumeM: 3.9,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 512, peRatio: 21.4, forwardPe: 18.8, roePct: 24.6, debtToEquity: 0.78, revenueGrowthPct: 8.6, profitMarginPct: 5.9, dividendYieldPct: 1.48, eps: 26.4 },
  },
  {
    ticker: 'JNJ',
    name: 'Johnson & Johnson',
    sector: 'Healthcare',
    industry: 'Medical Devices & Pharma',
    description: 'Diversified healthcare innovator operating across innovative medicines and MedTech.',
    startPrice: 156.0,
    annualDrift: 0.06,
    idioVol: 0.12,
    marketBeta: 0.48,
    sectorBeta: 0.68,
    baseVolumeM: 7.2,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 388, peRatio: 16.4, forwardPe: 15.1, roePct: 21.3, debtToEquity: 0.49, revenueGrowthPct: 4.8, profitMarginPct: 19.7, dividendYieldPct: 3.12, eps: 9.85 },
  },
  makeSeed('ABBV', 'AbbVie Inc.', 'Healthcare', 'Biopharma & Immunology', 'Global biopharmaceutical company led by immunology, oncology, and neuroscience therapies.', 168.0, 346, 22.1, { exchangePrefix: 'NYSE', annualDrift: 0.15, marketBeta: 0.56, baseVolumeM: 5.4 }),
  makeSeed('MRK', 'Merck & Co.', 'Healthcare', 'Oncology & Vaccines', 'Research-intensive pharma leader anchored by immuno-oncology and vaccine portfolios.', 118.0, 265, 16.2, { exchangePrefix: 'NYSE', annualDrift: 0.09, marketBeta: 0.45, baseVolumeM: 8.7 }),
  makeSeed('TMO', 'Thermo Fisher Scientific', 'Healthcare', 'Life Sciences Tools', 'Supplies analytical instruments, reagents, and clinical diagnostics infrastructure globally.', 542.0, 212, 28.4, { exchangePrefix: 'NYSE', annualDrift: 0.11, marketBeta: 0.84, baseVolumeM: 1.8 }),

  // ================= US EQUITIES: CONSUMER =================
  {
    ticker: 'AMZN',
    name: 'Amazon.com Inc.',
    sector: 'Consumer',
    industry: 'E-Commerce & Cloud Services',
    description: 'Operates global retail logistics, AWS enterprise cloud, and digital advertising ecosystems.',
    startPrice: 162.0,
    annualDrift: 0.29,
    idioVol: 0.22,
    marketBeta: 1.18,
    sectorBeta: 0.85,
    baseVolumeM: 42.1,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 2240, peRatio: 42.8, forwardPe: 33.4, roePct: 22.9, debtToEquity: 0.58, revenueGrowthPct: 11.8, profitMarginPct: 8.4, dividendYieldPct: 0.0, eps: 5.02 },
  },
  {
    ticker: 'TSLA',
    name: 'Tesla Inc.',
    sector: 'Consumer',
    industry: 'Electric Vehicles & Energy Storage',
    description: 'Designs electric vehicles, grid-scale battery storage systems, and autonomous driving software.',
    startPrice: 218.0,
    annualDrift: 0.22,
    idioVol: 0.44,
    marketBeta: 1.72,
    sectorBeta: 0.92,
    baseVolumeM: 89.3,
    exchangePrefix: 'NASDAQ',
    fundamentals: { marketCapB: 842, peRatio: 74.2, forwardPe: 61.5, roePct: 18.4, debtToEquity: 0.11, revenueGrowthPct: 7.4, profitMarginPct: 11.2, dividendYieldPct: 0.0, eps: 3.65 },
  },
  makeSeed('WMT', 'Walmart Inc.', 'Consumer', 'Omnichannel Retail', 'World’s largest retailer scaling grocery omnichannel fulfillment, Walmart+, and high-margin ad tech.', 58.5, 712, 34.2, { exchangePrefix: 'NYSE', annualDrift: 0.28, marketBeta: 0.52, baseVolumeM: 16.2 }),
  makeSeed('COST', 'Costco Wholesale', 'Consumer', 'Membership Warehouse Retail', 'High-loyalty warehouse club driving recurring membership fee income and high inventory turns.', 735.0, 412, 52.8, { exchangePrefix: 'NASDAQ', annualDrift: 0.26, marketBeta: 0.72, baseVolumeM: 2.1 }),
  makeSeed('HD', 'Home Depot Inc.', 'Consumer', 'Home Improvement Retail', 'Largest home improvement retailer serving residential contractors and pro-grade building supply.', 352.0, 398, 25.4, { exchangePrefix: 'NYSE', annualDrift: 0.14, marketBeta: 0.96, baseVolumeM: 3.4 }),
  makeSeed('MCD', 'McDonald’s Corp.', 'Consumer', 'Global Quick-Service Restaurants', 'Franchise-led global restaurant brand generating high-margin royalty and real estate cash flows.', 278.0, 214, 24.6, { exchangePrefix: 'NYSE', annualDrift: 0.09, marketBeta: 0.62, baseVolumeM: 3.1 }),
  makeSeed('NKE', 'Nike Inc.', 'Consumer', 'Athletic Footwear & Apparel', 'Global athletic footwear, apparel, and direct-to-consumer sportswear innovator.', 96.0, 122, 23.1, { exchangePrefix: 'NYSE', annualDrift: 0.04, marketBeta: 0.98, baseVolumeM: 10.4 }),

  // ================= US EQUITIES: INDUSTRIALS =================
  {
    ticker: 'CAT',
    name: 'Caterpillar Inc.',
    sector: 'Industrials',
    industry: 'Heavy Machinery & Infrastructure',
    description: 'Manufactures construction, mining, and power generation equipment serving global infrastructure.',
    startPrice: 302.0,
    annualDrift: 0.19,
    idioVol: 0.19,
    marketBeta: 1.09,
    sectorBeta: 0.88,
    baseVolumeM: 2.9,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 184, peRatio: 17.6, forwardPe: 16.4, roePct: 54.8, debtToEquity: 1.85, revenueGrowthPct: 4.5, profitMarginPct: 16.4, dividendYieldPct: 1.49, eps: 21.84 },
  },
  makeSeed('GE', 'GE Aerospace', 'Industrials', 'Commercial & Defense Jet Engines', 'Premier aerospace propulsion manufacturer powering narrowbody and widebody commercial aircraft.', 142.0, 198, 32.4, { exchangePrefix: 'NYSE', annualDrift: 0.34, marketBeta: 1.12, baseVolumeM: 5.8 }),
  makeSeed('HON', 'Honeywell International', 'Industrials', 'Aerospace & Industrial Automation', 'Industrial conglomerate delivering avionics, building automation, and energy transition technologies.', 198.0, 146, 23.2, { exchangePrefix: 'NASDAQ', annualDrift: 0.12, marketBeta: 0.94, baseVolumeM: 3.3 }),
  makeSeed('LMT', 'Lockheed Martin Corp.', 'Industrials', 'Aerospace & Defense', 'Leading global defense prime contractor across aeronautics, missile defense, and space systems.', 454.0, 128, 19.8, { exchangePrefix: 'NYSE', annualDrift: 0.14, marketBeta: 0.54, baseVolumeM: 1.4 }),
  makeSeed('BA', 'Boeing Co.', 'Industrials', 'Commercial Aircraft & Defense', 'Global aerospace manufacturer producing commercial jetliners, defense aircraft, and space platforms.', 192.0, 118, 0, { exchangePrefix: 'NYSE', annualDrift: 0.02, idioVol: 0.31, marketBeta: 1.38, baseVolumeM: 8.6 }),

  // ================= US EQUITIES: ENERGY =================
  {
    ticker: 'XOM',
    name: 'Exxon Mobil Corp.',
    sector: 'Energy',
    industry: 'Integrated Oil & Gas',
    description: 'Global integrated energy producer operating upstream exploration, refining, and low-carbon solutions.',
    startPrice: 104.0,
    annualDrift: 0.12,
    idioVol: 0.19,
    marketBeta: 0.74,
    sectorBeta: 0.96,
    baseVolumeM: 15.8,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 518, peRatio: 14.2, forwardPe: 13.6, roePct: 15.4, debtToEquity: 0.18, revenueGrowthPct: 3.2, profitMarginPct: 9.8, dividendYieldPct: 3.34, eps: 8.21 },
  },
  {
    ticker: 'CVX',
    name: 'Chevron Corp.',
    sector: 'Energy',
    industry: 'Integrated Energy',
    description: 'Multinational energy corporation with Permian Basin upstream operations and global LNG assets.',
    startPrice: 148.0,
    annualDrift: 0.09,
    idioVol: 0.18,
    marketBeta: 0.71,
    sectorBeta: 0.92,
    baseVolumeM: 8.4,
    exchangePrefix: 'NYSE',
    fundamentals: { marketCapB: 286, peRatio: 15.1, forwardPe: 14.0, roePct: 12.1, debtToEquity: 0.16, revenueGrowthPct: 2.1, profitMarginPct: 9.1, dividendYieldPct: 4.12, eps: 10.64 },
  },
  makeSeed('COP', 'ConocoPhillips', 'Energy', 'Exploration & Production', 'Independent global E&P leader with low-cost Lower 48, Alaska, and international LNG reserves.', 112.0, 138, 13.9, { exchangePrefix: 'NYSE', annualDrift: 0.11, marketBeta: 0.82, baseVolumeM: 6.1 }),
  makeSeed('SLB', 'SLB (Schlumberger)', 'Energy', 'Oilfield Services & Energy Tech', 'Global energy technology leader providing digital reservoir modeling and offshore drilling systems.', 48.5, 64, 14.2, { exchangePrefix: 'NYSE', annualDrift: 0.06, marketBeta: 0.95, baseVolumeM: 11.4 }),

  // ================= US EQUITIES: MATERIALS =================
  makeSeed('LIN', 'Linde plc', 'Materials', 'Industrial Gases & Engineering', 'World’s largest industrial gas company supplying hydrogen, oxygen, and semiconductor gases globally.', 432.0, 224, 32.4, { exchangePrefix: 'NASDAQ', annualDrift: 0.15, marketBeta: 0.78, baseVolumeM: 1.9 }),
  makeSeed('FCX', 'Freeport-McMoRan Inc.', 'Materials', 'Copper & Gold Mining', 'Premier global copper producer benefiting from electrification, EV, and grid transmission buildouts.', 42.5, 68, 24.8, { exchangePrefix: 'NYSE', annualDrift: 0.18, idioVol: 0.32, marketBeta: 1.34, baseVolumeM: 13.5 }),
  makeSeed('SHW', 'Sherwin-Williams Co.', 'Materials', 'Specialty Coatings & Paints', 'Market leader in architectural, industrial, and protective coatings across North America.', 318.0, 94, 31.2, { exchangePrefix: 'NYSE', annualDrift: 0.16, marketBeta: 0.95, baseVolumeM: 1.7 }),

  // ================= US EQUITIES: UTILITIES =================
  makeSeed('NEE', 'NextEra Energy Inc.', 'Utilities', 'Regulated Utility & Renewables', 'Largest U.S. electric utility and clean renewable power developer serving AI data center demand.', 66.5, 162, 21.8, { exchangePrefix: 'NYSE', annualDrift: 0.17, marketBeta: 0.56, baseVolumeM: 11.2 }),
  makeSeed('DUK', 'Duke Energy Corp.', 'Utilities', 'Regulated Electric & Gas Utility', 'Major Southeast U.S. regulated electric utility delivering steady dividend yield and grid expansion.', 98.0, 88, 18.9, { exchangePrefix: 'NYSE', annualDrift: 0.11, marketBeta: 0.44, baseVolumeM: 3.8 }),
  makeSeed('SO', 'Southern Company', 'Utilities', 'Electric Power & Nuclear Generation', 'Regulated southern utility operating nuclear, solar, and grid transmission assets.', 76.0, 96, 20.6, { exchangePrefix: 'NYSE', annualDrift: 0.14, marketBeta: 0.42, baseVolumeM: 4.5 }),

  // ================= US EQUITIES: REAL ESTATE =================
  makeSeed('PLD', 'Prologis Inc.', 'Real Estate', 'Industrial Logistics REIT', 'World’s largest logistics warehouse REIT supporting global e-commerce and supply chain hubs.', 122.0, 114, 34.5, { exchangePrefix: 'NYSE', annualDrift: 0.08, marketBeta: 0.94, baseVolumeM: 3.6 }),
  makeSeed('AMT', 'American Tower Corp.', 'Real Estate', 'Wireless Tower Infrastructure REIT', 'Global owner of multi-tenant wireless communications towers and edge data centers.', 198.0, 96, 36.2, { exchangePrefix: 'NYSE', annualDrift: 0.09, marketBeta: 0.78, baseVolumeM: 2.3 }),
  makeSeed('EQIX', 'Equinix Inc.', 'Real Estate', 'AI & Cloud Data Center REIT', 'Global digital infrastructure REIT operating interconnected colocation data centers in 70+ metros.', 812.0, 88, 72.4, { exchangePrefix: 'NASDAQ', annualDrift: 0.15, marketBeta: 0.82, baseVolumeM: 0.6 }),

  // ================= INDIAN MARKET (NSE) =================
  {
    ticker: 'RELIANCE',
    assetClass: 'Indian Market',
    yahooSymbol: 'RELIANCE.NS',
    tvSymbol: 'NSE:RELIANCE',
    currencySymbol: '₹',
    priceDecimals: 2,
    name: 'Reliance Industries Ltd.',
    sector: 'Energy',
    industry: 'NSE Energy, Telecom & Retail',
    description: 'India’s largest conglomerate spanning energy refining, Jio digital telecom, and retail on NSE.',
    startPrice: 1245.0,
    annualDrift: 0.18,
    idioVol: 0.21,
    marketBeta: 0.72,
    sectorBeta: 0.65,
    baseVolumeM: 12.4,
    fundamentals: { marketCapB: 215, peRatio: 26.8, forwardPe: 23.4, roePct: 9.8, debtToEquity: 0.42, revenueGrowthPct: 11.4, profitMarginPct: 8.2, dividendYieldPct: 0.35, eps: 51.2 },
  },
  {
    ticker: 'TCS',
    assetClass: 'Indian Market',
    yahooSymbol: 'TCS.NS',
    tvSymbol: 'NSE:TCS',
    currencySymbol: '₹',
    priceDecimals: 2,
    name: 'Tata Consultancy Services',
    sector: 'Technology',
    industry: 'NSE IT & Enterprise Consulting',
    description: 'Leading Indian global IT services, cloud transformation, and consulting enterprise listed on NSE/BSE.',
    startPrice: 3820.0,
    annualDrift: 0.16,
    idioVol: 0.19,
    marketBeta: 0.68,
    sectorBeta: 0.6,
    baseVolumeM: 2.8,
    fundamentals: { marketCapB: 178, peRatio: 30.4, forwardPe: 27.1, roePct: 51.2, debtToEquity: 0.08, revenueGrowthPct: 7.9, profitMarginPct: 19.3, dividendYieldPct: 1.42, eps: 134.5 },
  },
  {
    ticker: 'HDFCBANK',
    assetClass: 'Indian Market',
    yahooSymbol: 'HDFCBANK.NS',
    tvSymbol: 'NSE:HDFCBANK',
    currencySymbol: '₹',
    priceDecimals: 2,
    name: 'HDFC Bank Ltd.',
    sector: 'Financials',
    industry: 'NSE Private Sector Banking',
    description: 'India’s premier private banking and financial services institution, top heavyweight in Nifty 50.',
    startPrice: 1580.0,
    annualDrift: 0.14,
    idioVol: 0.18,
    marketBeta: 0.64,
    sectorBeta: 0.58,
    baseVolumeM: 18.2,
    fundamentals: { marketCapB: 158, peRatio: 18.9, forwardPe: 16.5, roePct: 16.4, debtToEquity: 1.15, revenueGrowthPct: 14.8, profitMarginPct: 24.5, dividendYieldPct: 1.12, eps: 89.6 },
  },
  {
    ticker: 'INFY',
    assetClass: 'Indian Market',
    yahooSymbol: 'INFY.NS',
    tvSymbol: 'NSE:INFY',
    currencySymbol: '₹',
    priceDecimals: 2,
    name: 'Infosys Limited',
    sector: 'Technology',
    industry: 'NSE Digital Services & AI',
    description: 'Global next-generation digital services and enterprise AI consulting giant headquartered in Bengaluru.',
    startPrice: 1560.0,
    annualDrift: 0.19,
    idioVol: 0.22,
    marketBeta: 0.74,
    sectorBeta: 0.62,
    baseVolumeM: 7.6,
    fundamentals: { marketCapB: 92, peRatio: 27.6, forwardPe: 24.8, roePct: 31.8, debtToEquity: 0.09, revenueGrowthPct: 6.8, profitMarginPct: 16.9, dividendYieldPct: 2.15, eps: 64.2 },
  },
  makeSeed('ICICIBANK', 'ICICI Bank Ltd.', 'Financials', 'NSE Private Banking', 'Leading Indian private sector bank with strong retail credit and digital payments growth.', 1085.0, 108, 19.4, { assetClass: 'Indian Market', yahooSymbol: 'ICICIBANK.NS', tvSymbol: 'NSE:ICICIBANK', currencySymbol: '₹', marketBeta: 0.68, baseVolumeM: 15.2 }),
  makeSeed('SBIN', 'State Bank of India', 'Financials', 'NSE Public Sector Banking', 'India’s largest commercial bank financing national infrastructure, retail, and corporate credit.', 765.0, 86, 10.8, { assetClass: 'Indian Market', yahooSymbol: 'SBIN.NS', tvSymbol: 'NSE:SBIN', currencySymbol: '₹', marketBeta: 0.74, baseVolumeM: 18.9 }),
  makeSeed('BHARTIARTL', 'Bharti Airtel Ltd.', 'Communication Services', 'NSE Telecom & 5G Networks', 'India’s leading 5G mobile network and enterprise connectivity provider across India and Africa.', 1280.0, 112, 46.2, { assetClass: 'Indian Market', yahooSymbol: 'BHARTIARTL.NS', tvSymbol: 'NSE:BHARTIARTL', currencySymbol: '₹', annualDrift: 0.25, marketBeta: 0.58, baseVolumeM: 7.4 }),
  makeSeed('ITC', 'ITC Limited', 'Consumer', 'NSE Consumer Goods & Hospitality', 'Diversified Indian FMCG, packaged foods, agribusiness, and luxury hotels leader.', 442.0, 72, 26.8, { assetClass: 'Indian Market', yahooSymbol: 'ITC.NS', tvSymbol: 'NSE:ITC', currencySymbol: '₹', annualDrift: 0.12, marketBeta: 0.45, baseVolumeM: 14.1 }),
  makeSeed('LT', 'Larsen & Toubro Ltd.', 'Industrials', 'NSE Engineering & Infrastructure', 'India’s flagship EPC engineering, defense, and infrastructure conglomerate.', 3520.0, 62, 34.5, { assetClass: 'Indian Market', yahooSymbol: 'LT.NS', tvSymbol: 'NSE:LT', currencySymbol: '₹', annualDrift: 0.19, marketBeta: 0.76, baseVolumeM: 2.9 }),
  makeSeed('SUNPHARMA', 'Sun Pharmaceutical', 'Healthcare', 'NSE Specialty Pharmaceuticals', 'India’s largest specialty pharmaceutical manufacturer serving global dermatology and oncology markets.', 1580.0, 52, 36.8, { assetClass: 'Indian Market', yahooSymbol: 'SUNPHARMA.NS', tvSymbol: 'NSE:SUNPHARMA', currencySymbol: '₹', annualDrift: 0.21, marketBeta: 0.48, baseVolumeM: 2.5 }),
  {
    ticker: 'NIFTY50',
    assetClass: 'Indian Market',
    yahooSymbol: '^NSEI',
    tvSymbol: 'NSE:NIFTY',
    currencySymbol: '₹',
    priceDecimals: 2,
    name: 'NSE Nifty 50 Index',
    sector: 'Financials',
    industry: 'Indian Benchmark Equity Index',
    description: 'Flagship benchmark index of the National Stock Exchange (NSE) representing 50 largest Indian companies.',
    startPrice: 22150.0,
    annualDrift: 0.17,
    idioVol: 0.14,
    marketBeta: 0.65,
    sectorBeta: 0.45,
    baseVolumeM: 280.0,
    fundamentals: { marketCapB: 2400, peRatio: 22.6, forwardPe: 20.1, roePct: 15.8, debtToEquity: 0.62, revenueGrowthPct: 11.2, profitMarginPct: 13.4, dividendYieldPct: 1.24, eps: 1080.0 },
  },

  // ================= CRYPTOCURRENCIES =================
  {
    ticker: 'BTCUSD',
    assetClass: 'Crypto',
    yahooSymbol: 'BTC-USD',
    tvSymbol: 'BINANCE:BTCUSDT',
    currencySymbol: '$',
    priceDecimals: 2,
    name: 'Bitcoin (BTC / USD)',
    sector: 'Technology',
    industry: 'Layer-1 Digital Asset',
    description: 'Decentralized digital reserve network and benchmark cryptocurrency by global market capitalization.',
    startPrice: 64200.0,
    annualDrift: 0.45,
    idioVol: 0.56,
    marketBeta: 1.15,
    sectorBeta: 0.4,
    baseVolumeM: 34500.0,
    fundamentals: { marketCapB: 1840, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 48.0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  {
    ticker: 'ETHUSD',
    assetClass: 'Crypto',
    yahooSymbol: 'ETH-USD',
    tvSymbol: 'BINANCE:ETHUSDT',
    currencySymbol: '$',
    priceDecimals: 2,
    name: 'Ethereum (ETH / USD)',
    sector: 'Technology',
    industry: 'Smart Contract Layer-1',
    description: 'Leading programmable smart contract network powering decentralized finance and institutional tokenization.',
    startPrice: 2950.0,
    annualDrift: 0.34,
    idioVol: 0.62,
    marketBeta: 1.24,
    sectorBeta: 0.45,
    baseVolumeM: 18200.0,
    fundamentals: { marketCapB: 410, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 32.0, profitMarginPct: 0, dividendYieldPct: 3.1, eps: 0 },
  },
  {
    ticker: 'SOLUSD',
    assetClass: 'Crypto',
    yahooSymbol: 'SOL-USD',
    tvSymbol: 'BINANCE:SOLUSDT',
    currencySymbol: '$',
    priceDecimals: 2,
    name: 'Solana (SOL / USD)',
    sector: 'Technology',
    industry: 'High-Throughput L1',
    description: 'High-speed proof-of-history blockchain network supporting low-latency DeFi orderbooks and payments.',
    startPrice: 138.0,
    annualDrift: 0.52,
    idioVol: 0.74,
    marketBeta: 1.38,
    sectorBeta: 0.5,
    baseVolumeM: 5400.0,
    fundamentals: { marketCapB: 98, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 68.0, profitMarginPct: 0, dividendYieldPct: 5.8, eps: 0 },
  },
  makeSeed('BNBUSD', 'BNB (BNB / USD)', 'Technology', 'Exchange Ecosystem L1', 'Native utility token powering BNB Smart Chain and exchange fee discounts.', 585.0, 92, 0, { assetClass: 'Crypto', yahooSymbol: 'BNB-USD', tvSymbol: 'BINANCE:BNBUSDT', annualDrift: 0.28, idioVol: 0.52, marketBeta: 1.08, baseVolumeM: 2100.0 }),
  makeSeed('XRPUSD', 'XRP (XRP / USD)', 'Financials', 'Cross-Border Settlement Rail', 'Digital settlement token designed for cross-border institutional liquidity and bank transfers.', 0.62, 68, 0, { assetClass: 'Crypto', yahooSymbol: 'XRP-USD', tvSymbol: 'BINANCE:XRPUSDT', priceDecimals: 4, annualDrift: 0.42, idioVol: 0.68, marketBeta: 1.12, baseVolumeM: 3200.0 }),
  makeSeed('ADAUSD', 'Cardano (ADA / USD)', 'Technology', 'Peer-Reviewed Proof-of-Stake L1', 'Research-first proof-of-stake smart contract platform with formal verification tooling.', 0.54, 24, 0, { assetClass: 'Crypto', yahooSymbol: 'ADA-USD', tvSymbol: 'BINANCE:ADAUSDT', priceDecimals: 4, annualDrift: 0.28, idioVol: 0.72, marketBeta: 1.25, baseVolumeM: 840.0 }),
  makeSeed('DOGEUSD', 'Dogecoin (DOGE / USD)', 'Consumer', 'Community Payment Token', 'High-liquidity retail payment cryptocurrency with rapid block settlements.', 0.14, 34, 0, { assetClass: 'Crypto', yahooSymbol: 'DOGE-USD', tvSymbol: 'BINANCE:DOGEUSDT', priceDecimals: 4, annualDrift: 0.38, idioVol: 0.85, marketBeta: 1.4, baseVolumeM: 2400.0 }),
  makeSeed('AVAXUSD', 'Avalanche (AVAX / USD)', 'Technology', 'Modular Subnet L1', 'High-finality smart contract platform enabling custom institutional blockchain subnets.', 28.5, 16, 0, { assetClass: 'Crypto', yahooSymbol: 'AVAX-USD', tvSymbol: 'BINANCE:AVAXUSDT', annualDrift: 0.31, idioVol: 0.76, marketBeta: 1.35, baseVolumeM: 680.0 }),
  makeSeed('LINKUSD', 'Chainlink (LINK / USD)', 'Technology', 'Decentralized Oracle Network', 'Industry-standard decentralized oracle and cross-chain interoperability protocol (CCIP).', 14.8, 12, 0, { assetClass: 'Crypto', yahooSymbol: 'LINK-USD', tvSymbol: 'BINANCE:LINKUSDT', annualDrift: 0.29, idioVol: 0.69, marketBeta: 1.26, baseVolumeM: 520.0 }),
  makeSeed('NEARUSD', 'NEAR Protocol (NEAR / USD)', 'Technology', 'Sharded AI-Native L1', 'User-friendly sharded Layer-1 blockchain focused on chain abstraction and decentralized AI.', 4.8, 8, 0, { assetClass: 'Crypto', yahooSymbol: 'NEAR-USD', tvSymbol: 'BINANCE:NEARUSDT', priceDecimals: 3, annualDrift: 0.34, idioVol: 0.78, marketBeta: 1.32, baseVolumeM: 410.0 }),
  makeSeed('ETHBTC', 'Ethereum / Bitcoin (ETH / BTC)', 'Technology', 'Crypto Cross Pair', 'Primary institutional crypto relative-value ratio pair measuring Ethereum strength against Bitcoin.', 0.048, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'ETH-BTC', tvSymbol: 'BINANCE:ETHBTC', currencySymbol: '', priceDecimals: 5, annualDrift: -0.04, idioVol: 0.38, marketBeta: 0.42, baseVolumeM: 920.0 }),
  makeSeed('SOLBTC', 'Solana / Bitcoin (SOL / BTC)', 'Technology', 'Crypto Cross Pair', 'High-beta crypto ratio cross tracking Solana momentum relative to Bitcoin dominance.', 0.0024, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'SOL-BTC', tvSymbol: 'BINANCE:SOLBTC', currencySymbol: '', priceDecimals: 6, annualDrift: 0.16, idioVol: 0.54, marketBeta: 0.55, baseVolumeM: 380.0 }),
  makeSeed('LTCUSD', 'Litecoin (LTC / USD)', 'Financials', 'Proof-of-Work Payment Coin', 'Long-standing low-fee proof-of-work digital payment currency with institutional ETP liquidity.', 84.5, 6, 0, { assetClass: 'Crypto', yahooSymbol: 'LTC-USD', tvSymbol: 'BINANCE:LTCUSDT', annualDrift: 0.18, idioVol: 0.58, marketBeta: 1.05, baseVolumeM: 460.0 }),
  makeSeed('BCHUSD', 'Bitcoin Cash (BCH / USD)', 'Financials', 'Peer-to-Peer Cash Network', 'Large-block Bitcoin fork focused on fast low-cost merchant transactions.', 410.0, 8, 0, { assetClass: 'Crypto', yahooSymbol: 'BCH-USD', tvSymbol: 'BINANCE:BCHUSDT', annualDrift: 0.24, idioVol: 0.66, marketBeta: 1.12, baseVolumeM: 390.0 }),
  makeSeed('DOTUSD', 'Polkadot (DOT / USD)', 'Technology', 'Multi-Chain Parachain Protocol', 'Cross-chain relay architecture connecting specialized sovereign blockchains.', 6.8, 10, 0, { assetClass: 'Crypto', yahooSymbol: 'DOT-USD', tvSymbol: 'BINANCE:DOTUSDT', priceDecimals: 3, annualDrift: 0.2, idioVol: 0.68, marketBeta: 1.24, baseVolumeM: 310.0 }),
  makeSeed('UNIUSD', 'Uniswap (UNI / USD)', 'Financials', 'Decentralized Exchange Governance', 'Leading automated market maker (AMM) DEX protocol governing billions in on-chain liquidity.', 9.4, 7, 0, { assetClass: 'Crypto', yahooSymbol: 'UNI7083-USD', tvSymbol: 'BINANCE:UNIUSDT', priceDecimals: 3, annualDrift: 0.26, idioVol: 0.72, marketBeta: 1.28, baseVolumeM: 295.0 }),
  makeSeed('SUIUSD', 'Sui (SUI / USD)', 'Technology', 'Move-Based High-Speed L1', 'Object-centric parallelized Layer-1 blockchain engineered for sub-second consumer and DeFi throughput.', 1.85, 6, 0, { assetClass: 'Crypto', yahooSymbol: 'SUI20947-USD', tvSymbol: 'BINANCE:SUIUSDT', priceDecimals: 4, annualDrift: 0.45, idioVol: 0.82, marketBeta: 1.38, baseVolumeM: 640.0 }),
  makeSeed('TONUSD', 'Toncoin (TON / USD)', 'Communication Services', 'Messaging-Integrated L1 Network', 'Telegram-aligned Layer-1 ecosystem powering embedded mobile payments and mini-apps.', 5.4, 14, 0, { assetClass: 'Crypto', yahooSymbol: 'TON11419-USD', tvSymbol: 'BINANCE:TONUSDT', priceDecimals: 3, annualDrift: 0.36, idioVol: 0.74, marketBeta: 1.18, baseVolumeM: 420.0 }),
  makeSeed('TRXUSD', 'TRON (TRX / USD)', 'Financials', 'Stablecoin Settlement L1', 'High-throughput blockchain dominating global USDT stablecoin settlement volume.', 0.24, 21, 0, { assetClass: 'Crypto', yahooSymbol: 'TRX-USD', tvSymbol: 'BINANCE:TRXUSDT', priceDecimals: 4, annualDrift: 0.26, idioVol: 0.54, marketBeta: 0.92, baseVolumeM: 760.0 }),
  makeSeed('APTUSD', 'Aptos (APT / USD)', 'Technology', 'Move-Language Layer-1', 'Parallelized Move smart contract blockchain designed for institutional Web3 applications.', 8.4, 4.5, 0, { assetClass: 'Crypto', yahooSymbol: 'APT21794-USD', tvSymbol: 'BINANCE:APTUSDT', priceDecimals: 3, annualDrift: 0.31, idioVol: 0.82, marketBeta: 1.34, baseVolumeM: 290.0 }),
  makeSeed('ATOMUSD', 'Cosmos (ATOM / USD)', 'Technology', 'Inter-Blockchain Communication L0', 'Modular IBC app-chain hub enabling sovereign interoperable blockchains.', 6.2, 2.5, 0, { assetClass: 'Crypto', yahooSymbol: 'ATOM-USD', tvSymbol: 'BINANCE:ATOMUSDT', priceDecimals: 3, annualDrift: 0.19, idioVol: 0.72, marketBeta: 1.24, baseVolumeM: 210.0 }),
  makeSeed('XLMUSD', 'Stellar (XLM / USD)', 'Financials', 'Cross-Border Remittance Rail', 'Low-cost cross-border fiat anchor and tokenized asset payment network.', 0.32, 9.5, 0, { assetClass: 'Crypto', yahooSymbol: 'XLM-USD', tvSymbol: 'BINANCE:XLMUSDT', priceDecimals: 4, annualDrift: 0.34, idioVol: 0.74, marketBeta: 1.14, baseVolumeM: 480.0 }),
  makeSeed('ARBUSD', 'Arbitrum (ARB / USD)', 'Technology', 'Ethereum Optimistic Rollup L2', 'Leading Ethereum Layer-2 scaling ecosystem hosting deep DeFi derivatives liquidity.', 0.78, 3.2, 0, { assetClass: 'Crypto', yahooSymbol: 'ARB11841-USD', tvSymbol: 'BINANCE:ARBUSDT', priceDecimals: 4, annualDrift: 0.24, idioVol: 0.84, marketBeta: 1.36, baseVolumeM: 320.0 }),
  makeSeed('OPUSD', 'Optimism (OP / USD)', 'Technology', 'Ethereum Superchain L2', 'OP Stack Layer-2 scaling rollup powering institutional and Coinbase Base ecosystems.', 1.65, 2.4, 0, { assetClass: 'Crypto', yahooSymbol: 'OP-USD', tvSymbol: 'BINANCE:OPUSDT', priceDecimals: 4, annualDrift: 0.25, idioVol: 0.83, marketBeta: 1.35, baseVolumeM: 240.0 }),
  makeSeed('POLUSD', 'Polygon Ecosystem (POL / USD)', 'Technology', 'ZK & AggLayer Scaling Network', 'Multi-chain zero-knowledge scaling protocol and enterprise tokenization ecosystem.', 0.48, 4.1, 0, { assetClass: 'Crypto', yahooSymbol: 'POL28321-USD', tvSymbol: 'BINANCE:POLUSDT', priceDecimals: 4, annualDrift: 0.22, idioVol: 0.76, marketBeta: 1.28, baseVolumeM: 265.0 }),
  makeSeed('INJUSD', 'Injective (INJ / USD)', 'Financials', 'DeFi Orderbook L1', 'MEV-resistant Layer-1 blockchain optimized for decentralized derivatives and spot orderbooks.', 22.4, 2.2, 0, { assetClass: 'Crypto', yahooSymbol: 'INJ-USD', tvSymbol: 'BINANCE:INJUSDT', priceDecimals: 3, annualDrift: 0.36, idioVol: 0.86, marketBeta: 1.42, baseVolumeM: 185.0 }),
  makeSeed('AAVEUSD', 'Aave (AAVE / USD)', 'Financials', 'Decentralized Lending Protocol', 'Blue-chip institutional DeFi liquidity and overcollateralized lending protocol.', 245.0, 3.8, 0, { assetClass: 'Crypto', yahooSymbol: 'AAVE-USD', tvSymbol: 'BINANCE:AAVEUSDT', priceDecimals: 2, annualDrift: 0.38, idioVol: 0.78, marketBeta: 1.28, baseVolumeM: 310.0 }),
  makeSeed('RENDERUSD', 'Render (RENDER / USD)', 'Technology', 'Decentralized GPU Compute', 'Distributed GPU rendering and AI compute marketplace network.', 6.8, 3.6, 0, { assetClass: 'Crypto', yahooSymbol: 'RENDER-USD', tvSymbol: 'BINANCE:RENDERUSDT', priceDecimals: 3, annualDrift: 0.42, idioVol: 0.88, marketBeta: 1.44, baseVolumeM: 255.0 }),
  makeSeed('FETUSD', 'Artificial Superintelligence (FET / USD)', 'Technology', 'Autonomous AI Agent Network', 'Decentralized autonomous AI agent and machine-learning coordination protocol.', 1.35, 3.3, 0, { assetClass: 'Crypto', yahooSymbol: 'FET-USD', tvSymbol: 'BINANCE:FETUSDT', priceDecimals: 4, annualDrift: 0.39, idioVol: 0.87, marketBeta: 1.41, baseVolumeM: 230.0 }),
  makeSeed('HBARUSD', 'Hedera (HBAR / USD)', 'Technology', 'Enterprise Hashgraph DLT', 'Enterprise-governed hashgraph distributed ledger for tokenization and micropayments.', 0.22, 8.4, 0, { assetClass: 'Crypto', yahooSymbol: 'HBAR-USD', tvSymbol: 'BINANCE:HBARUSDT', priceDecimals: 4, annualDrift: 0.35, idioVol: 0.79, marketBeta: 1.22, baseVolumeM: 440.0 }),
  makeSeed('VETUSD', 'VeChain (VET / USD)', 'Industrials', 'Enterprise Supply-Chain DLT', 'Dual-token enterprise blockchain tracking logistics, carbon footprints, and authenticity.', 0.042, 3.4, 0, { assetClass: 'Crypto', yahooSymbol: 'VET-USD', tvSymbol: 'BINANCE:VETUSDT', priceDecimals: 4, annualDrift: 0.21, idioVol: 0.76, marketBeta: 1.24, baseVolumeM: 145.0 }),
  makeSeed('ALGOUSD', 'Algorand (ALGO / USD)', 'Technology', 'Pure Proof-of-Stake L1', 'Instant-finality Layer-1 network serving tokenized real-world assets and central bank pilots.', 0.34, 2.8, 0, { assetClass: 'Crypto', yahooSymbol: 'ALGO-USD', tvSymbol: 'BINANCE:ALGOUSDT', priceDecimals: 4, annualDrift: 0.22, idioVol: 0.77, marketBeta: 1.25, baseVolumeM: 175.0 }),
  makeSeed('FILUSD', 'Filecoin (FIL / USD)', 'Technology', 'Decentralized Storage Network', 'Cryptographically verified decentralized cloud storage and AI dataset archival network.', 5.1, 3.1, 0, { assetClass: 'Crypto', yahooSymbol: 'FIL-USD', tvSymbol: 'BINANCE:FILUSDT', priceDecimals: 3, annualDrift: 0.21, idioVol: 0.81, marketBeta: 1.32, baseVolumeM: 220.0 }),
  makeSeed('SHIBUSD', 'Shiba Inu (SHIB / USD)', 'Consumer', 'High-Liquidity Community Token', 'Global high-velocity community meme ecosystem with Shibarium L2.', 0.000022, 13, 0, { assetClass: 'Crypto', yahooSymbol: 'SHIB-USD', tvSymbol: 'BINANCE:SHIBUSDT', priceDecimals: 8, annualDrift: 0.36, idioVol: 0.94, marketBeta: 1.48, baseVolumeM: 680.0 }),
  makeSeed('BTCEUR', 'Bitcoin / Euro (BTC / EUR)', 'Technology', 'Fiat-Crypto European Benchmark', 'Primary Euro-denominated Bitcoin spot market tracked by European institutional desks.', 84200.0, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'BTC-EUR', tvSymbol: 'BINANCE:BTCEUR', currencySymbol: '€', priceDecimals: 2, annualDrift: 0.43, idioVol: 0.56, marketBeta: 1.12, baseVolumeM: 1240.0 }),
  makeSeed('ETHEUR', 'Ethereum / Euro (ETH / EUR)', 'Technology', 'Fiat-Crypto European Benchmark', 'Euro-quoted Ethereum spot benchmark reflecting European digital asset flows.', 2820.0, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'ETH-EUR', tvSymbol: 'BINANCE:ETHEUR', currencySymbol: '€', priceDecimals: 2, annualDrift: 0.32, idioVol: 0.62, marketBeta: 1.22, baseVolumeM: 610.0 }),
  makeSeed('SOLEUR', 'Solana / Euro (SOL / EUR)', 'Technology', 'Fiat-Crypto European Benchmark', 'Euro-quoted Solana pair providing direct EUR exposure to high-throughput L1 liquidity.', 175.0, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'SOL-EUR', tvSymbol: 'BINANCE:SOLEUR', currencySymbol: '€', priceDecimals: 2, annualDrift: 0.49, idioVol: 0.74, marketBeta: 1.35, baseVolumeM: 280.0 }),
  makeSeed('BTCGBP', 'Bitcoin / British Pound (BTC / GBP)', 'Technology', 'Fiat-Crypto UK Benchmark', 'Sterling-denominated Bitcoin market tracking UK institutional and retail liquidity.', 71200.0, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'BTC-GBP', tvSymbol: 'BINANCE:BTCGBP', currencySymbol: '£', priceDecimals: 2, annualDrift: 0.43, idioVol: 0.56, marketBeta: 1.12, baseVolumeM: 420.0 }),
  makeSeed('BTCINR', 'Bitcoin / Indian Rupee (BTC / INR)', 'Technology', 'Fiat-Crypto Indian Benchmark', 'Indian Rupee quoted Bitcoin spot benchmark tracking South Asian digital asset parity.', 7650000.0, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'BTC-INR', tvSymbol: 'CRYPTO:BTCINR', currencySymbol: '₹', priceDecimals: 0, annualDrift: 0.46, idioVol: 0.57, marketBeta: 1.14, baseVolumeM: 380.0 }),
  makeSeed('ETHINR', 'Ethereum / Indian Rupee (ETH / INR)', 'Technology', 'Fiat-Crypto Indian Benchmark', 'Indian Rupee quoted Ethereum spot pair reflecting INR digital asset pricing.', 256000.0, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'ETH-INR', tvSymbol: 'CRYPTO:ETHINR', currencySymbol: '₹', priceDecimals: 0, annualDrift: 0.35, idioVol: 0.63, marketBeta: 1.22, baseVolumeM: 195.0 }),
  makeSeed('XRPBTC', 'XRP / Bitcoin (XRP / BTC)', 'Financials', 'Crypto Cross Pair', 'Relative-strength crypto ratio measuring XRP settlement demand against Bitcoin.', 0.000024, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'XRP-BTC', tvSymbol: 'BINANCE:XRPBTC', currencySymbol: '', priceDecimals: 6, annualDrift: 0.08, idioVol: 0.56, marketBeta: 0.44, baseVolumeM: 210.0 }),
  makeSeed('BNBBTC', 'BNB / Bitcoin (BNB / BTC)', 'Technology', 'Crypto Cross Pair', 'Exchange ecosystem relative-value cross measuring BNB performance versus Bitcoin.', 0.0072, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'BNB-BTC', tvSymbol: 'BINANCE:BNBBTC', currencySymbol: '', priceDecimals: 6, annualDrift: -0.02, idioVol: 0.34, marketBeta: 0.38, baseVolumeM: 175.0 }),
  makeSeed('ADABTC', 'Cardano / Bitcoin (ADA / BTC)', 'Technology', 'Crypto Cross Pair', 'Altcoin rotation ratio tracking Cardano relative momentum versus Bitcoin.', 0.0000095, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'ADA-BTC', tvSymbol: 'BINANCE:ADABTC', currencySymbol: '', priceDecimals: 6, annualDrift: -0.04, idioVol: 0.52, marketBeta: 0.48, baseVolumeM: 115.0 }),
  makeSeed('DOGEBTC', 'Dogecoin / Bitcoin (DOGE / BTC)', 'Consumer', 'Crypto Cross Pair', 'High-beta retail sentiment ratio measuring Dogecoin strength versus Bitcoin.', 0.0000032, 0, 0, { assetClass: 'Crypto', yahooSymbol: 'DOGE-BTC', tvSymbol: 'BINANCE:DOGEBTC', currencySymbol: '', priceDecimals: 6, annualDrift: 0.04, idioVol: 0.68, marketBeta: 0.52, baseVolumeM: 145.0 }),

  // ================= FOREX & CURRENCIES (ALL MAJOR, MINOR & KEY EM PAIRS) =================
  {
    ticker: 'EURUSD',
    assetClass: 'Forex',
    yahooSymbol: 'EURUSD=X',
    tvSymbol: 'FX:EURUSD',
    currencySymbol: '',
    priceDecimals: 4,
    name: 'Euro / US Dollar',
    sector: 'Financials',
    industry: 'G10 Major Forex Pair',
    description: 'World’s most liquid foreign exchange currency pair tracking Eurozone vs U.S. monetary policy spreads.',
    startPrice: 1.0785,
    annualDrift: -0.02,
    idioVol: 0.075,
    marketBeta: 0.12,
    sectorBeta: 0.05,
    baseVolumeM: 420.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  {
    ticker: 'GBPUSD',
    assetClass: 'Forex',
    yahooSymbol: 'GBPUSD=X',
    tvSymbol: 'FX:GBPUSD',
    currencySymbol: '',
    priceDecimals: 4,
    name: 'British Pound / US Dollar',
    sector: 'Financials',
    industry: 'G10 Major Forex Pair',
    description: 'Major G10 currency cross tracking Bank of England vs Federal Reserve yield differentials.',
    startPrice: 1.264,
    annualDrift: 0.01,
    idioVol: 0.082,
    marketBeta: 0.15,
    sectorBeta: 0.05,
    baseVolumeM: 290.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  {
    ticker: 'USDJPY',
    assetClass: 'Forex',
    yahooSymbol: 'USDJPY=X',
    tvSymbol: 'FX:USDJPY',
    currencySymbol: '¥',
    priceDecimals: 2,
    name: 'US Dollar / Japanese Yen',
    sector: 'Financials',
    industry: 'G10 Major Forex Pair',
    description: 'Primary Asian macro currency cross sensitive to U.S. Treasury yields and Bank of Japan policy.',
    startPrice: 149.8,
    annualDrift: 0.03,
    idioVol: 0.098,
    marketBeta: 0.18,
    sectorBeta: 0.06,
    baseVolumeM: 360.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  {
    ticker: 'USDINR',
    assetClass: 'Forex',
    yahooSymbol: 'USDINR=X',
    tvSymbol: 'FX_IDC:USDINR',
    currencySymbol: '₹',
    priceDecimals: 2,
    name: 'US Dollar / Indian Rupee',
    sector: 'Financials',
    industry: 'EM / Indian Currency Cross',
    description: 'Key emerging-market currency benchmark monitored by RBI, FII desks, and NSE currency futures traders.',
    startPrice: 83.25,
    annualDrift: 0.018,
    idioVol: 0.035,
    marketBeta: -0.04,
    sectorBeta: 0.02,
    baseVolumeM: 145.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  makeSeed('AUDUSD', 'Australian Dollar / US Dollar', 'Financials', 'G10 Major Forex Pair', 'Commodity-linked G10 currency sensitive to RBA rates, iron ore, and APAC growth.', 0.662, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDUSD=X', tvSymbol: 'FX:AUDUSD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.095, marketBeta: 0.25, sectorBeta: 0.08, baseVolumeM: 185.0 }),
  makeSeed('USDCAD', 'US Dollar / Canadian Dollar', 'Financials', 'G10 Major Forex Pair', 'North American FX pair closely correlated with WTI crude oil and BoC/Fed rate spreads.', 1.365, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCAD=X', tvSymbol: 'FX:USDCAD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.072, marketBeta: -0.15, sectorBeta: 0.05, baseVolumeM: 170.0 }),
  makeSeed('USDCHF', 'US Dollar / Swiss Franc', 'Financials', 'G10 Major Forex Pair', 'Safe-haven European FX pair reflecting SNB policy and global risk sentiment.', 0.884, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCHF=X', tvSymbol: 'FX:USDCHF', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.078, marketBeta: 0.05, sectorBeta: 0.04, baseVolumeM: 132.0 }),
  makeSeed('NZDUSD', 'New Zealand Dollar / US Dollar', 'Financials', 'G10 Major Forex Pair', 'APAC high-beta commodity currency benchmark sensitive to RBNZ policy and global dairy/agri trade.', 0.608, 0, 0, { assetClass: 'Forex', yahooSymbol: 'NZDUSD=X', tvSymbol: 'FX:NZDUSD', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.098, marketBeta: 0.22, sectorBeta: 0.06, baseVolumeM: 95.0 }),
  makeSeed('EURGBP', 'Euro / British Pound', 'Financials', 'G10 Cross Forex Pair', 'Primary European FX cross measuring ECB vs Bank of England monetary divergence.', 0.854, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURGBP=X', tvSymbol: 'FX:EURGBP', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.058, marketBeta: 0.02, sectorBeta: 0.03, baseVolumeM: 112.0 }),
  makeSeed('EURJPY', 'Euro / Japanese Yen', 'Financials', 'G10 Carry Cross Pair', 'High-beta carry cross sensitive to European yields and BoJ currency intervention levels.', 164.5, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURJPY=X', tvSymbol: 'FX:EURJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.105, marketBeta: 0.24, sectorBeta: 0.07, baseVolumeM: 148.0 }),
  makeSeed('EURCHF', 'Euro / Swiss Franc', 'Financials', 'G10 Cross Forex Pair', 'Classic European risk-on / safe-haven barometer pairing the Euro with the Swiss Franc.', 0.962, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURCHF=X', tvSymbol: 'FX:EURCHF', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.054, marketBeta: 0.1, baseVolumeM: 94.0 }),
  makeSeed('EURAUD', 'Euro / Australian Dollar', 'Financials', 'G10 Cross Forex Pair', 'European-APAC rate differential cross blending ECB policy with Australian commodity beta.', 1.645, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURAUD=X', tvSymbol: 'FX:EURAUD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.088, marketBeta: -0.14, baseVolumeM: 88.0 }),
  makeSeed('EURCAD', 'Euro / Canadian Dollar', 'Financials', 'G10 Cross Forex Pair', 'Cross rate contrasting Eurozone macro flows against North American oil-linked CAD.', 1.478, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURCAD=X', tvSymbol: 'FX:EURCAD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.076, marketBeta: -0.05, baseVolumeM: 76.0 }),
  makeSeed('EURNZD', 'Euro / New Zealand Dollar', 'Financials', 'G10 Cross Forex Pair', 'Wide-range G10 cross pair pairing Euro liquidity with high-beta New Zealand Dollar.', 1.785, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURNZD=X', tvSymbol: 'FX:EURNZD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.098, marketBeta: -0.16, baseVolumeM: 64.0 }),
  makeSeed('GBPJPY', 'British Pound / Japanese Yen', 'Financials', 'G10 Carry Cross Pair', 'High-volatility London/Tokyo institutional carry cross favored by momentum FX traders.', 192.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPJPY=X', tvSymbol: 'FX:GBPJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.03, idioVol: 0.118, marketBeta: 0.28, baseVolumeM: 162.0 }),
  makeSeed('GBPCHF', 'British Pound / Swiss Franc', 'Financials', 'G10 Cross Forex Pair', 'European yield spread pair matching UK BoE rates against Swiss safe-haven flows.', 1.125, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPCHF=X', tvSymbol: 'FX:GBPCHF', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.086, marketBeta: 0.12, baseVolumeM: 74.0 }),
  makeSeed('GBPAUD', 'British Pound / Australian Dollar', 'Financials', 'G10 Cross Forex Pair', 'Volatile G10 cross sensitive to UK services PMI and Australian metals demand.', 1.918, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPAUD=X', tvSymbol: 'FX:GBPAUD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.096, marketBeta: -0.12, baseVolumeM: 82.0 }),
  makeSeed('GBPCAD', 'British Pound / Canadian Dollar', 'Financials', 'G10 Cross Forex Pair', 'Cross contrasting Sterling rate expectations with Canadian energy-backed flows.', 1.732, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPCAD=X', tvSymbol: 'FX:GBPCAD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.084, marketBeta: -0.04, baseVolumeM: 68.0 }),
  makeSeed('GBPNZD', 'British Pound / New Zealand Dollar', 'Financials', 'G10 Cross Forex Pair', 'High-ADR Sterling-Kiwi cross driven by BoE vs RBNZ rate path divergence.', 2.085, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPNZD=X', tvSymbol: 'FX:GBPNZD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.108, marketBeta: -0.14, baseVolumeM: 58.0 }),
  makeSeed('AUDJPY', 'Australian Dollar / Japanese Yen', 'Financials', 'G10 Carry Cross Pair', 'Classic global risk-appetite bellwether linking APAC commodities with Yen funding.', 99.8, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDJPY=X', tvSymbol: 'FX:AUDJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.115, marketBeta: 0.36, baseVolumeM: 138.0 }),
  makeSeed('AUDCHF', 'Australian Dollar / Swiss Franc', 'Financials', 'G10 Cross Forex Pair', 'Risk-sensitive APAC/European cross matching AUD carry against CHF haven demand.', 0.584, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDCHF=X', tvSymbol: 'FX:AUDCHF', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.094, marketBeta: 0.28, baseVolumeM: 56.0 }),
  makeSeed('AUDCAD', 'Australian Dollar / Canadian Dollar', 'Financials', 'G10 Commodity Cross', 'Dual-commodity FX cross balancing Australian metals against Canadian crude oil.', 0.902, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDCAD=X', tvSymbol: 'FX:AUDCAD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.068, marketBeta: 0.12, baseVolumeM: 71.0 }),
  makeSeed('AUDNZD', 'Australian Dollar / New Zealand Dollar', 'Financials', 'Oceania Cross Pair', 'Tight-correlation Oceania cross shaped by RBA vs RBNZ monetary policy.', 1.092, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDNZD=X', tvSymbol: 'FX:AUDNZD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.052, marketBeta: 0.06, baseVolumeM: 66.0 }),
  makeSeed('CADJPY', 'Canadian Dollar / Japanese Yen', 'Financials', 'G10 Carry Cross Pair', 'Oil-leveraged carry pair contrasting Bank of Canada yields with Japanese Yen.', 110.2, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CADJPY=X', tvSymbol: 'FX:CADJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.104, marketBeta: 0.28, baseVolumeM: 84.0 }),
  makeSeed('CADCHF', 'Canadian Dollar / Swiss Franc', 'Financials', 'G10 Cross Forex Pair', 'North American energy currency paired against European Swiss Franc haven.', 0.648, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CADCHF=X', tvSymbol: 'FX:CADCHF', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.078, marketBeta: 0.14, baseVolumeM: 49.0 }),
  makeSeed('CHFJPY', 'Swiss Franc / Japanese Yen', 'Financials', 'G10 Safe-Haven Cross', 'Low-yielding dual safe-haven cross comparing SNB and Bank of Japan monetary policy.', 170.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CHFJPY=X', tvSymbol: 'FX:CHFJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.088, marketBeta: 0.08, baseVolumeM: 78.0 }),
  makeSeed('NZDJPY', 'New Zealand Dollar / Japanese Yen', 'Financials', 'G10 Carry Cross Pair', 'High-yielding Pacific carry cross popular during global equity risk-on cycles.', 91.2, 0, 0, { assetClass: 'Forex', yahooSymbol: 'NZDJPY=X', tvSymbol: 'FX:NZDJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.01, idioVol: 0.114, marketBeta: 0.34, baseVolumeM: 72.0 }),
  makeSeed('NZDCHF', 'New Zealand Dollar / Swiss Franc', 'Financials', 'G10 Cross Forex Pair', 'Kiwi-Franc carry barometer tracking global agricultural terms of trade vs haven flows.', 0.534, 0, 0, { assetClass: 'Forex', yahooSymbol: 'NZDCHF=X', tvSymbol: 'FX:NZDCHF', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.095, marketBeta: 0.24, baseVolumeM: 42.0 }),
  makeSeed('NZDCAD', 'New Zealand Dollar / Canadian Dollar', 'Financials', 'G10 Commodity Cross', 'Commodity cross comparing New Zealand soft exports with Canadian energy/manufacturing.', 0.828, 0, 0, { assetClass: 'Forex', yahooSymbol: 'NZDCAD=X', tvSymbol: 'FX:NZDCAD', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.076, marketBeta: 0.1, baseVolumeM: 48.0 }),
  makeSeed('EURINR', 'Euro / Indian Rupee', 'Financials', 'Indian FX Cross', 'NSE/RBI monitored European-Indian trade currency pair.', 90.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURINR=X', tvSymbol: 'FX_IDC:EURINR', currencySymbol: '₹', priceDecimals: 2, annualDrift: 0.01, idioVol: 0.068, marketBeta: 0.08, baseVolumeM: 68.0 }),
  makeSeed('GBPINR', 'British Pound / Indian Rupee', 'Financials', 'Indian FX Cross', 'NSE-traded Sterling-Rupee cross driven by UK-India corridor trade and BoE/RBI spreads.', 106.2, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPINR=X', tvSymbol: 'FX_IDC:GBPINR', currencySymbol: '₹', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.076, marketBeta: 0.1, baseVolumeM: 61.0 }),
  makeSeed('JPYINR', 'Japanese Yen / Indian Rupee', 'Financials', 'Asian FX Cross', 'Asian currency cross reflecting Yen carry dynamics relative to Indian Rupee stability.', 0.556, 0, 0, { assetClass: 'Forex', yahooSymbol: 'JPYINR=X', tvSymbol: 'FX_IDC:JPYINR', currencySymbol: '₹', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.085, marketBeta: -0.14, baseVolumeM: 44.0 }),
  makeSeed('USDSGD', 'US Dollar / Singapore Dollar', 'Financials', 'APAC FX Hub Pair', 'Southeast Asian financial hub currency pair managed via MAS nominal effective exchange band.', 1.345, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDSGD=X', tvSymbol: 'FX:USDSGD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.048, marketBeta: -0.08, baseVolumeM: 118.0 }),
  makeSeed('USDHKD', 'US Dollar / Hong Kong Dollar', 'Financials', 'Linked Asian FX Pair', 'HKMA currency-board linked pair operating inside the 7.75–7.85 convertibility band.', 7.81, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDHKD=X', tvSymbol: 'FX:USDHKD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.012, marketBeta: 0.01, baseVolumeM: 105.0 }),
  makeSeed('USDCNH', 'US Dollar / Offshore Chinese Yuan', 'Financials', 'EM Asian Macro Pair', 'Offshore Renminbi benchmark reflecting China trade flows, PBoC fixing, and global EM risk.', 7.24, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCNH=X', tvSymbol: 'FX:USDCNH', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.046, marketBeta: -0.12, baseVolumeM: 196.0 }),
  makeSeed('USDMXN', 'US Dollar / Mexican Peso', 'Financials', 'High-Carry EM FX Pair', 'Most liquid Latin American currency cross driven by Banxico carry and US nearshoring.', 18.45, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDMXN=X', tvSymbol: 'FX:USDMXN', currencySymbol: '', priceDecimals: 4, annualDrift: 0.04, idioVol: 0.135, marketBeta: -0.24, baseVolumeM: 152.0 }),
  makeSeed('USDZAR', 'US Dollar / South African Rand', 'Financials', 'High-Beta EM Commodity FX', 'Precious-metals sensitive emerging market pair offering high intraday volatility.', 18.25, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDZAR=X', tvSymbol: 'FX:USDZAR', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.155, marketBeta: -0.26, baseVolumeM: 88.0 }),
  // ---- Europe & Nordics FX Crosses ----
  makeSeed('EURNOK', 'Euro / Norwegian Krone', 'Financials', 'Nordic G10 FX Cross', 'European energy-sensitive cross pairing Eurozone rates against oil-linked Norwegian Krone.', 11.45, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURNOK=X', tvSymbol: 'FX:EURNOK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.088, marketBeta: -0.14, baseVolumeM: 76.0 }),
  makeSeed('EURSEK', 'Euro / Swedish Krona', 'Financials', 'Nordic G10 FX Cross', 'Scandinavian industrial macro pair reflecting Riksbank vs ECB yield divergence.', 11.25, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURSEK=X', tvSymbol: 'FX:EURSEK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.082, marketBeta: -0.12, baseVolumeM: 84.0 }),
  makeSeed('EURPLN', 'Euro / Polish Zloty', 'Financials', 'Central European FX Cross', 'Benchmark Central & Eastern European cross driven by NBP rates and EU industrial capital.', 4.28, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURPLN=X', tvSymbol: 'FX:EURPLN', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.072, marketBeta: -0.1, baseVolumeM: 72.0 }),
  makeSeed('EURTRY', 'Euro / Turkish Lira', 'Financials', 'EM European FX Cross', 'High-yield EMEA currency cross tracking CBRT policy spreads and Eurozone trade.', 36.2, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURTRY=X', tvSymbol: 'FX:EURTRY', currencySymbol: '', priceDecimals: 4, annualDrift: 0.14, idioVol: 0.135, marketBeta: -0.08, baseVolumeM: 64.0 }),
  makeSeed('EURHUF', 'Euro / Hungarian Forint', 'Financials', 'Central European FX Cross', 'CEE carry cross reflecting Hungarian central bank rate cycles against Euro liquidity.', 398.5, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURHUF=X', tvSymbol: 'FX:EURHUF', currencySymbol: '', priceDecimals: 2, annualDrift: 0.03, idioVol: 0.094, marketBeta: -0.15, baseVolumeM: 58.0 }),
  makeSeed('EURCZK', 'Euro / Czech Koruna', 'Financials', 'Central European FX Cross', 'Low-volatility Central European industrial pair tracked across CNB and ECB cycles.', 25.15, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURCZK=X', tvSymbol: 'FX:EURCZK', currencySymbol: '', priceDecimals: 3, annualDrift: 0.0, idioVol: 0.052, marketBeta: -0.08, baseVolumeM: 54.0 }),
  makeSeed('EURDKK', 'Euro / Danish Krone', 'Financials', 'ERM II Pegged European FX', 'Narrow-band ERM II pegged pair tracking Danmarks Nationalbank FX reserve intervention.', 7.458, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURDKK=X', tvSymbol: 'FX:EURDKK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.008, marketBeta: 0.0, baseVolumeM: 61.0 }),
  makeSeed('USDNOK', 'US Dollar / Norwegian Krone', 'Financials', 'Nordic G10 FX Pair', 'High-beta North Sea crude and Fed-Norges Bank rate differential pair.', 10.75, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDNOK=X', tvSymbol: 'FX:USDNOK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.118, marketBeta: -0.22, baseVolumeM: 79.0 }),
  makeSeed('USDSEK', 'US Dollar / Swedish Krona', 'Financials', 'Nordic G10 FX Pair', 'Scandinavian manufacturing and global risk-sentiment currency pair.', 10.55, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDSEK=X', tvSymbol: 'FX:USDSEK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.112, marketBeta: -0.2, baseVolumeM: 86.0 }),
  makeSeed('USDDKK', 'US Dollar / Danish Krone', 'Financials', 'European G10 FX Pair', 'European Dollar cross tightly linked to EURUSD via Denmark’s ERM II currency peg.', 6.95, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDDKK=X', tvSymbol: 'FX:USDDKK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.075, marketBeta: -0.12, baseVolumeM: 48.0 }),
  makeSeed('USDPLN', 'US Dollar / Polish Zloty', 'Financials', 'Central European FX Pair', 'Dollar-Zloty emerging European macro pair sensitive to DXY swings and EU fiscal flows.', 3.98, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDPLN=X', tvSymbol: 'FX:USDPLN', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.108, marketBeta: -0.18, baseVolumeM: 66.0 }),
  makeSeed('USDHUF', 'US Dollar / Hungarian Forint', 'Financials', 'Central European FX Pair', 'High-beta Central European Dollar pair reflecting regional inflation and USD liquidity.', 372.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDHUF=X', tvSymbol: 'FX:USDHUF', currencySymbol: '', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.128, marketBeta: -0.22, baseVolumeM: 52.0 }),
  makeSeed('USDCZK', 'US Dollar / Czech Koruna', 'Financials', 'Central European FX Pair', 'Dollar-Koruna pair balancing CNB policy independence with European manufacturing cycles.', 23.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCZK=X', tvSymbol: 'FX:USDCZK', currencySymbol: '', priceDecimals: 3, annualDrift: 0.01, idioVol: 0.095, marketBeta: -0.16, baseVolumeM: 45.0 }),
  makeSeed('USDTRY', 'US Dollar / Turkish Lira', 'Financials', 'EM High-Yield FX Pair', 'Closely watched EMEA carry pair pairing USD against high-nominal-yield Turkish Lira.', 34.1, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDTRY=X', tvSymbol: 'FX:USDTRY', currencySymbol: '', priceDecimals: 4, annualDrift: 0.16, idioVol: 0.125, marketBeta: -0.05, baseVolumeM: 92.0 }),
  makeSeed('CHFNOK', 'Swiss Franc / Norwegian Krone', 'Financials', 'European Cross Pair', 'Safe-haven Swiss Franc contrasted with energy-linked Norwegian Krone.', 12.15, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CHFNOK=X', tvSymbol: 'FX:CHFNOK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.096, marketBeta: -0.16, baseVolumeM: 34.0 }),
  makeSeed('CHFSEK', 'Swiss Franc / Swedish Krona', 'Financials', 'European Cross Pair', 'Low-yield haven Franc cross versus Scandinavian industrial Krona.', 11.95, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CHFSEK=X', tvSymbol: 'FX:CHFSEK', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.092, marketBeta: -0.15, baseVolumeM: 38.0 }),
  makeSeed('NOKSEK', 'Norwegian Krone / Swedish Krona', 'Financials', 'Scandinavian Cross Pair', 'Pure Scandinavian spread trading Norwegian oil terms of trade vs Swedish manufacturing.', 0.985, 0, 0, { assetClass: 'Forex', yahooSymbol: 'NOKSEK=X', tvSymbol: 'FX:NOKSEK', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.068, marketBeta: 0.04, baseVolumeM: 44.0 }),
  makeSeed('GBPZAR', 'British Pound / South African Rand', 'Financials', 'EM High-ADR Cross', 'Wide-range London/Johannesburg cross blending UK yields with South African commodities.', 23.1, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPZAR=X', tvSymbol: 'FX:GBPZAR', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.152, marketBeta: -0.2, baseVolumeM: 49.0 }),
  makeSeed('EURZAR', 'Euro / South African Rand', 'Financials', 'EM High-ADR Cross', 'Euro-Rand commodity carry cross favored for breakout volatility strategies.', 19.65, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURZAR=X', tvSymbol: 'FX:EURZAR', currencySymbol: '', priceDecimals: 4, annualDrift: 0.02, idioVol: 0.146, marketBeta: -0.21, baseVolumeM: 52.0 }),
  // ---- APAC & ASEAN FX Pairs ----
  makeSeed('USDKRW', 'US Dollar / South Korean Won', 'Financials', 'Asian Semiconductor FX Pair', 'Export-sensitive Northeast Asian currency closely aligned with KOSPI tech and semiconductor cycles.', 1385.0, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDKRW=X', tvSymbol: 'FX_IDC:USDKRW', currencySymbol: '₩', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.078, marketBeta: -0.18, baseVolumeM: 128.0 }),
  makeSeed('USDTWD', 'US Dollar / New Taiwan Dollar', 'Financials', 'Asian Tech Supply-Chain FX', 'Taiwan semiconductor capital-flow currency barometer monitored across APAC equity desks.', 32.15, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDTWD=X', tvSymbol: 'FX_IDC:USDTWD', currencySymbol: '', priceDecimals: 3, annualDrift: 0.01, idioVol: 0.052, marketBeta: -0.12, baseVolumeM: 88.0 }),
  makeSeed('USDTHB', 'US Dollar / Thai Baht', 'Financials', 'ASEAN FX Pair', 'Southeast Asian tourism and gold-linked currency managed against Bank of Thailand policy.', 34.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDTHB=X', tvSymbol: 'FX:USDTHB', currencySymbol: '฿', priceDecimals: 3, annualDrift: 0.0, idioVol: 0.076, marketBeta: -0.12, baseVolumeM: 74.0 }),
  makeSeed('USDIDR', 'US Dollar / Indonesian Rupiah', 'Financials', 'ASEAN Commodity FX Pair', 'Resource-rich ASEAN currency sensitive to Bank Indonesia rates and coal/nickel exports.', 15850.0, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDIDR=X', tvSymbol: 'FX_IDC:USDIDR', currencySymbol: '', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.068, marketBeta: -0.14, baseVolumeM: 82.0 }),
  makeSeed('USDMYR', 'US Dollar / Malaysian Ringgit', 'Financials', 'ASEAN FX Pair', 'Southeast Asian electronics and energy trade currency linked to BNM policy.', 4.42, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDMYR=X', tvSymbol: 'FX_IDC:USDMYR', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.058, marketBeta: -0.1, baseVolumeM: 69.0 }),
  makeSeed('USDPHP', 'US Dollar / Philippine Peso', 'Financials', 'ASEAN FX Pair', 'BPO and remittance-driven Southeast Asian currency tracking BSP policy and oil imports.', 57.8, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDPHP=X', tvSymbol: 'FX_IDC:USDPHP', currencySymbol: '₱', priceDecimals: 3, annualDrift: 0.01, idioVol: 0.056, marketBeta: -0.09, baseVolumeM: 62.0 }),
  makeSeed('USDCNY', 'US Dollar / Onshore Chinese Yuan', 'Financials', 'Onshore Chinese Macro FX', 'Onshore Renminbi daily PBoC reference rate benchmark tracking China domestic capital flows.', 7.22, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCNY=X', tvSymbol: 'FX_IDC:USDCNY', currencySymbol: '¥', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.036, marketBeta: -0.08, baseVolumeM: 165.0 }),
  makeSeed('AUDSGD', 'Australian Dollar / Singapore Dollar', 'Financials', 'APAC Cross Pair', 'APAC financial-hub cross balancing Australian commodity beta with MAS Singapore Dollar.', 0.885, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDSGD=X', tvSymbol: 'FX:AUDSGD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.068, marketBeta: 0.18, baseVolumeM: 52.0 }),
  makeSeed('EURSGD', 'Euro / Singapore Dollar', 'Financials', 'Euro-APAC Cross Pair', 'Institutional Euro-Singapore Dollar trade and wealth-management currency cross.', 1.445, 0, 0, { assetClass: 'Forex', yahooSymbol: 'EURSGD=X', tvSymbol: 'FX:EURSGD', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.056, marketBeta: 0.04, baseVolumeM: 58.0 }),
  makeSeed('GBPSGD', 'British Pound / Singapore Dollar', 'Financials', 'UK-APAC Cross Pair', 'London-Singapore interbank FX cross blending Sterling yields with ASEAN hub stability.', 1.702, 0, 0, { assetClass: 'Forex', yahooSymbol: 'GBPSGD=X', tvSymbol: 'FX:GBPSGD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.064, marketBeta: 0.08, baseVolumeM: 55.0 }),
  makeSeed('CHFSGD', 'Swiss Franc / Singapore Dollar', 'Financials', 'Dual Wealth-Hub Cross', 'Cross pairing Europe’s premier safe-haven Franc with Asia’s wealth hub Singapore Dollar.', 1.518, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CHFSGD=X', tvSymbol: 'FX:CHFSGD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.054, marketBeta: -0.02, baseVolumeM: 42.0 }),
  makeSeed('NZDSGD', 'New Zealand Dollar / Singapore Dollar', 'Financials', 'APAC Cross Pair', 'Oceania-ASEAN cross balancing New Zealand rates with Singapore’s NEER basket.', 0.812, 0, 0, { assetClass: 'Forex', yahooSymbol: 'NZDSGD=X', tvSymbol: 'FX:NZDSGD', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.072, marketBeta: 0.16, baseVolumeM: 36.0 }),
  makeSeed('CADSGD', 'Canadian Dollar / Singapore Dollar', 'Financials', 'G10-APAC Cross Pair', 'North American energy currency paired against Singapore’s managed Asian hub currency.', 0.968, 0, 0, { assetClass: 'Forex', yahooSymbol: 'CADSGD=X', tvSymbol: 'FX:CADSGD', currencySymbol: '', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.056, marketBeta: 0.08, baseVolumeM: 39.0 }),
  makeSeed('SGDCNH', 'Singapore Dollar / Offshore Yuan', 'Financials', 'Asian Regional Cross', 'Pure Asian regional FX spread pairing Singapore Dollar strength against Offshore CNH.', 5.38, 0, 0, { assetClass: 'Forex', yahooSymbol: 'SGDCNH=X', tvSymbol: 'FX_IDC:SGDCNH', currencySymbol: '', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.032, marketBeta: -0.04, baseVolumeM: 48.0 }),
  makeSeed('SGDJPY', 'Singapore Dollar / Japanese Yen', 'Financials', 'Asian Carry Cross', 'Clean APAC yield spread comparing MAS policy stability with Bank of Japan Yen.', 112.4, 0, 0, { assetClass: 'Forex', yahooSymbol: 'SGDJPY=X', tvSymbol: 'FX:SGDJPY', currencySymbol: '¥', priceDecimals: 2, annualDrift: 0.03, idioVol: 0.084, marketBeta: 0.16, baseVolumeM: 64.0 }),
  makeSeed('AUDHKD', 'Australian Dollar / Hong Kong Dollar', 'Financials', 'APAC Trade Cross', 'Australian resource currency measured against Hong Kong’s USD-pegged financial hub.', 5.14, 0, 0, { assetClass: 'Forex', yahooSymbol: 'AUDHKD=X', tvSymbol: 'FX:AUDHKD', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.094, marketBeta: 0.24, baseVolumeM: 46.0 }),
  // ---- Middle East & LATAM FX Pairs ----
  makeSeed('USDAED', 'US Dollar / UAE Dirham', 'Financials', 'MENA Pegged FX Pair', 'UAE Central Bank hard-pegged Gulf reserve currency cross anchored at 3.6725.', 3.6725, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDAED=X', tvSymbol: 'FX_IDC:USDAED', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.004, marketBeta: 0.0, baseVolumeM: 68.0 }),
  makeSeed('USDSAR', 'US Dollar / Saudi Riyal', 'Financials', 'MENA Pegged FX Pair', 'Saudi Central Bank dollar-pegged energy sovereign currency cross anchored near 3.75.', 3.75, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDSAR=X', tvSymbol: 'FX_IDC:USDSAR', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.004, marketBeta: 0.0, baseVolumeM: 74.0 }),
  makeSeed('USDILS', 'US Dollar / Israeli New Shekel', 'Financials', 'MENA Tech Macro FX', 'Bank of Israel tech-export sensitive pair influenced by global Nasdaq beta and local rates.', 3.68, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDILS=X', tvSymbol: 'FX:USDILS', currencySymbol: '₪', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.098, marketBeta: -0.2, baseVolumeM: 58.0 }),
  makeSeed('USDQAR', 'US Dollar / Qatari Riyal', 'Financials', 'MENA Pegged FX Pair', 'LNG-exporting Gulf dollar-pegged sovereign currency benchmark.', 3.64, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDQAR=X', tvSymbol: 'FX_IDC:USDQAR', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.004, marketBeta: 0.0, baseVolumeM: 42.0 }),
  makeSeed('USDBRL', 'US Dollar / Brazilian Real', 'Financials', 'LATAM High-Carry FX', 'South America’s most liquid currency pair driven by Selic carry and iron/agri exports.', 5.75, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDBRL=X', tvSymbol: 'FX:USDBRL', currencySymbol: 'R$', priceDecimals: 4, annualDrift: 0.04, idioVol: 0.148, marketBeta: -0.22, baseVolumeM: 138.0 }),
  makeSeed('USDCLP', 'US Dollar / Chilean Peso', 'Financials', 'LATAM Copper FX Pair', 'Andean industrial commodity pair tightly correlated with global copper prices.', 955.0, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCLP=X', tvSymbol: 'FX:USDCLP', currencySymbol: '', priceDecimals: 2, annualDrift: 0.02, idioVol: 0.132, marketBeta: -0.24, baseVolumeM: 64.0 }),
  makeSeed('USDCOP', 'US Dollar / Colombian Peso', 'Financials', 'LATAM Energy FX Pair', 'Crude-linked Andean currency cross sensitive to BanRep rate policy and oil prices.', 4280.0, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDCOP=X', tvSymbol: 'FX:USDCOP', currencySymbol: '', priceDecimals: 2, annualDrift: 0.03, idioVol: 0.138, marketBeta: -0.2, baseVolumeM: 54.0 }),
  makeSeed('USDPEN', 'US Dollar / Peruvian Sol', 'Financials', 'LATAM Precious-Metals FX', 'Low-volatility Andean currency backed by gold/copper reserves and active BCRP management.', 3.74, 0, 0, { assetClass: 'Forex', yahooSymbol: 'USDPEN=X', tvSymbol: 'FX_IDC:USDPEN', currencySymbol: '', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.045, marketBeta: -0.06, baseVolumeM: 46.0 }),

  // ================= FUTURES & COMMODITIES =================
  {
    ticker: 'ES1!',
    assetClass: 'Futures',
    yahooSymbol: 'ES=F',
    tvSymbol: 'CME_MINI:ES1!',
    currencySymbol: '$',
    priceDecimals: 2,
    name: 'E-Mini S&P 500 Futures',
    sector: 'Financials',
    industry: 'CME Equity Index Futures',
    description: 'Benchmark CME E-Mini S&P 500 futures contract used globally by futures prop firms and macro desks.',
    startPrice: 5255.0,
    annualDrift: 0.14,
    idioVol: 0.15,
    marketBeta: 1.0,
    sectorBeta: 0.1,
    baseVolumeM: 1680.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  makeSeed('MES1!', 'Micro E-Mini S&P 500 Futures', 'Financials', 'CME Micro Index Futures', '1/10th size CME Micro E-Mini S&P 500 futures contract widely traded on Tradovate, Apex, and Topstep.', 5255.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'MES=F', tvSymbol: 'CME_MINI:MES1!', annualDrift: 0.14, idioVol: 0.15, marketBeta: 1.0, sectorBeta: 0.1, baseVolumeM: 940.0 }),
  makeSeed('NQ1!', 'E-Mini Nasdaq-100 Futures', 'Technology', 'CME Tech Index Futures', 'High-beta CME Nasdaq-100 futures benchmark favored by intraday tech momentum traders.', 18450.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'NQ=F', tvSymbol: 'CME_MINI:NQ1!', annualDrift: 0.21, idioVol: 0.2, marketBeta: 1.28, sectorBeta: 0.55, baseVolumeM: 920.0 }),
  makeSeed('MNQ1!', 'Micro E-Mini Nasdaq-100 Futures', 'Technology', 'CME Micro Index Futures', '1/10th size CME Micro E-Mini Nasdaq-100 contract offering granular position sizing for Nasdaq futures traders.', 18450.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'MNQ=F', tvSymbol: 'CME_MINI:MNQ1!', annualDrift: 0.21, idioVol: 0.2, marketBeta: 1.28, sectorBeta: 0.55, baseVolumeM: 1120.0 }),
  makeSeed('YM1!', 'E-Mini Dow Jones Futures', 'Industrials', 'CBOT Blue-Chip Index Futures', 'Dow 30 blue-chip equity index futures tracking U.S. industrial and financial leaders.', 39420.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'YM=F', tvSymbol: 'CBOT_MINI:YM1!', annualDrift: 0.12, idioVol: 0.13, marketBeta: 0.88, sectorBeta: 0.35, baseVolumeM: 310.0 }),
  makeSeed('MYM1!', 'Micro E-Mini Dow Futures', 'Industrials', 'CBOT Micro Index Futures', '1/10th size CBOT Micro E-Mini Dow Jones Industrial Average futures contract.', 39420.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'MYM=F', tvSymbol: 'CBOT_MINI:MYM1!', annualDrift: 0.12, idioVol: 0.13, marketBeta: 0.88, sectorBeta: 0.35, baseVolumeM: 215.0 }),
  makeSeed('RTY1!', 'E-Mini Russell 2000 Futures', 'Financials', 'CME Small-Cap Index Futures', 'Benchmark CME small-cap equity index futures capturing U.S. domestic growth and regional banking.', 2085.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'RTY=F', tvSymbol: 'CME_MINI:RTY1!', annualDrift: 0.11, idioVol: 0.22, marketBeta: 1.18, sectorBeta: 0.32, baseVolumeM: 280.0 }),
  makeSeed('M2K1!', 'Micro E-Mini Russell 2000 Futures', 'Financials', 'CME Micro Index Futures', '1/10th size CME Micro E-Mini Russell 2000 small-cap futures contract.', 2085.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'M2K=F', tvSymbol: 'CME_MINI:M2K1!', annualDrift: 0.11, idioVol: 0.22, marketBeta: 1.18, sectorBeta: 0.32, baseVolumeM: 195.0 }),
  {
    ticker: 'GC1!',
    assetClass: 'Futures',
    yahooSymbol: 'GC=F',
    tvSymbol: 'COMEX:GC1!',
    currencySymbol: '$',
    priceDecimals: 2,
    name: 'Gold COMEX Futures',
    sector: 'Materials',
    industry: 'Precious Metals Futures',
    description: 'COMEX Gold futures contract serving as the global inflation hedge and safe-haven futures benchmark.',
    startPrice: 2380.0,
    annualDrift: 0.22,
    idioVol: 0.16,
    marketBeta: 0.12,
    sectorBeta: 0.08,
    baseVolumeM: 210.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  makeSeed('MGC1!', 'Micro Gold COMEX Futures', 'Materials', 'COMEX Micro Metals Futures', '10-troy-ounce Micro Gold futures contract offering tight risk control for precious metals strategies.', 2380.0, 0, 0, { assetClass: 'Futures', yahooSymbol: 'MGC=F', tvSymbol: 'COMEX:MGC1!', annualDrift: 0.22, idioVol: 0.16, marketBeta: 0.12, sectorBeta: 0.08, baseVolumeM: 145.0 }),
  makeSeed('SI1!', 'Silver COMEX Futures', 'Materials', 'Precious & Industrial Metals Futures', 'COMEX Silver futures bridging safe-haven monetary demand and solar/electronics industrial usage.', 28.4, 0, 0, { assetClass: 'Futures', yahooSymbol: 'SI=F', tvSymbol: 'COMEX:SI1!', priceDecimals: 3, annualDrift: 0.24, idioVol: 0.28, marketBeta: 0.25, sectorBeta: 0.2, baseVolumeM: 94.0 }),
  makeSeed('CL1!', 'WTI Crude Oil Futures', 'Energy', 'NYMEX Energy Futures', 'Benchmark U.S. West Texas Intermediate crude oil futures traded globally across energy desks.', 74.2, 0, 0, { assetClass: 'Futures', yahooSymbol: 'CL=F', tvSymbol: 'NYMEX:CL1!', annualDrift: 0.04, idioVol: 0.31, marketBeta: 0.35, sectorBeta: 0.72, baseVolumeM: 420.0 }),
  makeSeed('MCL1!', 'Micro WTI Crude Oil Futures', 'Energy', 'NYMEX Micro Energy Futures', '100-barrel Micro WTI Crude Oil futures contract traded across intraday energy desks.', 74.2, 0, 0, { assetClass: 'Futures', yahooSymbol: 'MCL=F', tvSymbol: 'NYMEX:MCL1!', annualDrift: 0.04, idioVol: 0.31, marketBeta: 0.35, sectorBeta: 0.72, baseVolumeM: 165.0 }),
  makeSeed('NG1!', 'Natural Gas Futures (NYMEX)', 'Energy', 'NYMEX Energy Futures', 'High-volatility Henry Hub natural gas futures driven by weather, LNG exports, and storage cycles.', 2.65, 0, 0, { assetClass: 'Futures', yahooSymbol: 'NG=F', tvSymbol: 'NYMEX:NG1!', priceDecimals: 3, annualDrift: 0.06, idioVol: 0.48, marketBeta: 0.22, sectorBeta: 0.42, baseVolumeM: 310.0 }),
  makeSeed('HG1!', 'Copper COMEX Futures', 'Materials', 'Industrial Metals Futures', 'Dr. Copper industrial bellwether tracking global manufacturing, EV grid buildout, and data centers.', 4.35, 0, 0, { assetClass: 'Futures', yahooSymbol: 'HG=F', tvSymbol: 'COMEX:HG1!', priceDecimals: 3, annualDrift: 0.12, idioVol: 0.24, marketBeta: 0.42, sectorBeta: 0.58, baseVolumeM: 118.0 }),
  {
    ticker: '6E1!',
    assetClass: 'Futures',
    yahooSymbol: '6E=F',
    tvSymbol: 'CME:6E1!',
    currencySymbol: '$',
    priceDecimals: 4,
    name: 'Euro FX Futures (CME)',
    sector: 'Financials',
    industry: 'Future Forex (CME Currency)',
    description: 'Regulated CME Euro FX currency futures contract traded across Topstep, Apex, and institutional desks.',
    startPrice: 1.081,
    annualDrift: -0.015,
    idioVol: 0.078,
    marketBeta: 0.14,
    sectorBeta: 0.05,
    baseVolumeM: 195.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  {
    ticker: '6J1!',
    assetClass: 'Futures',
    yahooSymbol: '6J=F',
    tvSymbol: 'CME:6J1!',
    currencySymbol: '$',
    priceDecimals: 4,
    name: 'Japanese Yen Futures (CME)',
    sector: 'Financials',
    industry: 'Future Forex (CME Currency)',
    description: 'CME Japanese Yen currency futures providing regulated leverage for macro FX futures strategies.',
    startPrice: 0.0067,
    annualDrift: -0.02,
    idioVol: 0.095,
    marketBeta: -0.1,
    sectorBeta: 0.04,
    baseVolumeM: 142.0,
    fundamentals: { marketCapB: 0, peRatio: 0, forwardPe: 0, roePct: 0, debtToEquity: 0, revenueGrowthPct: 0, profitMarginPct: 0, dividendYieldPct: 0, eps: 0 },
  },
  makeSeed('6B1!', 'British Pound Futures (CME)', 'Financials', 'Future Forex (CME Currency)', 'CME British Pound Sterling currency futures tracking Bank of England yields and UK macro flows.', 1.272, 0, 0, { assetClass: 'Futures', yahooSymbol: '6B=F', tvSymbol: 'CME:6B1!', priceDecimals: 4, annualDrift: 0.01, idioVol: 0.088, marketBeta: 0.16, sectorBeta: 0.05, baseVolumeM: 128.0 }),
  makeSeed('6A1!', 'Australian Dollar Futures (CME)', 'Financials', 'Future Forex (CME Currency)', 'CME Australian Dollar currency futures offering regulated exposure to APAC commodities and RBA rates.', 0.662, 0, 0, { assetClass: 'Futures', yahooSymbol: '6A=F', tvSymbol: 'CME:6A1!', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.098, marketBeta: 0.25, sectorBeta: 0.08, baseVolumeM: 104.0 }),
  makeSeed('6C1!', 'Canadian Dollar Futures (CME)', 'Financials', 'Future Forex (CME Currency)', 'CME Canadian Dollar futures correlated with crude oil and Bank of Canada rate policy.', 0.732, 0, 0, { assetClass: 'Futures', yahooSymbol: '6C=F', tvSymbol: 'CME:6C1!', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.072, marketBeta: 0.15, sectorBeta: 0.05, baseVolumeM: 92.0 }),
  makeSeed('6S1!', 'Swiss Franc Futures (CME)', 'Financials', 'Future Forex (CME Currency)', 'CME Swiss Franc currency futures tracking SNB policy and European safe-haven demand.', 1.132, 0, 0, { assetClass: 'Futures', yahooSymbol: '6S=F', tvSymbol: 'CME:6S1!', priceDecimals: 4, annualDrift: 0.0, idioVol: 0.078, marketBeta: -0.05, sectorBeta: 0.04, baseVolumeM: 74.0 }),
  makeSeed('6N1!', 'New Zealand Dollar Futures (CME)', 'Financials', 'Future Forex (CME Currency)', 'CME New Zealand Dollar futures providing regulated exposure to RBNZ rates and APAC commodities.', 0.592, 0, 0, { assetClass: 'Futures', yahooSymbol: '6N=F', tvSymbol: 'CME:6N1!', priceDecimals: 4, annualDrift: -0.01, idioVol: 0.098, marketBeta: 0.22, sectorBeta: 0.06, baseVolumeM: 68.0 }),
  makeSeed('ZN1!', '10-Year US Treasury Note Futures', 'Financials', 'CBOT Interest Rate Futures', 'Benchmark CBOT 10-Year Treasury Note futures driving global sovereign yield and duration hedging.', 110.25, 0, 0, { assetClass: 'Futures', yahooSymbol: 'ZN=F', tvSymbol: 'CBOT:ZN1!', priceDecimals: 3, annualDrift: 0.02, idioVol: 0.082, marketBeta: -0.22, sectorBeta: 0.04, baseVolumeM: 1450.0 }),
  makeSeed('ZB1!', '30-Year US Treasury Bond Futures', 'Financials', 'CBOT Interest Rate Futures', 'Long-duration CBOT 30-Year U.S. Treasury Bond futures sensitive to long-end inflation expectations.', 118.5, 0, 0, { assetClass: 'Futures', yahooSymbol: 'ZB=F', tvSymbol: 'CBOT:ZB1!', priceDecimals: 3, annualDrift: 0.01, idioVol: 0.135, marketBeta: -0.28, sectorBeta: 0.04, baseVolumeM: 420.0 }),
];

// Deterministic PRNG (Mulberry32) so server and tests remain consistent
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextGaussian(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function generateTradingDates(count: number, endDateStr: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${endDateStr}T12:00:00Z`);
  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return dates.reverse();
}

export function computeSma(closes: number[], index: number, window: number): number | null {
  if (index + 1 < window) return null;
  let sum = 0;
  for (let i = index - window + 1; i <= index; i++) {
    sum += closes[i];
  }
  return Number((sum / window).toFixed(4));
}

export function computeRollingVol(returns: number[], index: number, window: number): number | null {
  if (index < window) return null;
  const slice = returns.slice(index - window + 1, index + 1);
  const mean = slice.reduce((acc, r) => acc + r, 0) / slice.length;
  const variance =
    slice.reduce((acc, r) => acc + (r - mean) * (r - mean), 0) / Math.max(1, slice.length - 1);
  return Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(2));
}

export function computePearsonCorrelation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < n; i++) {
    sumA += a[i];
    sumB += b[i];
  }
  const meanA = sumA / n;
  const meanB = sumB / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  if (den === 0) return 0;
  return Number((num / den).toFixed(2));
}

export function computeSectorSummaries(equities: StockEquity[]): SectorSummary[] {
  return ALL_SECTORS.map((sectorName) => {
    const equityGroup = equities.filter(
      (e) =>
        (e.assetClass === 'US Equities' || e.assetClass === 'Indian Market') &&
        e.sector === sectorName
    );
    const group =
      equityGroup.length > 0
        ? equityGroup
        : equities.filter((e) => e.sector === sectorName);
    const avg = (fn: (e: StockEquity) => number) =>
      Number((group.reduce((s, e) => s + fn(e), 0) / Math.max(1, group.length)).toFixed(2));
    const sortedByYtd = [...group].sort((a, b) => b.ytdChangePct - a.ytdChangePct);
    const sortedByCap = [...group].sort(
      (a, b) => b.fundamentals.marketCapB - a.fundamentals.marketCapB
    );
    const peGroup = group.filter((e) => e.fundamentals.peRatio > 0);
    const avgPe =
      peGroup.length > 0
        ? Number(
            (
              peGroup.reduce((s, e) => s + e.fundamentals.peRatio, 0) / peGroup.length
            ).toFixed(2)
          )
        : 0;

    return {
      sector: sectorName,
      stockCount: group.length,
      totalMarketCapB: Number(
        group.reduce((s, e) => s + e.fundamentals.marketCapB, 0).toFixed(0)
      ),
      avgDayChangePct: avg((e) => e.dayChangePct),
      avgMonthChangePct: avg((e) => e.monthChangePct),
      avgQuarterChangePct: avg((e) => e.quarterChangePct),
      avgYtdChangePct: avg((e) => e.ytdChangePct),
      avgPeRatio: avgPe,
      avgVolatilityPct: avg((e) => e.risk.annualizedVolPct),
      topPerformer: sortedByYtd[0]?.ticker ?? '',
      topCompanies: sortedByCap.slice(0, 4).map((e) => e.ticker),
    };
  });
}

function buildMarketUniverse(): MarketOverviewPayload {
  const tradingDays = 252;
  const asOfDate = '2026-11-27';
  const dates = generateTradingDates(tradingDays, asOfDate);
  const rng = createRng(20261129);

  // Market factor (S&P 500 daily returns)
  const marketDriftDaily = 0.13 / 252;
  const marketVolDaily = 0.145 / Math.sqrt(252);
  const marketReturns: number[] = [];
  for (let i = 0; i < tradingDays; i++) {
    const shock = nextGaussian(rng);
    marketReturns.push(marketDriftDaily + marketVolDaily * shock);
  }

  // Sector factor returns for all 10 GICS sectors
  const sectorFactors = {} as Record<SectorName, number[]>;
  const sectorVolDaily = 0.095 / Math.sqrt(252);
  for (const s of ALL_SECTORS) {
    sectorFactors[s] = [];
    for (let i = 0; i < tradingDays; i++) {
      sectorFactors[s].push(sectorVolDaily * nextGaussian(rng));
    }
  }

  // Build Benchmark SPX history
  let spxClose = 5240.0;
  const spxCloses: number[] = [];
  const spxRawHistory: Omit<DailyPricePoint, 'sma20' | 'sma50' | 'rollingVol20'>[] = [];
  for (let i = 0; i < tradingDays; i++) {
    const r = i === 0 ? 0 : marketReturns[i];
    const prev = spxClose;
    spxClose = Number((spxClose * Math.exp(r)).toFixed(2));
    spxCloses.push(spxClose);
    const spread = Math.abs(r) + 0.004;
    spxRawHistory.push({
      date: dates[i],
      open: Number((prev * (1 + r * 0.25)).toFixed(2)),
      high: Number((Math.max(prev, spxClose) * (1 + spread * 0.45)).toFixed(2)),
      low: Number((Math.min(prev, spxClose) * (1 - spread * 0.45)).toFixed(2)),
      close: spxClose,
      volume: Math.round(3850 + rng() * 900),
      dailyReturn: r,
    });
  }

  const benchmarkHistory: DailyPricePoint[] = spxRawHistory.map((pt, i) => ({
    ...pt,
    sma20: computeSma(spxCloses, i, 20),
    sma50: computeSma(spxCloses, i, 50),
    rollingVol20: computeRollingVol(marketReturns, i, 20),
  }));

  const marketMean = marketReturns.reduce((a, b) => a + b, 0) / marketReturns.length;
  const marketVar =
    marketReturns.reduce((acc, r) => acc + (r - marketMean) ** 2, 0) /
    (marketReturns.length - 1);

  const equities: StockEquity[] = STOCK_SEEDS.map((seed) => {
    let price = seed.startPrice;
    const closes: number[] = [];
    const returns: number[] = [];
    const rawPts: Omit<DailyPricePoint, 'sma20' | 'sma50' | 'rollingVol20'>[] = [];

    const idioDaily = seed.idioVol / Math.sqrt(252);
    const driftDaily = seed.annualDrift / 252;

    const decimals = seed.priceDecimals ?? 2;
    const minFloor =
      decimals >= 4
        ? Number(Math.pow(10, -decimals).toFixed(decimals))
        : seed.assetClass === 'Forex' || seed.assetClass === 'Crypto'
          ? 0.001
          : 0.5;

    for (let i = 0; i < tradingDays; i++) {
      const mRet = marketReturns[i] - marketDriftDaily;
      const sRet = sectorFactors[seed.sector][i];
      const idio = idioDaily * nextGaussian(rng);
      const r = i === 0 ? 0 : driftDaily + seed.marketBeta * mRet + seed.sectorBeta * sRet + idio;
      returns.push(r);
      const prev = price;
      price = Number(Math.max(minFloor, price * Math.exp(r)).toFixed(decimals));
      closes.push(price);

      const intradayRange = Math.max(0.004, Math.abs(r) * 1.4 + 0.007 * rng());
      const open = Number((prev * (1 + (rng() - 0.5) * 0.006)).toFixed(decimals));
      const high = Number((Math.max(open, price) * (1 + intradayRange * 0.4)).toFixed(decimals));
      const low = Number((Math.min(open, price) * (1 - intradayRange * 0.4)).toFixed(decimals));
      const volMult = 0.75 + rng() * 0.65 + Math.abs(r) * 18;
      const volume = Number((seed.baseVolumeM * volMult).toFixed(2));

      rawPts.push({
        date: dates[i],
        open,
        high,
        low,
        close: price,
        volume,
        dailyReturn: r,
      });
    }

    const history: DailyPricePoint[] = rawPts.map((pt, idx) => ({
      ...pt,
      sma20: computeSma(closes, idx, 20),
      sma50: computeSma(closes, idx, 50),
      rollingVol20: computeRollingVol(returns, idx, 20),
    }));

    const latest = closes[closes.length - 1];
    const prevDay = closes[closes.length - 2];
    const prevWeek = closes[Math.max(0, closes.length - 6)];
    const prevMonth = closes[Math.max(0, closes.length - 22)];
    const prevQuarter = closes[Math.max(0, closes.length - 64)];
    const startYear = closes[0];

    const pct = (cur: number, base: number) => Number((((cur - base) / base) * 100).toFixed(2));

    const activeReturns = returns.slice(1);
    const meanRet = activeReturns.reduce((a, b) => a + b, 0) / activeReturns.length;
    const variance =
      activeReturns.reduce((acc, r) => acc + (r - meanRet) ** 2, 0) /
      (activeReturns.length - 1);
    const annVol = Math.sqrt(variance) * Math.sqrt(252);
    const annRet = latest / startYear - 1;
    const riskFree = 0.042;
    const sharpe = annVol > 0 ? (annRet - riskFree) / annVol : 0;

    let cov = 0;
    const mSlice = marketReturns.slice(1);
    for (let i = 0; i < activeReturns.length; i++) {
      cov += (activeReturns[i] - meanRet) * (mSlice[i] - marketMean);
    }
    cov /= activeReturns.length - 1;
    const realizedBeta = marketVar > 0 ? cov / marketVar : seed.marketBeta;

    let peak = closes[0];
    let maxDd = 0;
    for (const c of closes) {
      if (c > peak) peak = c;
      const dd = (c - peak) / peak;
      if (dd < maxDd) maxDd = dd;
    }

    const sortedRets = [...activeReturns].sort((a, b) => a - b);
    const varIdx = Math.floor(0.05 * sortedRets.length);
    const var95 = Math.abs(sortedRets[varIdx] ?? 0) * 100;

    const risk: RiskMetrics = {
      annualizedReturnPct: Number((annRet * 100).toFixed(2)),
      annualizedVolPct: Number((annVol * 100).toFixed(2)),
      sharpeRatio: Number(sharpe.toFixed(2)),
      beta: Number(realizedBeta.toFixed(2)),
      maxDrawdownPct: Number((maxDd * 100).toFixed(2)),
      var95Pct: Number(var95.toFixed(2)),
    };

    const avgVol = rawPts.reduce((acc, p) => acc + p.volume, 0) / rawPts.length;
    const exchangePrefix = seed.exchangePrefix ?? 'NASDAQ';
    const assetClass: AssetClass = seed.assetClass ?? 'US Equities';

    return {
      ticker: seed.ticker,
      assetClass,
      yahooSymbol: seed.yahooSymbol ?? seed.ticker,
      tvSymbol: seed.tvSymbol || `${exchangePrefix}:${seed.ticker}`,
      exchangePrefix,
      currencySymbol: seed.currencySymbol ?? '$',
      priceDecimals: decimals,
      name: seed.name,
      sector: seed.sector,
      industry: seed.industry,
      description: seed.description,
      currentPrice: latest,
      dayChangePct: pct(latest, prevDay),
      weekChangePct: pct(latest, prevWeek),
      monthChangePct: pct(latest, prevMonth),
      quarterChangePct: pct(latest, prevQuarter),
      ytdChangePct: pct(latest, startYear),
      high52w: Number(Math.max(...closes).toFixed(decimals)),
      low52w: Number(Math.min(...closes).toFixed(decimals)),
      avgVolumeM: Number(avgVol.toFixed(1)),
      quoteSource: 'Model Series' as const,
      quoteTimestamp: asOfDate,
      fundamentals: seed.fundamentals,
      risk,
      history,
    };
  });

  const sectors = computeSectorSummaries(equities);

  const spxLatest = spxCloses[spxCloses.length - 1];
  const spxPrev = spxCloses[spxCloses.length - 2];
  const spxStart = spxCloses[0];
  const spxVol = Math.sqrt(marketVar) * Math.sqrt(252) * 100;

  const globalIndices: GlobalIndexQuote[] = [
    { symbol: '^GSPC', displayCode: 'S&P 500', name: 'S&P 500 Index', country: 'United States', countryCode: 'US', countryIso: '840', currency: 'USD', price: spxLatest, changePct: Number((((spxLatest - spxPrev) / spxPrev) * 100).toFixed(2)), lon: -96.0, lat: 39.5, labelDx: 0, labelDy: -16, isLive: false },
    { symbol: '^GSPTSE', displayCode: 'TSX', name: 'S&P/TSX Composite', country: 'Canada', countryCode: 'CA', countryIso: '124', currency: 'CAD', price: 25410.2, changePct: 0.42, lon: -102.0, lat: 56.0, labelDx: 0, labelDy: -16, isLive: false },
    { symbol: '^BVSP', displayCode: 'IBOV', name: 'Bovespa Index', country: 'Brazil', countryCode: 'BR', countryIso: '076', currency: 'BRL', price: 127840.5, changePct: 0.68, lon: -52.0, lat: -14.0, labelDx: 28, labelDy: 12, isLive: false },
    { symbol: '^FTSE', displayCode: 'FTSE 100', name: 'FTSE 100 Index', country: 'United Kingdom', countryCode: 'UK', countryIso: '826', currency: 'GBP', price: 8295.4, changePct: 0.31, lon: -2.5, lat: 54.0, labelDx: -46, labelDy: -16, isLive: false },
    { symbol: '^GDAXI', displayCode: 'DAX', name: 'DAX Performance Index', country: 'Germany', countryCode: 'DE', countryIso: '276', currency: 'EUR', price: 20482.78, changePct: -0.48, lon: 10.4, lat: 51.2, labelDx: 44, labelDy: -22, isLive: false },
    { symbol: '^FCHI', displayCode: 'CAC 40', name: 'CAC 40 Index', country: 'France', countryCode: 'FR', countryIso: '250', currency: 'EUR', price: 7342.15, changePct: -0.22, lon: 2.2, lat: 46.6, labelDx: -48, labelDy: 14, isLive: false },
    { symbol: '^SSMI', displayCode: 'SMI', name: 'Swiss Market Index', country: 'Switzerland', countryCode: 'CH', countryIso: '756', currency: 'CHF', price: 11890.5, changePct: 0.19, lon: 8.2, lat: 46.8, labelDx: 44, labelDy: 18, isLive: false },
    { symbol: '^NSEI', displayCode: 'NIFTY 50', name: 'NSE Nifty 50', country: 'India', countryCode: 'IN', countryIso: '356', currency: 'INR', price: 24385.1, changePct: 0.92, lon: 78.9, lat: 21.5, labelDx: -16, labelDy: 24, isLive: false },
    { symbol: '^HSI', displayCode: 'HANG SENG', name: 'Hang Seng / China', country: 'China / HK', countryCode: 'CN', countryIso: '156', currency: 'HKD', price: 19640.3, changePct: -0.65, lon: 105.0, lat: 35.0, labelDx: -26, labelDy: -18, isLive: false },
    { symbol: '^KS11', displayCode: 'KOSPI', name: 'KOSPI Composite', country: 'South Korea', countryCode: 'KR', countryIso: '410', currency: 'KRW', price: 2512.4, changePct: 0.38, lon: 127.8, lat: 36.2, labelDx: -18, labelDy: 24, isLive: false },
    { symbol: '^N225', displayCode: 'NIKKEI', name: 'Nikkei 225', country: 'Japan', countryCode: 'JP', countryIso: '392', currency: 'JPY', price: 38912.4, changePct: 0.74, lon: 138.2, lat: 36.5, labelDx: 38, labelDy: -14, isLive: false },
    { symbol: '^AXJO', displayCode: 'ASX 200', name: 'S&P/ASX 200', country: 'Australia', countryCode: 'AU', countryIso: '036', currency: 'AUD', price: 8428.9, changePct: 0.51, lon: 134.0, lat: -25.0, labelDx: 0, labelDy: -16, isLive: false },
  ];

  return {
    asOfDate,
    liveQuoteCount: 0,
    benchmark: {
      ticker: 'SPX',
      name: 'S&P 500 Benchmark Index',
      currentLevel: spxLatest,
      dayChangePct: Number((((spxLatest - spxPrev) / spxPrev) * 100).toFixed(2)),
      ytdChangePct: Number((((spxLatest - spxStart) / spxStart) * 100).toFixed(2)),
      annualizedVolPct: Number(spxVol.toFixed(2)),
      history: benchmarkHistory,
    },
    equities,
    sectors,
    globalIndices,
  };
}

let cachedUniverse: MarketOverviewPayload | null = null;

export function getMarketOverview(): MarketOverviewPayload {
  if (!cachedUniverse) {
    cachedUniverse = buildMarketUniverse();
  }
  return cachedUniverse;
}
