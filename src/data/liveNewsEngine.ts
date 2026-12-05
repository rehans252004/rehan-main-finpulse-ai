import type { MarketNewsItem } from '../types/finance';
import { MARKET_NEWS_FEED } from './newsData.ts';

const KEYWORD_SYMBOL_MAP: { pattern: RegExp; symbol: string; category: MarketNewsItem['category'] }[] = [
  { pattern: /\b(nvidia|nvda|jensen huang|geforce|blackwell)\b/i, symbol: 'NVDA', category: 'Technology' },
  { pattern: /\b(apple|aapl|iphone|ios|tim cook|macbook)\b/i, symbol: 'AAPL', category: 'Technology' },
  { pattern: /\b(amazon|amzn|aws|andy jassy)\b/i, symbol: 'AMZN', category: 'Earnings' },
  { pattern: /\b(meta|facebook|instagram|whatsapp|zuckerberg)\b/i, symbol: 'META', category: 'Technology' },
  { pattern: /\b(microsoft|msft|azure|copilot|nadella)\b/i, symbol: 'MSFT', category: 'Technology' },
  { pattern: /\b(alphabet|google|googl|gemini|waymo|youtube)\b/i, symbol: 'GOOGL', category: 'Technology' },
  { pattern: /\b(broadcom|avgo)\b/i, symbol: 'AVGO', category: 'Technology' },
  { pattern: /\b(salesforce|crm|benioff)\b/i, symbol: 'CRM', category: 'Earnings' },
  { pattern: /\b(tesla|tsla|elon musk|cybertruck)\b/i, symbol: 'TSLA', category: 'Earnings' },
  { pattern: /\b(amd|lisa su|ryzen|epyc|radeon)\b/i, symbol: 'AMD', category: 'Technology' },
  { pattern: /\b(jpmorgan|jpm|jamie dimon)\b/i, symbol: 'JPM', category: 'Macro' },
  { pattern: /\b(goldman|gs)\b/i, symbol: 'GS', category: 'Sector' },
  { pattern: /\b(reliance|jio)\b/i, symbol: 'RELIANCE', category: 'Sector' },
  { pattern: /\b(bitcoin|btc|crypto|ethereum|eth)\b/i, symbol: 'BTCUSD', category: 'Macro' },
];

let cachedArticles: MarketNewsItem[] = [];
let cachedDeduplicatedCount = 0;
let cachedRawCount = 0;
let cachedProviderSources: string[] = [];
let lastNewsFetchedAt = 0;
const NEWS_TTL_MS = 120_000;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferTickerAndCategory(
  text: string,
  hintSymbol?: string
): { symbol: string; category: MarketNewsItem['category'] } {
  for (const rule of KEYWORD_SYMBOL_MAP) {
    if (rule.pattern.test(text)) {
      return { symbol: rule.symbol, category: rule.category };
    }
  }
  return {
    symbol: hintSymbol || 'GENERAL',
    category: 'Macro',
  };
}

function inferSentiment(text: string): MarketNewsItem['sentiment'] {
  if (
    /\b(surge|rally|beat|record|growth|expand|upgrade|jump|soar|gain|outperform|profit|bull|boom)\b/i.test(
      text
    )
  ) {
    return 'Positive';
  }
  if (
    /\b(drop|fall|plunge|risk|warn|cut|probe|scandal|lawsuit|miss|decline|tariff|slowdown|caution|slump|downgrade|crash|badly)\b/i.test(
      text
    )
  ) {
    return 'Cautious';
  }
  return 'Neutral';
}

function formatDateLabel(rawDate?: string): string {
  if (!rawDate) return new Date().toISOString().slice(0, 16).replace('T', ' ');
  const ts = Date.parse(rawDate);
  if (Number.isNaN(ts)) return rawDate.slice(0, 16);
  return new Date(ts).toISOString().slice(0, 16).replace('T', ' ');
}

function parseRssXml(xml: string, sourceLabel: string, idPrefix: string): MarketNewsItem[] {
  const items: MarketNewsItem[] = [];
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];
  for (let i = 0; i < itemMatches.length; i++) {
    const block = itemMatches[i];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const pubMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);

    const headline = decodeXmlEntities(titleMatch?.[1] ?? '');
    if (!headline) continue;
    const summary = decodeXmlEntities(descMatch?.[1] ?? '').slice(0, 240);
    const url = decodeXmlEntities(linkMatch?.[1] ?? '');
    const combined = `${headline} ${summary}`;
    const inferred = inferTickerAndCategory(combined);

    items.push({
      id: `${idPrefix}_${i}_${normalizeTitle(headline).slice(0, 18).replace(/\s+/g, '_')}`,
      symbol: inferred.symbol,
      headline,
      source: sourceLabel,
      publishedAt: formatDateLabel(pubMatch?.[1]),
      category: inferred.category,
      sentiment: inferSentiment(combined),
      summary: summary || `Headline via ${sourceLabel}.`,
      url: url || undefined,
    });
  }
  return items;
}

async function fetchYahooRssBatch(symbolsCsv: string, batchTag: string): Promise<MarketNewsItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(
      symbolsCsv
    )}&region=US&lang=en-US`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FinPulseAI/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssXml(xml, 'Yahoo Finance', `yrss_${batchTag}`);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchMarketWatchRss(feedUrl: string, batchTag: string): Promise<MarketNewsItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(feedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FinPulseAI/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssXml(xml, 'MarketWatch', `mw_${batchTag}`);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getAggregatedNewsFeed(forceRefresh = false): Promise<{
  articles: MarketNewsItem[];
  deduplicatedCount: number;
  rawCount: number;
  cacheHit: boolean;
  sources: string[];
}> {
  if (!forceRefresh && cachedArticles.length > 0 && Date.now() - lastNewsFetchedAt < NEWS_TTL_MS) {
    return {
      articles: cachedArticles,
      deduplicatedCount: cachedDeduplicatedCount,
      rawCount: cachedRawCount,
      cacheHit: true,
      sources: cachedProviderSources,
    };
  }

  const [
    rssMegaCapA,
    rssMegaCapB,
    rssMacroAndGlobal,
    mwTopStories,
    mwMarketPulse,
  ] = await Promise.all([
    fetchYahooRssBatch('AAPL,AMZN,META,NVDA,MSFT', 'mega_a'),
    fetchYahooRssBatch('GOOGL,AVGO,CRM,TSLA,AMD', 'mega_b'),
    fetchYahooRssBatch('JPM,GS,XOM,LLY,RELIANCE.NS,TCS.NS,BTC-USD', 'macro'),
    fetchMarketWatchRss('https://feeds.content.dowjones.io/public/rss/mw_topstories', 'top'),
    fetchMarketWatchRss('https://feeds.content.dowjones.io/public/rss/mw_marketpulse', 'pulse'),
  ]);

  const yahooItems = [...rssMegaCapA, ...rssMegaCapB, ...rssMacroAndGlobal];
  const marketWatchItems = [...mwTopStories, ...mwMarketPulse];
  const liveMerged: MarketNewsItem[] = [
    ...yahooItems,
    ...marketWatchItems,
  ];

  const activeProviders: string[] = [];
  if (yahooItems.length > 0) activeProviders.push('Yahoo Finance');
  if (marketWatchItems.length > 0) activeProviders.push('MarketWatch');

  // Only fall back to local archive if all external live feeds failed
  const rawMerged = liveMerged.length > 0 ? liveMerged : MARKET_NEWS_FEED;
  if (liveMerged.length === 0 && activeProviders.length === 0) {
    activeProviders.push('Cached Wire');
  }

  const seenTitles = new Set<string>();
  const uniqueArticles: MarketNewsItem[] = [];
  let duplicatesRemoved = 0;

  for (const item of rawMerged) {
    const norm = normalizeTitle(item.headline);
    if (!norm || seenTitles.has(norm)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenTitles.add(norm);
    uniqueArticles.push(item);
  }

  // Sort newest-first so live headlines always appear at the top
  uniqueArticles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  cachedArticles = uniqueArticles;
  cachedDeduplicatedCount = duplicatesRemoved;
  cachedRawCount = rawMerged.length;
  cachedProviderSources = activeProviders;
  lastNewsFetchedAt = Date.now();

  return {
    articles: cachedArticles,
    deduplicatedCount: cachedDeduplicatedCount,
    rawCount: cachedRawCount,
    cacheHit: false,
    sources: cachedProviderSources,
  };
}
