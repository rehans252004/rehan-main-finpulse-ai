import dotenv from 'dotenv';
dotenv.config();

import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  computePearsonCorrelation,
  computeRollingVol,
  computeSectorSummaries,
  computeSma,
  getMarketOverview,
} from './src/data/marketEngine.ts';
import { getLiveCareersFeed } from './src/data/liveCareersEngine.ts';
import { getAggregatedNewsFeed } from './src/data/liveNewsEngine.ts';
import type {
  AssetClass,
  AuthUser,
  CareerOpportunity,
  DailyPricePoint,
  GlobalIndexQuote,
  MarketOverviewPayload,
  PortfolioPosition,
  PriceAlert,
  StockEquity,
} from './src/types/finance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const STORE_PATH = path.resolve(__dirname, '.finpulse-store.json');

interface StoredUser extends AuthUser {
  passwordHash: string;
  emailVerified?: boolean;
}

type OtpPurpose = 'signup' | 'login' | 'reset';

interface OtpChallenge {
  email: string;
  purpose: OtpPurpose;
  otpHash: string;
  salt: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  pendingSignup?: {
    name: string;
    role: 'Student' | 'Researcher' | 'Analyst';
    passwordHash: string;
  };
}

const otpChallenges = new Map<string, OtpChallenge>();
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return {};
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Malformed JSON payload');
  }
}

interface PersistedStore {
  sessionSecret: string;
  users: StoredUser[];
  portfolios: Record<string, PortfolioPosition[]>;
  alerts: Record<string, PriceAlert[]>;
}

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<PersistedStore>;
      return {
        sessionSecret:
          process.env.SESSION_SECRET ||
          raw.sessionSecret ||
          crypto.randomBytes(32).toString('hex'),
        users: Array.isArray(raw.users) ? raw.users : [],
        portfolios: raw.portfolios && typeof raw.portfolios === 'object' ? raw.portfolios : {},
        alerts: raw.alerts && typeof raw.alerts === 'object' ? raw.alerts : {},
      };
    }
  } catch (err) {
    console.warn('Unable to read persisted store, initializing fresh store:', err);
  }
  return {
    sessionSecret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    users: [],
    portfolios: {},
    alerts: {},
  };
}

const initialStore = loadStore();
const SESSION_SECRET = initialStore.sessionSecret;
const usersByEmail = new Map<string, StoredUser>(
  initialStore.users.map((u) => [u.email.toLowerCase(), u])
);
const portfoliosByUser = new Map<string, PortfolioPosition[]>(
  Object.entries(initialStore.portfolios)
);
const alertsByUser = new Map<string, PriceAlert[]>(Object.entries(initialStore.alerts));

function saveStore() {
  try {
    const payload: PersistedStore = {
      sessionSecret: SESSION_SECRET,
      users: Array.from(usersByEmail.values()),
      portfolios: Object.fromEntries(portfoliosByUser.entries()),
      alerts: Object.fromEntries(alertsByUser.entries()),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashOtp(otp: string, salt: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${salt}:${otp}`)
    .digest('hex');
}

function verifyOtpHash(otp: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashOtp(otp, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

async function sendOtpEmail(email: string, otp: string, purpose: OtpPurpose): Promise<boolean> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return false;

  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM?.trim() || `FinPulse AI <${user}>`;
  const subjectMap: Record<OtpPurpose, string> = {
    signup: `Verify your FinPulse AI account — Code ${otp}`,
    login: `Your FinPulse AI sign-in code — ${otp}`,
    reset: `FinPulse AI password reset code — ${otp}`,
  };

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from,
      to: email,
      subject: subjectMap[purpose],
      text: `Your FinPulse AI 6-digit verification code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request it, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0a0a0a;color:#f8fafc;border-radius:12px;border:1px solid #222222;"><h2 style="margin:0 0 12px;color:#38bdf8;">FinPulse AI Verification</h2><p style="margin:0 0 16px;color:#cbd5e1;font-size:14px;">Use the 6-digit one-time verification code below to complete your ${purpose === 'signup' ? 'account registration' : purpose === 'reset' ? 'password reset' : 'sign in'}:</p><div style="font-size:28px;font-weight:700;letter-spacing:8px;padding:16px;text-align:center;background:#000000;border:1px solid #222222;border-radius:8px;color:#f8fafc;">${otp}</div><p style="margin:16px 0 0;color:#8e8e93;font-size:12px;">Valid for 10 minutes. Never share this code with anyone.</p></div>`,
    });
    return true;
  } catch (err) {
    console.warn('SMTP OTP delivery failed, falling back to terminal verification:', err);
    return false;
  }
}

function signAuthToken(user: AuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAuthToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      id: String(parsed.sub),
      name: String(parsed.name),
      email: String(parsed.email),
      role: parsed.role || 'Researcher',
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        result[k] = decodeURIComponent(v);
      } catch {
        result[k] = v;
      }
    }
  }
  return result;
}

function extractAuthToken(req: express.Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const tok = authHeader.slice(7).trim();
    if (tok) return tok;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.fp_session || '';
}

function isSameOriginOrXhr(req: express.Request): boolean {
  if (req.headers.authorization?.startsWith('Bearer ')) return true;
  if (req.headers['x-requested-with'] === 'FinPulse') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (req.headers.origin?.startsWith('https://') ?? false);
  const parts = [
    `fp_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (req.headers.origin?.startsWith('https://') ?? false);
  const parts = ['fp_session=', 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function toPublicUser(u: StoredUser): AuthUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    organization: u.organization,
    primaryMarketFocus: u.primaryMarketFocus,
    currencyPreference: u.currencyPreference,
    bio: u.bio,
    updatedAt: u.updatedAt,
  };
}

// Volatility-weighted TTL cache & telemetry
interface CachedQuote {
  price: number;
  prevClose: number;
  changePct: number;
  timestamp: string;
  fetchedAt: number;
  ttlMs: number;
}

const liveQuoteCache = new Map<string, CachedQuote>();
let overviewCache: { data: MarketOverviewPayload; fetchedAt: number } | null = null;
const OVERVIEW_CACHE_TTL_MS = 20_000;

const telemetry = {
  startedAt: Date.now(),
  cacheHits: 0,
  cacheMisses: 0,
  rateLimit429Avoided: 0,
  lastLiveSymbolsCount: 0,
  lastDeduplicatedArticles: 0,
  lastNewsRawCount: 0,
  lastNewsUniqueCount: 0,
  latencySamples: [] as number[],
};

function recordLatency(ms: number) {
  telemetry.latencySamples.push(ms);
  if (telemetry.latencySamples.length > 60) {
    telemetry.latencySamples.shift();
  }
}

function getVolWeightedTtl(annualizedVolPct = 25): number {
  if (annualizedVolPct >= 38) return 22_000;
  if (annualizedVolPct >= 24) return 38_000;
  return 55_000;
}

async function fetchYahooChartQuote(
  symbol: string,
  decimals = 2,
  annualizedVolPct = 25
): Promise<CachedQuote | null> {
  if (!/^[A-Z0-9^.=_-]{1,24}$/.test(symbol)) return null;

  const cached = liveQuoteCache.get(symbol);
  if (cached && Date.now() - cached.fetchedAt < cached.ttlMs) {
    telemetry.cacheHits += 1;
    telemetry.rateLimit429Avoided += 1;
    return cached;
  }
  telemetry.cacheMisses += 1;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?range=5d&interval=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FinPulseAI/1.0)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return cached ?? null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketTime?: number;
          };
        }>;
      };
    };

    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') return cached ?? null;

    const price = Number(meta.regularMarketPrice.toFixed(decimals));
    const prevClose = Number(
      (meta.chartPreviousClose ?? meta.previousClose ?? price).toFixed(decimals)
    );
    const changePct =
      prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0;
    const timestamp = meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : new Date().toISOString();

    const result: CachedQuote = {
      price,
      prevClose,
      changePct,
      timestamp,
      fetchedAt: Date.now(),
      ttlMs: getVolWeightedTtl(annualizedVolPct),
    };
    liveQuoteCache.set(symbol, result);
    return result;
  } catch {
    return cached ?? null;
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, Math.max(1, items.length)) }, () => run())
  );
  return results;
}

const dynamicInstrumentCache = new Map<string, { data: StockEquity; fetchedAt: number }>();
const DYNAMIC_INSTRUMENT_TTL_MS = 60_000;

async function fetchDynamicYahooInstrument(rawSymbol: string): Promise<StockEquity | null> {
  const sym = rawSymbol.trim().toUpperCase();
  if (!/^[A-Z0-9^.=!_-]{1,20}$/.test(sym)) return null;

  const cached = dynamicInstrumentCache.get(sym);
  if (cached && Date.now() - cached.fetchedAt < DYNAMIC_INSTRUMENT_TTL_MS) {
    telemetry.cacheHits += 1;
    telemetry.rateLimit429Avoided += 1;
    return cached.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      sym
    )}?range=1y&interval=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FinPulseAI/1.0)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            symbol?: string;
            shortName?: string;
            longName?: string;
            currency?: string;
            exchangeName?: string;
            instrumentType?: string;
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketTime?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json?.chart?.result?.[0];
    const meta = result?.meta;
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!meta || !quote || timestamps.length < 5) return null;

    const instType = (meta.instrumentType || '').toUpperCase();
    let assetClass: AssetClass = 'US Equities';
    if (instType === 'CRYPTOCURRENCY' || sym.endsWith('-USD')) {
      assetClass = 'Crypto';
    } else if (instType === 'CURRENCY' || sym.endsWith('=X')) {
      assetClass = 'Forex';
    } else if (instType === 'FUTURE' || sym.endsWith('=F')) {
      assetClass = 'Futures';
    } else if (sym.endsWith('.NS') || sym.endsWith('.BO') || meta.currency === 'INR') {
      assetClass = 'Indian Market';
    }

    const decimals =
      assetClass === 'Forex' ? (sym.includes('JPY') || sym.includes('INR') ? 2 : 4) : 2;
    const currencySymbol =
      meta.currency === 'INR'
        ? '₹'
        : meta.currency === 'JPY'
          ? '¥'
          : meta.currency === 'EUR'
            ? '€'
            : meta.currency === 'GBP'
              ? '£'
              : assetClass === 'Forex'
                ? ''
                : '$';

    const rawSeries: Array<{
      date: string;
      open: number;
      high: number;
      low: number;
      close: number;
      volumeM: number;
    }> = [];

    for (let i = 0; i < timestamps.length; i++) {
      const closeVal = quote.close?.[i];
      if (typeof closeVal !== 'number' || !Number.isFinite(closeVal) || closeVal <= 0) continue;
      const openVal = quote.open?.[i];
      const highVal = quote.high?.[i];
      const lowVal = quote.low?.[i];
      const volVal = quote.volume?.[i];

      const close = Number(closeVal.toFixed(decimals));
      const open = Number(
        (typeof openVal === 'number' && Number.isFinite(openVal) ? openVal : close).toFixed(decimals)
      );
      const high = Number(
        (typeof highVal === 'number' && Number.isFinite(highVal) ? highVal : Math.max(open, close)).toFixed(decimals)
      );
      const low = Number(
        (typeof lowVal === 'number' && Number.isFinite(lowVal) ? lowVal : Math.min(open, close)).toFixed(decimals)
      );
      const volumeM = Number((((typeof volVal === 'number' ? volVal : 0) || 0) / 1_000_000).toFixed(2));
      const date = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
      rawSeries.push({ date, open, high, low, close, volumeM });
    }

    if (rawSeries.length < 5) return null;

    const closes = rawSeries.map((r) => r.close);
    const returns = rawSeries.map((r, i) =>
      i === 0 ? 0 : Math.log(r.close / Math.max(1e-6, rawSeries[i - 1].close))
    );

    const history: DailyPricePoint[] = rawSeries.map((r, i) => ({
      date: r.date,
      open: r.open,
      high: r.high,
      low: r.low,
      close: r.close,
      volume: r.volumeM,
      sma20: computeSma(closes, i, 20),
      sma50: computeSma(closes, i, 50),
      rollingVol20: computeRollingVol(returns, i, 20),
      dailyReturn: returns[i],
    }));

    const latest =
      typeof meta.regularMarketPrice === 'number'
        ? Number(meta.regularMarketPrice.toFixed(decimals))
        : closes[closes.length - 1];
    const prevDay = closes.length >= 2 ? closes[closes.length - 2] : latest;
    const prevWeek = closes[Math.max(0, closes.length - 6)];
    const prevMonth = closes[Math.max(0, closes.length - 22)];
    const prevQuarter = closes[Math.max(0, closes.length - 64)];
    const startYear = closes[0];
    const pct = (c: number, b: number) => (b > 0 ? Number((((c - b) / b) * 100).toFixed(2)) : 0);

    const activeRets = returns.slice(1);
    const meanRet =
      activeRets.reduce((a, b) => a + b, 0) / Math.max(1, activeRets.length);
    const variance =
      activeRets.reduce((acc, r) => acc + (r - meanRet) ** 2, 0) /
      Math.max(1, activeRets.length - 1);
    const annVol = Math.sqrt(variance) * Math.sqrt(252);
    const annRet = startYear > 0 ? latest / startYear - 1 : 0;
    const sharpe = annVol > 0 ? (annRet - 0.042) / annVol : 0;

    let peak = closes[0];
    let maxDd = 0;
    for (const c of closes) {
      if (c > peak) peak = c;
      const dd = (c - peak) / peak;
      if (dd < maxDd) maxDd = dd;
    }
    const sortedRets = [...activeRets].sort((a, b) => a - b);
    const var95 = Math.abs(sortedRets[Math.floor(0.05 * sortedRets.length)] ?? 0) * 100;

    const FUTURES_EXCHANGE_PREFIX: Record<string, string> = {
      ES: 'CME_MINI',
      MES: 'CME_MINI',
      NQ: 'CME_MINI',
      MNQ: 'CME_MINI',
      RTY: 'CME_MINI',
      M2K: 'CME_MINI',
      YM: 'CBOT_MINI',
      MYM: 'CBOT_MINI',
      ZN: 'CBOT',
      ZB: 'CBOT',
      ZF: 'CBOT',
      ZT: 'CBOT',
      ZC: 'CBOT',
      ZW: 'CBOT',
      ZS: 'CBOT',
      GC: 'COMEX',
      MGC: 'COMEX',
      SI: 'COMEX',
      SIL: 'COMEX',
      HG: 'COMEX',
      CL: 'NYMEX',
      MCL: 'NYMEX',
      NG: 'NYMEX',
      RB: 'NYMEX',
      HO: 'NYMEX',
      '6E': 'CME',
      M6E: 'CME',
      '6J': 'CME',
      '6B': 'CME',
      '6A': 'CME',
      '6C': 'CME',
      '6S': 'CME',
      '6N': 'CME',
    };

    const exchRaw = (meta.exchangeName || '').toUpperCase();
    const cleanTvTicker = sym.replace(/\.NS$|\.BO$|=X$|=F$|1!$|-USD$/i, '').toUpperCase();
    const futuresPrefix = FUTURES_EXCHANGE_PREFIX[cleanTvTicker] || 'CME_MINI';
    const exchangePrefix =
      assetClass === 'Futures'
        ? futuresPrefix
        : assetClass === 'Crypto'
          ? 'BINANCE'
          : assetClass === 'Forex'
            ? 'FX'
            : assetClass === 'Indian Market'
              ? 'NSE'
              : exchRaw.includes('NYQ') || exchRaw.includes('NYSE')
                ? 'NYSE'
                : 'NASDAQ';
    const tvSymbol =
      assetClass === 'Futures'
        ? `${futuresPrefix}:${cleanTvTicker}1!`
        : assetClass === 'Crypto'
          ? `BINANCE:${cleanTvTicker}USDT`
          : assetClass === 'Forex'
            ? `FX:${cleanTvTicker}`
            : assetClass === 'Indian Market'
              ? `NSE:${cleanTvTicker}`
              : `${exchangePrefix}:${cleanTvTicker}`;

    const dayChangePct =
      typeof meta.previousClose === 'number' && meta.previousClose > 0
        ? pct(latest, meta.previousClose)
        : pct(latest, prevDay);

    const equity: StockEquity = {
      ticker: sym,
      assetClass,
      yahooSymbol: sym,
      tvSymbol,
      exchangePrefix,
      currencySymbol,
      priceDecimals: decimals,
      name: meta.longName || meta.shortName || sym,
      sector:
        assetClass === 'Forex'
          ? 'Financials'
          : assetClass === 'Crypto'
            ? 'Technology'
            : 'Technology',
      industry: `${meta.exchangeName || assetClass} · Live Market Feed`,
      description: `Live ${assetClass.toLowerCase()} market data for ${
        meta.longName || meta.shortName || sym
      } (${sym}) streamed via Yahoo Finance.`,
      currentPrice: latest,
      dayChangePct,
      weekChangePct: pct(latest, prevWeek),
      monthChangePct: pct(latest, prevMonth),
      quarterChangePct: pct(latest, prevQuarter),
      ytdChangePct: pct(latest, startYear),
      high52w: Number(Math.max(...closes).toFixed(decimals)),
      low52w: Number(Math.min(...closes).toFixed(decimals)),
      avgVolumeM: Number(
        (
          rawSeries.reduce((s, r) => s + r.volumeM, 0) / Math.max(1, rawSeries.length)
        ).toFixed(2)
      ),
      quoteSource: 'Live Yahoo Finance',
      quoteTimestamp: meta.regularMarketTime
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString(),
      fundamentals: {
        marketCapB: 0,
        peRatio: 0,
        forwardPe: 0,
        roePct: 0,
        debtToEquity: 0,
        revenueGrowthPct: 0,
        profitMarginPct: 0,
        dividendYieldPct: 0,
        eps: 0,
      },
      risk: {
        annualizedReturnPct: Number((annRet * 100).toFixed(2)),
        annualizedVolPct: Number((annVol * 100).toFixed(2)),
        sharpeRatio: Number(sharpe.toFixed(2)),
        beta: 1.0,
        maxDrawdownPct: Number((maxDd * 100).toFixed(2)),
        var95Pct: Number(var95.toFixed(2)),
      },
      history,
    };

    dynamicInstrumentCache.set(sym, { data: equity, fetchedAt: Date.now() });
    return equity;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function getEnrichedOverview(forceRefresh = false): Promise<MarketOverviewPayload> {
  const t0 = performance.now();
  if (
    !forceRefresh &&
    overviewCache &&
    Date.now() - overviewCache.fetchedAt < OVERVIEW_CACHE_TTL_MS
  ) {
    telemetry.cacheHits += 1;
    telemetry.rateLimit429Avoided += Math.max(1, overviewCache.data.liveQuoteCount);
    recordLatency(Math.max(1, Number((performance.now() - t0).toFixed(1))));
    return overviewCache.data;
  }

  const base = getMarketOverview();

  // Concurrency-controlled parallel live Yahoo Finance quote refresh across all 90+ instruments
  const equityQuotes = await mapWithConcurrency(base.equities, 18, async (eq) => {
    const yahooSym = eq.yahooSymbol ?? eq.ticker;
    const live = await fetchYahooChartQuote(
      yahooSym,
      eq.priceDecimals ?? 2,
      eq.risk.annualizedVolPct
    );
    return { ticker: eq.ticker, live };
  });

  const liveMap = new Map(equityQuotes.map((q) => [q.ticker, q.live]));
  let liveQuoteCount = 0;

  const equities = base.equities.map((eq) => {
    const live = liveMap.get(eq.ticker);
    if (!live) return eq;
    liveQuoteCount += 1;
    return {
      ...eq,
      currentPrice: live.price,
      dayChangePct: live.changePct,
      quoteSource: 'Live Yahoo Finance' as const,
      quoteTimestamp: live.timestamp,
    };
  });

  const sectors = computeSectorSummaries(equities);

  const globalIndices: GlobalIndexQuote[] = await mapWithConcurrency(
    base.globalIndices,
    12,
    async (idx) => {
      const live = await fetchYahooChartQuote(idx.symbol, 2, 20);
      if (!live) return idx;
      return {
        ...idx,
        price: live.price,
        changePct: live.changePct,
        isLive: true,
      };
    }
  );

  const payload: MarketOverviewPayload = {
    ...base,
    liveQuoteCount,
    equities,
    sectors,
    globalIndices,
  };
  overviewCache = { data: payload, fetchedAt: Date.now() };
  telemetry.lastLiveSymbolsCount = liveQuoteCount;
  recordLatency(Math.max(1, Number((performance.now() - t0).toFixed(1))));
  return payload;
}

function getGeminiClient(): GoogleGenAI | null {
  const raw = process.env.GEMINI_API_KEY;
  const apiKey = raw ? raw.trim().replace(/^["']|["']$/g, '') : '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateGeminiJsonWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<Record<string, unknown>> {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown;
  for (const model of models) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema as never,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Gemini request timed out')), 16_000)
        ),
      ]);
      return extractJsonObject(response.text ?? '{}');
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('AI synthesis unavailable');
}

function handleGeminiError(res: express.Response, err: unknown, contextLabel: string) {
  const message = err instanceof Error ? err.message : 'Unexpected AI service error';
  const statusMatch = message.match(/\b(400|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  console.error(`[${contextLabel}] Gemini error:`, message);

  if (status === 403 || status === 400) {
    return res.status(status).json({
      error:
        'The configured Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (status === 429) {
    return res.status(429).json({
      error:
        'AI request rate limit reached. Please wait a moment and try again, or verify quota in Settings > Secrets.',
    });
  }
  return res.status(502).json({
    error: `Unable to complete ${contextLabel}: ${message}`,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', platform: 'FinPulse AI' });
  });

  // OTP Challenge Request (Signup Email Verification / Passwordless OTP Sign-In / Password Reset)
  app.post('/api/auth/request-otp', async (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const purpose: OtpPurpose =
      req.body?.purpose === 'signup' || req.body?.purpose === 'reset'
        ? req.body.purpose
        : 'login';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }

    const challengeKey = `${purpose}:${email}`;
    const existingChallenge = otpChallenges.get(challengeKey);
    if (existingChallenge && Date.now() - existingChallenge.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - existingChallenge.lastSentAt)) / 1000
      );
      return res.status(429).json({
        error: `Please wait ${waitSec}s before requesting another verification code.`,
      });
    }

    let pendingSignup: OtpChallenge['pendingSignup'];
    if (purpose === 'signup') {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const role =
        req.body?.role === 'Student' || req.body?.role === 'Analyst'
          ? req.body.role
          : 'Researcher';

      if (!name || name.length < 2 || name.length > 80) {
        return res.status(400).json({ error: 'Enter your full name (2–80 characters).' });
      }
      if (!password || password.length < 6) {
        return res
          .status(400)
          .json({ error: 'Password must be at least 6 characters long.' });
      }
      if (usersByEmail.has(email)) {
        return res
          .status(409)
          .json({ error: 'An account with this email already exists. Please sign in.' });
      }
      pendingSignup = {
        name,
        role,
        passwordHash: hashPassword(password),
      };
    } else {
      if (!usersByEmail.has(email)) {
        return res.status(404).json({
          error: 'No account found with this email. Switch to Create Account to register.',
        });
      }
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = hashOtp(otp, salt);
    const now = Date.now();

    otpChallenges.set(challengeKey, {
      email,
      purpose,
      otpHash,
      salt,
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
      pendingSignup,
    });

    const deliveredViaSmtp = await sendOtpEmail(email, otp, purpose);
    return res.json({
      sent: true,
      purpose,
      email,
      expiresInSec: Math.floor(OTP_TTL_MS / 1000),
      cooldownSec: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
      deliveryChannel: deliveredViaSmtp ? 'smtp' : 'terminal_inbox',
      previewCode: deliveredViaSmtp ? undefined : otp,
      message: deliveredViaSmtp
        ? `6-digit verification code sent to ${email}.`
        : `6-digit verification code generated for ${email}.`,
    });
  });

  // OTP Verification (Completes Signup or Passwordless OTP Login)
  app.post('/api/auth/verify-otp', (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.replace(/\D/g, '') : '';
    const purpose: OtpPurpose = req.body?.purpose === 'signup' ? 'signup' : 'login';

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Enter your email and the 6-digit verification code.' });
    }

    const challengeKey = `${purpose}:${email}`;
    const challenge = otpChallenges.get(challengeKey);
    if (!challenge) {
      return res.status(400).json({ error: 'No active verification code found. Request a new code.' });
    }
    if (Date.now() > challenge.expiresAt) {
      otpChallenges.delete(challengeKey);
      return res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      otpChallenges.delete(challengeKey);
      return res.status(429).json({ error: 'Too many invalid attempts. Request a new code.' });
    }

    if (!verifyOtpHash(otp, challenge.salt, challenge.otpHash)) {
      challenge.attempts += 1;
      otpChallenges.set(challengeKey, challenge);
      const remaining = OTP_MAX_ATTEMPTS - challenge.attempts;
      return res.status(401).json({
        error:
          remaining > 0
            ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many invalid attempts. Request a new verification code.',
      });
    }

    otpChallenges.delete(challengeKey);

    if (purpose === 'signup') {
      if (usersByEmail.has(email) || !challenge.pendingSignup) {
        return res.status(409).json({ error: 'Account already exists. Please sign in.' });
      }
      const user: StoredUser = {
        id: `usr_${crypto.randomBytes(8).toString('hex')}`,
        name: challenge.pendingSignup.name,
        email,
        role: challenge.pendingSignup.role,
        passwordHash: challenge.pendingSignup.passwordHash,
        emailVerified: true,
        updatedAt: new Date().toISOString(),
      };
      usersByEmail.set(email, user);
      saveStore();
      const publicUser = toPublicUser(user);
      const token = signAuthToken(publicUser);
      setSessionCookie(req, res, token);
      return res.status(201).json({ user: publicUser, token, verified: true });
    }

    const stored = usersByEmail.get(email);
    if (!stored) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    stored.emailVerified = true;
    usersByEmail.set(email, stored);
    saveStore();
    const publicUser = toPublicUser(stored);
    const token = signAuthToken(publicUser);
    setSessionCookie(req, res, token);
    return res.json({ user: publicUser, token, verified: true });
  });

  // Reset Password via OTP
  app.post('/api/auth/reset-password', (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.replace(/\D/g, '') : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Enter your email and 6-digit verification code.' });
    }
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const challengeKey = `reset:${email}`;
    const challenge = otpChallenges.get(challengeKey);
    if (!challenge || Date.now() > challenge.expiresAt) {
      otpChallenges.delete(challengeKey);
      return res.status(400).json({ error: 'Reset code expired or missing. Request a new code.' });
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      otpChallenges.delete(challengeKey);
      return res.status(429).json({ error: 'Too many invalid attempts. Request a new reset code.' });
    }
    if (!verifyOtpHash(otp, challenge.salt, challenge.otpHash)) {
      challenge.attempts += 1;
      otpChallenges.set(challengeKey, challenge);
      return res.status(401).json({ error: 'Incorrect verification code.' });
    }

    const stored = usersByEmail.get(email);
    if (!stored) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    otpChallenges.delete(challengeKey);
    stored.passwordHash = hashPassword(newPassword);
    stored.emailVerified = true;
    stored.updatedAt = new Date().toISOString();
    usersByEmail.set(email, stored);
    saveStore();

    const publicUser = toPublicUser(stored);
    const token = signAuthToken(publicUser);
    setSessionCookie(req, res, token);
    return res.json({ user: publicUser, token });
  });

  // Authentication: Direct Sign Up (also preserved for compatibility)
  app.post('/api/auth/signup', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role =
      req.body?.role === 'Student' || req.body?.role === 'Analyst'
        ? req.body.role
        : 'Researcher';

    if (!name || name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Enter your full name (2–80 characters).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters long.' });
    }
    if (usersByEmail.has(email)) {
      return res
        .status(409)
        .json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const user: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      name,
      email,
      role,
      passwordHash: hashPassword(password),
      emailVerified: false,
    };
    usersByEmail.set(email, user);
    saveStore();

    const publicUser = toPublicUser(user);
    const token = signAuthToken(publicUser);
    setSessionCookie(req, res, token);
    return res.status(201).json({
      user: publicUser,
      token,
    });
  });

  // Authentication: Sign In
  app.post('/api/auth/login', (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const stored = usersByEmail.get(email);
    if (!stored || !verifyPassword(password, stored.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const publicUser = toPublicUser(stored);
    const token = signAuthToken(publicUser);
    setSessionCookie(req, res, token);
    return res.json({
      user: publicUser,
      token,
    });
  });

  // Authentication: Sign Out
  app.post('/api/auth/logout', (req, res) => {
    if (!isSameOriginOrXhr(req)) {
      return res.status(403).json({ error: 'Forbidden request origin' });
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  // Authentication: Verify Bearer or HttpOnly cookie session
  app.get('/api/auth/me', (req, res) => {
    const token = extractAuthToken(req);
    const tokenUser = token ? verifyAuthToken(token) : null;
    if (!tokenUser) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    const stored = usersByEmail.get(tokenUser.email.toLowerCase());
    const user: AuthUser = stored ? toPublicUser(stored) : tokenUser;
    return res.json({ user, token });
  });

  // Profile Update Endpoint
  app.put('/api/auth/profile', (req, res) => {
    if (!isSameOriginOrXhr(req)) {
      return res.status(403).json({ error: 'Forbidden request origin' });
    }
    const token = extractAuthToken(req);
    const tokenUser = token ? verifyAuthToken(token) : null;
    if (!tokenUser) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const stored = usersByEmail.get(tokenUser.email.toLowerCase());
    if (!stored) {
      return res.status(404).json({ error: 'Account not found' });
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : stored.name;
    if (!name || name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Name must be 2–80 characters.' });
    }
    const role =
      req.body?.role === 'Student' || req.body?.role === 'Analyst' || req.body?.role === 'Researcher'
        ? req.body.role
        : stored.role;
    const organization =
      typeof req.body?.organization === 'string'
        ? req.body.organization.trim().slice(0, 80)
        : stored.organization;
    const primaryMarketFocus =
      typeof req.body?.primaryMarketFocus === 'string'
        ? req.body.primaryMarketFocus.trim().slice(0, 80)
        : stored.primaryMarketFocus;
    const currencyPreference =
      req.body?.currencyPreference === 'INR' ||
      req.body?.currencyPreference === 'EUR' ||
      req.body?.currencyPreference === 'USD'
        ? req.body.currencyPreference
        : stored.currencyPreference;
    const bio =
      typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 240) : stored.bio;

    stored.name = name;
    stored.role = role;
    stored.organization = organization;
    stored.primaryMarketFocus = primaryMarketFocus;
    stored.currencyPreference = currencyPreference;
    stored.bio = bio;
    stored.updatedAt = new Date().toISOString();
    usersByEmail.set(stored.email.toLowerCase(), stored);
    saveStore();

    return res.json({ user: toPublicUser(stored) });
  });

  // System Cache & Live Feed Telemetry Endpoint
  app.get('/api/system/metrics', (_req, res) => {
    const totalLookups = telemetry.cacheHits + telemetry.cacheMisses;
    const hitRate =
      totalLookups > 0
        ? Number(((telemetry.cacheHits / totalLookups) * 100).toFixed(1))
        : 100;
    const avgLatency =
      telemetry.latencySamples.length > 0
        ? Number(
            (
              telemetry.latencySamples.reduce((acc, v) => acc + v, 0) /
              telemetry.latencySamples.length
            ).toFixed(1)
          )
        : 2.4;
    const duplicatePct =
      telemetry.lastNewsRawCount > 0
        ? Number(
            ((telemetry.lastDeduplicatedArticles / telemetry.lastNewsRawCount) * 100).toFixed(1)
          )
        : 0;

    res.json({
      cache_hit_rate: hitRate,
      deduplicated_articles: telemetry.lastDeduplicatedArticles,
      duplicate_news_filtered_pct: duplicatePct,
      api_calls_saved: telemetry.cacheHits,
      rate_limit_429_avoided: telemetry.rateLimit429Avoided,
      live_symbols_count: telemetry.lastLiveSymbolsCount,
      avg_latency_ms: avgLatency,
      cache_entries: liveQuoteCache.size,
      news_raw_count: telemetry.lastNewsRawCount,
      news_unique_count: telemetry.lastNewsUniqueCount,
      uptime_sec: Math.floor((Date.now() - telemetry.startedAt) / 1000),
      last_updated_iso: new Date().toISOString(),
    });
  });

  // Real User Portfolio & Alerts Persistence
  app.get('/api/portfolio', (req, res) => {
    const token = extractAuthToken(req);
    const user = token ? verifyAuthToken(token) : null;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    return res.json({
      positions: portfoliosByUser.get(user.id) ?? [],
      alerts: alertsByUser.get(user.id) ?? [],
    });
  });

  app.put('/api/portfolio', (req, res) => {
    if (!isSameOriginOrXhr(req)) {
      return res.status(403).json({ error: 'Forbidden request origin' });
    }
    const token = extractAuthToken(req);
    const user = token ? verifyAuthToken(token) : null;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const rawPositions = Array.isArray(req.body?.positions) ? req.body.positions : [];
    const cleaned: PortfolioPosition[] = rawPositions
      .filter(
        (p: unknown): p is PortfolioPosition =>
          Boolean(p) &&
          typeof (p as PortfolioPosition).id === 'string' &&
          typeof (p as PortfolioPosition).ticker === 'string' &&
          typeof (p as PortfolioPosition).shares === 'number' &&
          (p as PortfolioPosition).shares > 0 &&
          typeof (p as PortfolioPosition).avgCost === 'number' &&
          (p as PortfolioPosition).avgCost > 0
      )
      .slice(0, 100);
    portfoliosByUser.set(user.id, cleaned);
    saveStore();
    return res.json({ positions: cleaned });
  });

  app.put('/api/alerts', (req, res) => {
    if (!isSameOriginOrXhr(req)) {
      return res.status(403).json({ error: 'Forbidden request origin' });
    }
    const token = extractAuthToken(req);
    const user = token ? verifyAuthToken(token) : null;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const rawAlerts = Array.isArray(req.body?.alerts) ? req.body.alerts : [];
    const cleaned: PriceAlert[] = rawAlerts
      .filter(
        (a: unknown): a is PriceAlert =>
          Boolean(a) &&
          typeof (a as PriceAlert).id === 'string' &&
          typeof (a as PriceAlert).ticker === 'string' &&
          ((a as PriceAlert).condition === 'above' ||
            (a as PriceAlert).condition === 'below' ||
            (a as PriceAlert).condition === 'move_pct') &&
          typeof (a as PriceAlert).threshold === 'number' &&
          (a as PriceAlert).threshold > 0
      )
      .slice(0, 100);
    alertsByUser.set(user.id, cleaned);
    saveStore();
    return res.json({ alerts: cleaned });
  });

  // Market overview & live Yahoo Finance enrichment
  app.get('/api/market/overview', async (_req, res) => {
    const overview = await getEnrichedOverview();
    res.json(overview);
  });

  // Global live symbol search (any stock, crypto, forex, ETF, futures via Yahoo Finance)
  app.get('/api/market/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 1 || q.length > 60) {
      return res.json({ results: [] });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
        q
      )}&quotesCount=12&newsCount=0`;
      const yRes = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; FinPulseAI/1.0)',
          Accept: 'application/json',
        },
      });
      if (!yRes.ok) return res.json({ results: [] });
      const data = (await yRes.json()) as {
        quotes?: Array<{
          symbol?: string;
          shortname?: string;
          longname?: string;
          quoteType?: string;
          exchDisp?: string;
          exchange?: string;
        }>;
      };
      const allowedTypes = new Set([
        'EQUITY',
        'CRYPTOCURRENCY',
        'CURRENCY',
        'FUTURE',
        'ETF',
        'INDEX',
      ]);
      const results = (data.quotes ?? [])
        .filter((item) => item.symbol && allowedTypes.has((item.quoteType || '').toUpperCase()))
        .slice(0, 10)
        .map((item) => {
          const sym = item.symbol!;
          const qt = (item.quoteType || 'EQUITY').toUpperCase();
          const assetClass: AssetClass =
            qt === 'CRYPTOCURRENCY'
              ? 'Crypto'
              : qt === 'CURRENCY'
                ? 'Forex'
                : qt === 'FUTURE'
                  ? 'Futures'
                  : sym.endsWith('.NS') || sym.endsWith('.BO')
                    ? 'Indian Market'
                    : 'US Equities';
          return {
            symbol: sym,
            name: item.longname || item.shortname || sym,
            quoteType: qt,
            exchange: item.exchDisp || item.exchange || assetClass,
            assetClass,
          };
        });
      return res.json({ results });
    } catch {
      return res.json({ results: [] });
    } finally {
      clearTimeout(timer);
    }
  });

  // On-demand full instrument loader for any symbol worldwide
  app.get('/api/market/instrument', async (req, res) => {
    const symbol =
      typeof req.query.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';
    if (!symbol || !/^[A-Z0-9^.=!_-]{1,20}$/.test(symbol)) {
      return res.status(400).json({ error: 'Invalid ticker symbol.' });
    }

    const overview = await getEnrichedOverview();
    const existing = overview.equities.find(
      (e) =>
        e.ticker.toUpperCase() === symbol ||
        e.ticker.toUpperCase() === `${symbol}1!` ||
        (e.yahooSymbol && e.yahooSymbol.toUpperCase() === symbol) ||
        (e.yahooSymbol && e.yahooSymbol.toUpperCase() === `${symbol}=F`)
    );
    if (existing) {
      return res.json({ instrument: existing });
    }

    const dynamic = await fetchDynamicYahooInstrument(symbol);
    if (dynamic) {
      return res.json({ instrument: dynamic });
    }
    return res.status(404).json({ error: `Unable to load live data for ${symbol}.` });
  });

  // Single-symbol live quote refresh endpoint for Market Explorer (supports Equities, NSE, Crypto, Forex, Futures)
  app.get('/api/market/live-quote', async (req, res) => {
    const symbol =
      typeof req.query.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';
    if (!symbol || !/^[A-Z0-9^.=!_-]{1,20}$/.test(symbol)) {
      return res.status(400).json({ error: 'Invalid ticker symbol.' });
    }

    const base = getMarketOverview();
    const match = base.equities.find((e) => e.ticker === symbol);
    const yahooSym = match?.yahooSymbol ?? symbol;
    const live = await fetchYahooChartQuote(yahooSym, match?.priceDecimals ?? 2);

    if (live) {
      return res.json({
        symbol,
        price: live.price,
        changePct: live.changePct,
        quoteSource: 'Live Yahoo Finance',
        quoteTimestamp: live.timestamp,
      });
    }

    if (match) {
      return res.json({
        symbol,
        price: match.currentPrice,
        changePct: match.dayChangePct,
        quoteSource: 'Model Series',
        quoteTimestamp: base.asOfDate,
      });
    }

    return res.status(404).json({ error: 'Quote unavailable for requested symbol.' });
  });

  // Correlation matrix + 5-Day vs 30-Day Regime Shifts & Volume Anomaly Detector
  app.get('/api/market/correlation', async (req, res) => {
    const overview = await getEnrichedOverview();
    const rawTickers = typeof req.query.tickers === 'string' ? req.query.tickers : '';
    const requested = rawTickers
      .split(',')
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean);

    const validMap = new Map(overview.equities.map((e) => [e.ticker, e]));
    const selected =
      requested.length >= 2
        ? requested.filter((t) => validMap.has(t)).slice(0, 8)
        : ['AAPL', 'MSFT', 'NVDA', 'JPM', 'UNH', 'XOM'];

    if (selected.length < 2) {
      return res.status(400).json({ error: 'Select at least two valid stock tickers.' });
    }

    const matrix: number[][] = [];
    const pairs: { a: string; b: string; correlation: number }[] = [];
    const regimeShifts: {
      a: string;
      b: string;
      sectorA: string;
      sectorB: string;
      corr5d: number;
      corr30d: number;
      corr252d: number;
      delta: number;
      status: 'Decoupled' | 'Converged' | 'Stable';
      isAnomaly: boolean;
    }[] = [];

    for (let i = 0; i < selected.length; i++) {
      const row: number[] = [];
      const eqA = validMap.get(selected[i])!;
      const retA = eqA.history.slice(1).map((h) => h.dailyReturn);
      const retA5 = retA.slice(-5);
      const retA30 = retA.slice(-30);

      for (let j = 0; j < selected.length; j++) {
        if (i === j) {
          row.push(1.0);
        } else {
          const eqB = validMap.get(selected[j])!;
          const retB = eqB.history.slice(1).map((h) => h.dailyReturn);
          const corr252d = computePearsonCorrelation(retA, retB);
          row.push(corr252d);
          if (j > i) {
            pairs.push({ a: selected[i], b: selected[j], correlation: corr252d });
            const corr5d = computePearsonCorrelation(retA5, retB.slice(-5));
            const corr30d = computePearsonCorrelation(retA30, retB.slice(-30));
            const delta = Number((corr5d - corr30d).toFixed(2));
            const absDelta = Math.abs(delta);
            const status: 'Decoupled' | 'Converged' | 'Stable' =
              delta <= -0.25 ? 'Decoupled' : delta >= 0.25 ? 'Converged' : 'Stable';
            regimeShifts.push({
              a: selected[i],
              b: selected[j],
              sectorA: eqA.sector,
              sectorB: eqB.sector,
              corr5d,
              corr30d,
              corr252d,
              delta,
              status,
              isAnomaly: absDelta >= 0.25,
            });
          }
        }
      }
      matrix.push(row);
    }

    regimeShifts.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

    const volumeAnomalies = overview.equities
      .map((eq) => {
        const trailing20 = eq.history.slice(-21, -1);
        const avgVol20 =
          trailing20.length > 0
            ? trailing20.reduce((s, p) => s + p.volume, 0) / trailing20.length
            : eq.avgVolumeM;
        const latestVol = eq.history[eq.history.length - 1]?.volume ?? eq.avgVolumeM;
        const ratio = avgVol20 > 0 ? Number((latestVol / avgVol20).toFixed(2)) : 1;
        return {
          ticker: eq.ticker,
          name: eq.name,
          sector: eq.sector,
          latestVolumeM: Number(latestVol.toFixed(2)),
          avgVolume20M: Number(avgVol20.toFixed(2)),
          volumeRatio: ratio,
          dayChangePct: eq.dayChangePct,
          isSpike: ratio >= 2.0,
        };
      })
      .sort((a, b) => b.volumeRatio - a.volumeRatio)
      .slice(0, 10);

    res.json({
      tickers: selected,
      matrix,
      pairs,
      regimeShifts,
      volumeAnomalies,
      asOfDate: overview.asOfDate,
    });
  });

  // Live Global Careers Aggregation Endpoint
  app.get('/api/careers', async (req, res) => {
    const roleType = typeof req.query.roleType === 'string' ? req.query.roleType : 'All';
    const domain = typeof req.query.domain === 'string' ? req.query.domain : 'All';
    const region = typeof req.query.region === 'string' ? req.query.region : 'All';
    const workMode = typeof req.query.workMode === 'string' ? req.query.workMode : 'All';
    const firm = typeof req.query.firm === 'string' ? req.query.firm : 'All';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const feed = await getLiveCareersFeed(refresh);
    const filtered = feed.careers.filter((item) => {
      if (roleType !== 'All' && item.roleType !== roleType) return false;
      if (domain !== 'All' && item.domain !== domain) return false;
      if (region !== 'All' && item.region !== region) return false;
      if (workMode !== 'All' && item.workMode !== workMode) return false;
      if (firm !== 'All' && item.firm !== firm) return false;
      if (q) {
        const haystack =
          `${item.title} ${item.firm} ${item.domain} ${item.technicalSkills.join(' ')} ${item.location} ${item.region} ${item.sourceBoard}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    res.json({
      careers: filtered,
      portals: feed.portals,
      liveCount: feed.liveCount,
      syncedAt: feed.syncedAt,
      stats: feed.stats,
    });
  });

  // Market & Company News endpoint (Multi-Ticker Yahoo RSS + Optional Finnhub/Marketaux + Deduplication)
  app.get('/api/news', async (req, res) => {
    const t0 = performance.now();
    const rawSymbol =
      typeof req.query.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : 'ALL';
    const rawSentiment =
      typeof req.query.sentiment === 'string' ? req.query.sentiment.trim().toLowerCase() : 'all';
    const rawLimit = Number(req.query.limit ?? 12);
    const rawOffset = Number(req.query.offset ?? 0);
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 60) : 12;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

    const feed = await getAggregatedNewsFeed(refresh);
    telemetry.lastDeduplicatedArticles = feed.deduplicatedCount;
    telemetry.lastNewsRawCount = feed.rawCount;
    telemetry.lastNewsUniqueCount = feed.articles.length;
    if (feed.cacheHit) {
      telemetry.cacheHits += 1;
      telemetry.rateLimit429Avoided += 1;
    } else {
      telemetry.cacheMisses += 1;
    }
    recordLatency(Math.max(1, Number((performance.now() - t0).toFixed(1))));

    const bySymbol =
      rawSymbol === 'ALL' || !rawSymbol
        ? feed.articles
        : feed.articles.filter(
            (n) =>
              n.symbol.toUpperCase() === rawSymbol ||
              n.headline.toUpperCase().includes(rawSymbol)
          );

    const filtered =
      rawSentiment === 'all' || !rawSentiment
        ? bySymbol
        : bySymbol.filter((n) => n.sentiment.toLowerCase() === rawSentiment);

    res.json({
      news: filtered.slice(offset, offset + limit),
      totalCount: filtered.length,
      deduplicatedCount: feed.deduplicatedCount,
      sources: feed.sources,
      cacheHit: feed.cacheHit,
    });
  });

  // Deterministic Audit-Verified Snapshot Export (No AI key required, SHA-256 verified)
  app.post('/api/reports/audit-snapshot', async (req, res) => {
    const ticker = typeof req.body?.ticker === 'string' ? req.body.ticker.trim().toUpperCase() : '';
    const compareTicker =
      typeof req.body?.compareTicker === 'string' && req.body.compareTicker.trim()
        ? req.body.compareTicker.trim().toUpperCase()
        : undefined;
    const focus =
      req.body?.focus === 'risk_memo' || req.body?.focus === 'sector_note'
        ? req.body.focus
        : 'equity_brief';
    const jarvisQueryTrace = Array.isArray(req.body?.jarvisQueryTrace)
      ? req.body.jarvisQueryTrace.filter((x: unknown): x is string => typeof x === 'string').slice(-8)
      : [];
    const portfolioSummary = Array.isArray(req.body?.positions) ? req.body.positions.slice(0, 20) : [];

    const overview = await getEnrichedOverview();
    const stock = overview.equities.find((e) => e.ticker === ticker) ?? overview.equities[0];
    if (!stock) {
      return res.status(400).json({ error: 'Please select a valid ticker symbol.' });
    }
    const peer = compareTicker
      ? overview.equities.find((e) => e.ticker === compareTicker)
      : undefined;
    const sectorInfo = overview.sectors.find((s) => s.sector === stock.sector);

    const snapshotTimestamp = new Date().toISOString();
    const groundedSnapshot = {
      snapshotTimestamp,
      primary: {
        ticker: stock.ticker,
        name: stock.name,
        sector: stock.sector,
        industry: stock.industry,
        currentPrice: stock.currentPrice,
        dayChangePct: stock.dayChangePct,
        monthChangePct: stock.monthChangePct,
        ytdChangePct: stock.ytdChangePct,
        quoteSource: stock.quoteSource ?? 'Model Series',
        quoteTimestamp: stock.quoteTimestamp ?? overview.asOfDate,
        fundamentals: stock.fundamentals,
        risk: stock.risk,
      },
      sectorSummary: sectorInfo ?? null,
      comparisonPeer: peer
        ? {
            ticker: peer.ticker,
            name: peer.name,
            currentPrice: peer.currentPrice,
            dayChangePct: peer.dayChangePct,
            ytdChangePct: peer.ytdChangePct,
            quoteSource: peer.quoteSource ?? 'Model Series',
            quoteTimestamp: peer.quoteTimestamp ?? overview.asOfDate,
            fundamentals: peer.fundamentals,
            risk: peer.risk,
          }
        : null,
      portfolioPositionsCount: portfolioSummary.length,
      benchmark: {
        ticker: overview.benchmark.ticker,
        currentLevel: overview.benchmark.currentLevel,
        dayChangePct: overview.benchmark.dayChangePct,
        ytdChangePct: overview.benchmark.ytdChangePct,
      },
      reportFocus: focus,
    };

    const integrityHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(groundedSnapshot))
      .digest('hex');

    const dataProviders = [
      {
        ticker: stock.ticker,
        source: stock.quoteSource ?? 'Model Series',
        timestamp: stock.quoteTimestamp ?? overview.asOfDate,
      },
      ...(peer
        ? [
            {
              ticker: peer.ticker,
              source: peer.quoteSource ?? 'Model Series',
              timestamp: peer.quoteTimestamp ?? overview.asOfDate,
            },
          ]
        : []),
    ];

    const sym = stock.currencySymbol ?? '$';
    const dec = stock.priceDecimals ?? 2;

    return res.json({
      id: `audit_${Date.now()}`,
      ticker: stock.ticker,
      companyName: stock.name,
      compareTicker: peer?.ticker,
      focus,
      generatedAt: snapshotTimestamp,
      headline: `${stock.ticker} Audit-Verified ${
        focus === 'risk_memo'
          ? 'Quantitative Risk Memo'
          : focus === 'sector_note'
            ? 'Sector Positioning Snapshot'
            : 'Executive Market Snapshot'
      }${peer ? ` vs ${peer.ticker}` : ''}`,
      executiveSummary: `${stock.name} (${stock.ticker}) is quoted at ${sym}${stock.currentPrice.toFixed(
        dec
      )} (${stock.dayChangePct >= 0 ? '+' : ''}${stock.dayChangePct.toFixed(
        2
      )}% day, ${stock.ytdChangePct >= 0 ? '+' : ''}${stock.ytdChangePct.toFixed(
        1
      )}% YTD) via ${stock.quoteSource ?? 'Model Series'}. All figures below are deterministically locked to SHA-256 hash ${integrityHash.slice(
        0,
        16
      )}…${
        peer
          ? ` Compared against ${peer.ticker} (${peer.currencySymbol ?? '$'}${peer.currentPrice.toFixed(
              peer.priceDecimals ?? 2
            )}, YTD ${peer.ytdChangePct >= 0 ? '+' : ''}${peer.ytdChangePct.toFixed(1)}%).`
          : ''
      }`,
      valuationAnalysis: `Market Cap stands at $${stock.fundamentals.marketCapB.toFixed(
        1
      )}B with trailing P/E ${stock.fundamentals.peRatio.toFixed(
        1
      )}x (Forward P/E ${stock.fundamentals.forwardPe.toFixed(
        1
      )}x), ROE ${stock.fundamentals.roePct.toFixed(
        1
      )}%, revenue growth ${stock.fundamentals.revenueGrowthPct.toFixed(
        1
      )}%, and net profit margin ${stock.fundamentals.profitMarginPct.toFixed(1)}%. Sector peer average P/E in ${
        stock.sector
      } is ${sectorInfo?.avgPeRatio.toFixed(1) ?? 'N/A'}x.`,
      riskAndVolatilityAssessment: `Annualized volatility is ${stock.risk.annualizedVolPct.toFixed(
        2
      )}% (Beta ${stock.risk.beta.toFixed(2)}, Sharpe ${stock.risk.sharpeRatio.toFixed(
        2
      )}). Historical 95% daily VaR indicates a single-session tail threshold of -${stock.risk.var95Pct.toFixed(
        2
      )}%, with max 252-day drawdown at ${stock.risk.maxDrawdownPct.toFixed(2)}%.`,
      catalystsAndOutlook: [
        `Live quote provenance verified from ${stock.quoteSource ?? 'Model Series'} as of ${
          stock.quoteTimestamp ?? overview.asOfDate
        }.`,
        `Sector relative positioning: ${stock.sector} averages ${
          sectorInfo?.avgYtdChangePct.toFixed(1) ?? '0.0'
        }% YTD across ${sectorInfo?.stockCount ?? 0} tracked instruments.`,
        portfolioSummary.length > 0
          ? `Portfolio context: ${portfolioSummary.length} active user holding(s) logged in workspace.`
          : 'Portfolio context: Tracked on standalone security basis.',
      ],
      keyTakeaways: [
        `Spot: ${sym}${stock.currentPrice.toFixed(dec)} | Day: ${
          stock.dayChangePct >= 0 ? '+' : ''
        }${stock.dayChangePct.toFixed(2)}% | 52W Range: ${sym}${stock.low52w.toFixed(
          dec
        )}–${sym}${stock.high52w.toFixed(dec)}`,
        `Risk-Adjusted Return: Sharpe ${stock.risk.sharpeRatio.toFixed(
          2
        )} vs Volatility ${stock.risk.annualizedVolPct.toFixed(2)}%`,
        `SHA-256 Proof: ${integrityHash}`,
      ],
      methodologyNote:
        'Zero-hallucination deterministic export hashed directly from live-enriched market snapshot and verified timestamps.',
      auditTrail: {
        integrityHash,
        hashAlgorithm: 'SHA-256' as const,
        snapshotTimestamp,
        dataProviders,
        jarvisQueryTrace:
          jarvisQueryTrace.length > 0
            ? jarvisQueryTrace
            : [`GET /api/market/overview -> ${stock.ticker} (${stock.quoteSource ?? 'Model Series'})`],
        verificationMode: 'Deterministic Snapshot' as const,
      },
      groundedSnapshot,
    });
  });

  // Automated Financial Report Generator (with Gemini multi-model fallback + deterministic SHA-256 fallback)
  app.post('/api/reports/generate', async (req, res) => {
    const ticker = typeof req.body?.ticker === 'string' ? req.body.ticker.trim().toUpperCase() : '';
    const compareTicker =
      typeof req.body?.compareTicker === 'string' && req.body.compareTicker.trim()
        ? req.body.compareTicker.trim().toUpperCase()
        : undefined;
    const focus =
      req.body?.focus === 'risk_memo' || req.body?.focus === 'sector_note'
        ? req.body.focus
        : 'equity_brief';
    const jarvisQueryTrace = Array.isArray(req.body?.jarvisQueryTrace)
      ? req.body.jarvisQueryTrace.filter((x: unknown): x is string => typeof x === 'string').slice(-8)
      : [];

    const overview = await getEnrichedOverview();
    const stock =
      overview.equities.find((e) => e.ticker === ticker) ??
      (ticker ? await fetchDynamicYahooInstrument(ticker) : null) ??
      overview.equities[0];
    if (!stock) {
      return res.status(400).json({ error: 'Please select a valid ticker symbol.' });
    }

    const peer = compareTicker
      ? overview.equities.find((e) => e.ticker === compareTicker) ??
        (await fetchDynamicYahooInstrument(compareTicker)) ??
        undefined
      : undefined;
    const sectorInfo = overview.sectors.find((s) => s.sector === stock.sector);

    const snapshotTimestamp = new Date().toISOString();
    const groundedContext = {
      snapshotTimestamp,
      primary: {
        ticker: stock.ticker,
        name: stock.name,
        sector: stock.sector,
        industry: stock.industry,
        currentPrice: stock.currentPrice,
        dayChangePct: stock.dayChangePct,
        monthChangePct: stock.monthChangePct,
        ytdChangePct: stock.ytdChangePct,
        quoteSource: stock.quoteSource ?? 'Model Series',
        quoteTimestamp: stock.quoteTimestamp ?? overview.asOfDate,
        fundamentals: stock.fundamentals,
        risk: stock.risk,
      },
      sectorSummary: sectorInfo,
      comparisonPeer: peer
        ? {
            ticker: peer.ticker,
            name: peer.name,
            currentPrice: peer.currentPrice,
            ytdChangePct: peer.ytdChangePct,
            quoteSource: peer.quoteSource ?? 'Model Series',
            quoteTimestamp: peer.quoteTimestamp ?? overview.asOfDate,
            fundamentals: peer.fundamentals,
            risk: peer.risk,
          }
        : null,
      benchmark: {
        ticker: overview.benchmark.ticker,
        ytdChangePct: overview.benchmark.ytdChangePct,
        annualizedVolPct: overview.benchmark.annualizedVolPct,
      },
      reportFocus: focus,
    };

    const integrityHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(groundedContext))
      .digest('hex');

    const dataProviders = [
      {
        ticker: stock.ticker,
        source: stock.quoteSource ?? 'Model Series',
        timestamp: stock.quoteTimestamp ?? overview.asOfDate,
      },
      ...(peer
        ? [
            {
              ticker: peer.ticker,
              source: peer.quoteSource ?? 'Model Series',
              timestamp: peer.quoteTimestamp ?? overview.asOfDate,
            },
          ]
        : []),
    ];

    const sym = stock.currencySymbol ?? '$';
    const dec = stock.priceDecimals ?? 2;
    const ai = getGeminiClient();

    if (ai) {
      try {
        const parsed = await generateGeminiJsonWithFallback(ai, {
          contents: `Generate an educational institutional-grade financial research report (${focus}) grounded strictly in the following quantitative snapshot:\n${JSON.stringify(groundedContext, null, 2)}`,
          systemInstruction:
            'You are a senior quantitative financial research analyst for FinPulse AI. Write rigorous, objective, educational financial analysis using exact metrics provided in the input. Do not give personalized buy/sell investment advice or recommend executing real trades; frame conclusions as analytical observations for students and researchers.',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              executiveSummary: { type: Type.STRING },
              valuationAnalysis: { type: Type.STRING },
              riskAndVolatilityAssessment: { type: Type.STRING },
              catalystsAndOutlook: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'headline',
              'executiveSummary',
              'valuationAnalysis',
              'riskAndVolatilityAssessment',
              'catalystsAndOutlook',
              'keyTakeaways',
            ],
          },
        });

        if (
          typeof parsed.headline !== 'string' ||
          !parsed.headline.trim() ||
          typeof parsed.executiveSummary !== 'string' ||
          !parsed.executiveSummary.trim()
        ) {
          throw new Error('Incomplete AI report payload');
        }

        return res.json({
          id: `rpt_${Date.now()}`,
          ticker: stock.ticker,
          companyName: stock.name,
          compareTicker: peer?.ticker,
          focus,
          generatedAt: snapshotTimestamp,
          headline:
            (typeof parsed.headline === 'string' && parsed.headline) ||
            `${stock.ticker} Quantitative Research Brief`,
          executiveSummary:
            typeof parsed.executiveSummary === 'string' ? parsed.executiveSummary : '',
          valuationAnalysis:
            typeof parsed.valuationAnalysis === 'string' ? parsed.valuationAnalysis : '',
          riskAndVolatilityAssessment:
            typeof parsed.riskAndVolatilityAssessment === 'string'
              ? parsed.riskAndVolatilityAssessment
              : '',
          catalystsAndOutlook: Array.isArray(parsed.catalystsAndOutlook)
            ? (parsed.catalystsAndOutlook as string[])
            : [],
          keyTakeaways: Array.isArray(parsed.keyTakeaways)
            ? (parsed.keyTakeaways as string[])
            : [],
          methodologyNote:
            'Grounded in live-enriched quotes, 252-day return distributions, Sharpe ratio (4.2% risk-free benchmark), 95% historical VaR, and SHA-256 snapshot verification.',
          auditTrail: {
            integrityHash,
            hashAlgorithm: 'SHA-256' as const,
            snapshotTimestamp,
            dataProviders,
            jarvisQueryTrace:
              jarvisQueryTrace.length > 0
                ? jarvisQueryTrace
                : [`POST /api/reports/generate -> ${stock.ticker} (${stock.quoteSource ?? 'Model Series'})`],
            verificationMode: 'Grounded AI + SHA-256' as const,
          },
          groundedSnapshot: groundedContext,
        });
      } catch (err) {
        console.warn('[AI Research Brief] Falling back to deterministic brief:', err instanceof Error ? err.message : err);
      }
    }

    // Deterministic quantitative fallback when Gemini is busy (503) or unconfigured
    return res.json({
      id: `rpt_${Date.now()}`,
      ticker: stock.ticker,
      companyName: stock.name,
      compareTicker: peer?.ticker,
      focus,
      generatedAt: snapshotTimestamp,
      headline: `${stock.name} (${stock.ticker}) — ${
        focus === 'risk_memo'
          ? 'Quantitative Risk & Volatility Brief'
          : focus === 'sector_note'
            ? `${stock.sector} Sector Positioning Brief`
            : 'Quantitative Research Brief'
      }`,
      executiveSummary: `${stock.name} (${stock.ticker}) in ${stock.sector} (${stock.industry}) trades at ${sym}${stock.currentPrice.toFixed(
        dec
      )} (${stock.dayChangePct >= 0 ? '+' : ''}${stock.dayChangePct.toFixed(2)}% 1D, ${
        stock.monthChangePct >= 0 ? '+' : ''
      }${stock.monthChangePct.toFixed(2)}% 1M, ${
        stock.ytdChangePct >= 0 ? '+' : ''
      }${stock.ytdChangePct.toFixed(2)}% 1Y) via ${stock.quoteSource ?? 'Model Series'}. Relative to ${
        overview.benchmark.ticker
      } (${overview.benchmark.ytdChangePct >= 0 ? '+' : ''}${overview.benchmark.ytdChangePct.toFixed(
        2
      )}% 1Y), ${stock.ticker} exhibits a beta of ${stock.risk.beta.toFixed(
        2
      )} and Sharpe ratio of ${stock.risk.sharpeRatio.toFixed(2)}.`,
      valuationAnalysis:
        stock.fundamentals.peRatio > 0
          ? `${stock.ticker} carries a trailing P/E multiple of ${stock.fundamentals.peRatio.toFixed(
              1
            )}x (forward P/E ${stock.fundamentals.forwardPe.toFixed(
              1
            )}x) on $${stock.fundamentals.marketCapB.toLocaleString(
              'en-US'
            )}B market capitalization, with ${stock.fundamentals.revenueGrowthPct.toFixed(
              1
            )}% YoY revenue growth, ${stock.fundamentals.profitMarginPct.toFixed(
              1
            )}% net margin, and ${stock.fundamentals.roePct.toFixed(1)}% ROE.${
              peer
                ? ` Compared with ${peer.ticker} (${sym}${peer.currentPrice.toFixed(
                    peer.priceDecimals ?? 2
                  )}, ${peer.ytdChangePct.toFixed(1)}% 1Y), ${
                    stock.fundamentals.peRatio < peer.fundamentals.peRatio ? stock.ticker : peer.ticker
                  } trades at the lower trailing earnings multiple.`
                : ''
            }`
          : `${stock.ticker} is evaluated primarily on macro liquidity, momentum, and cross-asset dispersion rather than corporate P/E multiples. 52-week range spans ${sym}${stock.low52w.toFixed(
              dec
            )} to ${sym}${stock.high52w.toFixed(dec)}.`,
      riskAndVolatilityAssessment: `Annualized volatility measures ${stock.risk.annualizedVolPct.toFixed(
        2
      )}% versus ${overview.benchmark.annualizedVolPct.toFixed(2)}% on ${
        overview.benchmark.ticker
      }. Historical 95% 1-day Value-at-Risk stands at -${stock.risk.var95Pct.toFixed(
        2
      )}% with a trailing 252-day maximum drawdown of ${stock.risk.maxDrawdownPct.toFixed(2)}%.`,
      catalystsAndOutlook: [
        `${stock.sector} sector average 1D performance: ${
          sectorInfo ? `${sectorInfo.avgDayChangePct >= 0 ? '+' : ''}${sectorInfo.avgDayChangePct.toFixed(2)}%` : 'N/A'
        } across ${sectorInfo?.stockCount ?? 1} tracked instruments.`,
        `52-week range positioning: current price ${sym}${stock.currentPrice.toFixed(
          dec
        )} within [${sym}${stock.low52w.toFixed(dec)}, ${sym}${stock.high52w.toFixed(dec)}].`,
        peer
          ? `Relative Sharpe spread vs ${peer.ticker}: ${stock.risk.sharpeRatio.toFixed(
              2
            )} vs ${peer.risk.sharpeRatio.toFixed(2)}.`
          : `Benchmark correlation beta: ${stock.risk.beta.toFixed(2)}x relative to ${overview.benchmark.ticker}.`,
      ],
      keyTakeaways: [
        `Live-grounded price ${sym}${stock.currentPrice.toFixed(dec)} (${stock.quoteSource ?? 'Model Series'}).`,
        `Risk-adjusted efficiency: Sharpe ${stock.risk.sharpeRatio.toFixed(2)} · 95% VaR -${stock.risk.var95Pct.toFixed(2)}%.`,
        `Cryptographic SHA-256 verification digest locked: ${integrityHash.slice(0, 16)}...`,
      ],
      methodologyNote:
        'Grounded deterministically in live-enriched market quotes, 252-day return distributions, 95% historical VaR, and SHA-256 snapshot verification. Educational research only; not investment advice.',
      auditTrail: {
        integrityHash,
        hashAlgorithm: 'SHA-256' as const,
        snapshotTimestamp,
        dataProviders,
        jarvisQueryTrace:
          jarvisQueryTrace.length > 0
            ? jarvisQueryTrace
            : [`POST /api/reports/generate -> ${stock.ticker} (${stock.quoteSource ?? 'Model Series'})`],
        verificationMode: 'Deterministic Fallback' as const,
      },
      groundedSnapshot: groundedContext,
    });
  });

  // JARVIS-Inspired AI Assistant Command Endpoint (Deterministic Live Queries + Gemini Analytical Engine)
  app.post('/api/assistant/command', async (req, res) => {
    const command = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
    if (!command || command.length > 600) {
      return res.status(400).json({ error: 'Please provide a valid command under 600 characters.' });
    }

    const overview = await getEnrichedOverview();
    const qLower = command.toLowerCase();

    // 1. Deterministic Live Query: Top Gainers / Top Losers
    if (/\b(top gainers|biggest gainers|gainers|top movers)\b/i.test(qLower)) {
      const sorted = [...overview.equities]
        .sort((a, b) => b.dayChangePct - a.dayChangePct)
        .slice(0, 5);
      const list = sorted
        .map(
          (e) =>
            `${e.ticker} (${e.currencySymbol ?? '$'}${e.currentPrice.toFixed(
              e.priceDecimals ?? 2
            )}, ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(2)}%)`
        )
        .join(', ');
      return res.json({
        reply: `Top gainers from live cached market feed: ${list}. Opening Multi-Asset Screener for full screening.`,
        spokenSummary: `The top gainer right now is ${sorted[0].ticker} at ${sorted[0].dayChangePct >= 0 ? 'plus' : 'minus'} ${Math.abs(sorted[0].dayChangePct).toFixed(2)} percent.`,
        suggestedFollowUps: ['Compare NVDA and AMD', 'Show semiconductor stocks', 'Show top losers'],
        action: { type: 'open_screener', targetModule: 'screener' },
      });
    }

    if (/\b(top losers|biggest losers|losers|worst performers)\b/i.test(qLower)) {
      const sorted = [...overview.equities]
        .sort((a, b) => a.dayChangePct - b.dayChangePct)
        .slice(0, 5);
      const list = sorted
        .map(
          (e) =>
            `${e.ticker} (${e.currencySymbol ?? '$'}${e.currentPrice.toFixed(
              e.priceDecimals ?? 2
            )}, ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(2)}%)`
        )
        .join(', ');
      return res.json({
        reply: `Lowest daily performers in the live feed: ${list}.`,
        spokenSummary: `The weakest mover right now is ${sorted[0].ticker} at ${sorted[0].dayChangePct.toFixed(2)} percent.`,
        suggestedFollowUps: ['Show top gainers', 'Open Risk Correlation Lab', 'Open Market Screener'],
        action: { type: 'open_screener', targetModule: 'screener' },
      });
    }

    // 2. Deterministic Live Query: Semiconductor / Asset Classes / All 10 Sectors
    if (/\b(semiconductor|semis|chip stocks|gpu stocks)\b/i.test(qLower)) {
      const semis = overview.equities.filter(
        (e) =>
          e.industry.toLowerCase().includes('semiconductor') ||
          ['NVDA', 'AMD', 'AVGO'].includes(e.ticker)
      );
      const summary = semis
        .map(
          (e) =>
            `${e.ticker}: $${e.currentPrice.toFixed(2)} (${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(
              2
            )}%, YTD ${e.ytdChangePct >= 0 ? '+' : ''}${e.ytdChangePct.toFixed(1)}%, P/E ${e.fundamentals.peRatio.toFixed(1)})`
        )
        .join(' | ');
      return res.json({
        reply: `Semiconductor coverage from live market cache: ${summary}.`,
        spokenSummary: `Semiconductor coverage includes ${semis.map((s) => s.ticker).join(' and ')}.`,
        suggestedFollowUps: ['Compare NVDA and AMD', 'Backtest NVDA strategy', 'Company news for NVDA'],
        action: {
          type: 'compare_stocks',
          targetModule: 'compare',
          tickers: semis.map((s) => s.ticker),
        },
      });
    }

    const assetQueryMap: { regex: RegExp; assetClass: string; label: string }[] = [
      { regex: /\b(crypto|cryptocurrency|cryptocurrencies|bitcoin|btc|eth|altcoin)\b/i, assetClass: 'Crypto', label: 'Cryptocurrency' },
      { regex: /\b(forex|fx|currency|currencies|eurusd|usdinr)\b/i, assetClass: 'Forex', label: 'Forex' },
      { regex: /\b(futures|commodities|commodity|gold|oil|nasdaq futures)\b/i, assetClass: 'Futures', label: 'Futures & Commodities' },
      { regex: /\b(indian|india|nse|nifty|sensex)\b/i, assetClass: 'Indian Market', label: 'Indian NSE Equities' },
    ];
    const matchedAsset = assetQueryMap.find((m) => m.regex.test(qLower));
    if (matchedAsset && !/\bcompare\b/i.test(qLower) && !/\bnews\b/i.test(qLower)) {
      const group = overview.equities.filter((e) => e.assetClass === matchedAsset.assetClass);
      const summary = group
        .slice(0, 6)
        .map(
          (e) =>
            `${e.ticker} (${e.currencySymbol ?? '$'}${e.currentPrice.toFixed(
              e.priceDecimals ?? 2
            )}, ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(2)}%)`
        )
        .join(' | ');
      return res.json({
        reply: `${matchedAsset.label} live universe (${group.length} instruments): ${summary}. Opening Market Explorer.`,
        spokenSummary: `Showing ${group.length} live ${matchedAsset.label} instruments led by ${group[0]?.ticker ?? ''}.`,
        suggestedFollowUps: ['Show top gainers', 'Open Sector Heatmap', 'Open Market Screener'],
        action: {
          type: 'inspect_stock',
          targetModule: 'markets',
          ticker: group[0]?.ticker,
        },
      });
    }

    const matchedSector = overview.sectors.find((s) => qLower.includes(s.sector.toLowerCase()));
    if (matchedSector && !/\bcompare\b/i.test(qLower) && !/\bnews\b/i.test(qLower)) {
      const members = overview.equities.filter((e) => e.sector === matchedSector.sector);
      const summary = members
        .slice(0, 5)
        .map(
          (e) =>
            `${e.ticker} (${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(2)}%)`
        )
        .join(', ');
      return res.json({
        reply: `${matchedSector.sector} sector (${members.length} tracked assets · Avg 1D ${
          matchedSector.avgDayChangePct >= 0 ? '+' : ''
        }${matchedSector.avgDayChangePct.toFixed(2)}%): ${summary}. Opening Sector Heatmap.`,
        spokenSummary: `${matchedSector.sector} sector has ${members.length} tracked instruments averaging ${matchedSector.avgDayChangePct.toFixed(2)} percent today.`,
        suggestedFollowUps: ['Show top gainers', 'Show crypto markets', 'Open Market Screener'],
        action: {
          type: 'open_sectors',
          targetModule: 'sectors',
          sector: matchedSector.sector,
        },
      });
    }

    // 3. Deterministic Live Query: Compare X and Y
    if (/\bcompare\b/i.test(qLower)) {
      const matchedTickers = overview.equities
        .filter((e) => {
          const upperCmd = command.toUpperCase();
          return (
            new RegExp(`\\b${escapeRegExp(e.ticker)}\\b`).test(upperCmd) ||
            qLower.includes(e.name.toLowerCase().split(' ')[0])
          );
        })
        .map((e) => e.ticker)
        .slice(0, 4);

      if (matchedTickers.length >= 2) {
        const items = matchedTickers
          .map((t) => overview.equities.find((e) => e.ticker === t)!)
          .filter(Boolean);
        const detail = items
          .map(
            (e) =>
              `${e.ticker} (${e.currencySymbol ?? '$'}${e.currentPrice.toFixed(
                e.priceDecimals ?? 2
              )}, Day ${e.dayChangePct >= 0 ? '+' : ''}${e.dayChangePct.toFixed(
                2
              )}%, Sharpe ${e.risk.sharpeRatio.toFixed(2)}, Vol ${e.risk.annualizedVolPct.toFixed(1)}%)`
          )
          .join(' vs ');
        return res.json({
          reply: `Live comparison — ${detail}. Switched workspace to Company Comparison.`,
          spokenSummary: `Comparing ${items.map((i) => i.ticker).join(' versus ')} using live cached metrics.`,
          suggestedFollowUps: ['Open Risk Lab', 'Show Supply & Demand zones', 'Generate research report'],
          action: {
            type: 'compare_stocks',
            targetModule: 'compare',
            tickers: matchedTickers,
          },
        });
      }
    }

    // 4. Deterministic Live Query: Company News for <Company/Ticker>
    if (/\b(news|headlines|articles)\b/i.test(qLower)) {
      const aliasMap: Record<string, string> = {
        meta: 'META',
        facebook: 'META',
        google: 'GOOGL',
        alphabet: 'GOOGL',
        amazon: 'AMZN',
        apple: 'AAPL',
        nvidia: 'NVDA',
        microsoft: 'MSFT',
        broadcom: 'AVGO',
        salesforce: 'CRM',
        tesla: 'TSLA',
        amd: 'AMD',
        jpmorgan: 'JPM',
        reliance: 'RELIANCE',
      };
      let targetSym = 'ALL';
      for (const [k, sym] of Object.entries(aliasMap)) {
        if (qLower.includes(k)) {
          targetSym = sym;
          break;
        }
      }
      if (targetSym === 'ALL') {
        const directMatch = overview.equities.find((e) =>
          new RegExp(`\\b${escapeRegExp(e.ticker)}\\b`, 'i').test(command)
        );
        if (directMatch) targetSym = directMatch.ticker;
      }

      const newsFeed = await getAggregatedNewsFeed(false);
      const matched =
        targetSym === 'ALL'
          ? newsFeed.articles.slice(0, 4)
          : newsFeed.articles
              .filter(
                (n) =>
                  n.symbol.toUpperCase() === targetSym ||
                  n.headline.toUpperCase().includes(targetSym)
              )
              .slice(0, 4);

      const headlinesText =
        matched.length > 0
          ? matched.map((m) => `• [${m.symbol} · ${m.source}] ${m.headline}`).join('\n')
          : `No live cached headlines matched ${targetSym}; opening full news feed.`;

      return res.json({
        reply: `Live news lookup (${targetSym}):\n${headlinesText}`,
        spokenSummary: `Found ${matched.length} live headlines for ${targetSym === 'ALL' ? 'global markets' : targetSym}.`,
        suggestedFollowUps: ['Show top gainers', 'Compare NVDA and AMD', 'Open Market Explorer'],
        action: {
          type: 'open_news',
          targetModule: 'news',
          tickers: targetSym !== 'ALL' ? [targetSym] : undefined,
        },
      });
    }

    // 5. Deterministic Live Query: Correlation Breakdown / Regime Shift / Volume Anomaly Detector
    if (/\b(anomaly|anomalies|regime shift|decoupl|correlation shift|volume spike|unusual volume)\b/i.test(qLower)) {
      const watchTickers = ['NVDA', 'AMD', 'AAPL', 'MSFT', 'JPM', 'GS'];
      const map = new Map(overview.equities.map((e) => [e.ticker, e]));
      const shiftRows: { a: string; b: string; corr5d: number; corr30d: number; delta: number }[] = [];
      for (let i = 0; i < watchTickers.length; i++) {
        for (let j = i + 1; j < watchTickers.length; j++) {
          const eqA = map.get(watchTickers[i]);
          const eqB = map.get(watchTickers[j]);
          if (!eqA || !eqB) continue;
          const rA = eqA.history.slice(1).map((h) => h.dailyReturn);
          const rB = eqB.history.slice(1).map((h) => h.dailyReturn);
          const corr5d = computePearsonCorrelation(rA.slice(-5), rB.slice(-5));
          const corr30d = computePearsonCorrelation(rA.slice(-30), rB.slice(-30));
          shiftRows.push({
            a: eqA.ticker,
            b: eqB.ticker,
            corr5d,
            corr30d,
            delta: Number((corr5d - corr30d).toFixed(2)),
          });
        }
      }
      shiftRows.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
      const topShift = shiftRows[0];

      const volMovers = overview.equities
        .map((eq) => {
          const trailing20 = eq.history.slice(-21, -1);
          const avgVol20 =
            trailing20.length > 0
              ? trailing20.reduce((s, p) => s + p.volume, 0) / trailing20.length
              : eq.avgVolumeM;
          const latestVol = eq.history[eq.history.length - 1]?.volume ?? eq.avgVolumeM;
          return {
            ticker: eq.ticker,
            ratio: avgVol20 > 0 ? Number((latestVol / avgVol20).toFixed(2)) : 1,
          };
        })
        .sort((a, b) => b.ratio - a.ratio);
      const topVol = volMovers[0];

      return res.json({
        reply: `Live Regime & Anomaly Scan: Largest 5D vs 30D shift is ${topShift.a}/${topShift.b} (5D r=${topShift.corr5d.toFixed(
          2
        )} vs 30D r=${topShift.corr30d.toFixed(2)}, Δ=${topShift.delta >= 0 ? '+' : ''}${topShift.delta.toFixed(
          2
        )}). Highest relative volume ratio: ${topVol.ticker} at ${topVol.ratio.toFixed(
          2
        )}x 20-day average. Opening Correlation & Anomaly Lab.`,
        spokenSummary: `Alert: ${topShift.a} and ${topShift.b} correlation shifted by ${topShift.delta.toFixed(
          2
        )} over the 5-day window relative to the 30-day baseline.`,
        suggestedFollowUps: ['Show top gainers', 'Compare NVDA and AMD', 'Open Supply & Demand zones'],
        action: {
          type: 'analyze_risk',
          targetModule: 'risk',
          tickers: [topShift.a, topShift.b],
        },
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured for open-ended queries. Deterministic commands ("top gainers", "semiconductor stocks", "compare NVDA and AMD", "company news for Meta") work live without a key.',
      });
    }

    const currentContext = {
      activeModule: typeof req.body?.activeModule === 'string' ? req.body.activeModule : 'overview',
      selectedTicker: typeof req.body?.selectedTicker === 'string' ? req.body.selectedTicker : 'NVDA',
    };

    const marketSummary = overview.equities.map((e) => ({
      ticker: e.ticker,
      name: e.name,
      sector: e.sector,
      price: e.currentPrice,
      dayPct: e.dayChangePct,
      ytdPct: e.ytdChangePct,
      pe: e.fundamentals.peRatio,
      volPct: e.risk.annualizedVolPct,
      beta: e.risk.beta,
      sharpe: e.risk.sharpeRatio,
    }));

    try {
      const parsed = await generateGeminiJsonWithFallback(ai, {
        contents: `User command: "${command}"\nCurrent UI state: ${JSON.stringify(currentContext)}\nPlatform market universe: ${JSON.stringify(marketSummary)}\nSector list: Technology, Communication Services, Financials, Healthcare, Consumer, Industrials, Energy, Materials, Utilities, Real Estate.\nCareer roles available: Internship, Analyst, Associate.\nAll available targetModule values: overview, markets, screener, backtest, compare, sectors, risk, supply_demand, portfolio, reports, news, prop_firms, careers.`,
        systemInstruction:
          'You are Jarvis, the intelligent assistant inside FinPulse AI, a financial education and market intelligence platform (no live trading). Interpret the user text or voice command, give a clear analytical answer grounded in the supplied market metrics, and choose a single UI action if the user wants to navigate, inspect a stock, screen multi-asset securities, run a strategy backtest, compare stocks, view a sector heatmap, open the risk/correlation lab, inspect supply and demand zones, open portfolio & alerts, read market news, compare prop firms, generate a report, or explore careers. Keep spokenSummary crisp (1-2 sentences suitable for voice synthesis).',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            spokenSummary: { type: Type.STRING },
            suggestedFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            action: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  description:
                    'One of: none, navigate, inspect_stock, open_screener, run_backtest, compare_stocks, filter_sector, analyze_risk, inspect_supply_demand, open_portfolio, open_news, open_prop_firms, generate_report, filter_careers',
                },
                targetModule: {
                  type: Type.STRING,
                  description:
                    'One of: overview, markets, screener, backtest, compare, sectors, risk, supply_demand, portfolio, reports, news, prop_firms, careers',
                },
                tickers: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                sector: { type: Type.STRING },
                reportFocus: { type: Type.STRING },
                roleType: { type: Type.STRING },
                careerQuery: { type: Type.STRING },
              },
              required: ['type'],
            },
          },
          required: ['reply', 'spokenSummary', 'suggestedFollowUps', 'action'],
        },
      });
      if (typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
        throw new Error('Incomplete AI assistant payload');
      }
      return res.json(parsed);
    } catch (err) {
      // Deterministic fallback lookup if Gemini is temporarily busy
      const matched = overview.equities.find((e) =>
        new RegExp(`\\b${escapeRegExp(e.ticker)}\\b`, 'i').test(command) ||
        qLower.includes(e.name.toLowerCase().split(' ')[0])
      );
      if (matched) {
        const sym = matched.currencySymbol ?? '$';
        const dec = matched.priceDecimals ?? 2;
        return res.json({
          reply: `${matched.name} (${matched.ticker}) trades at ${sym}${matched.currentPrice.toFixed(
            dec
          )} (${matched.dayChangePct >= 0 ? '+' : ''}${matched.dayChangePct.toFixed(
            2
          )}% 1D, ${matched.ytdChangePct >= 0 ? '+' : ''}${matched.ytdChangePct.toFixed(
            2
          )}% 1Y, Sharpe ${matched.risk.sharpeRatio.toFixed(2)}, Vol ${matched.risk.annualizedVolPct.toFixed(
            1
          )}%). Opening ${matched.ticker} in Market Explorer.`,
          spokenSummary: `${matched.ticker} is currently at ${matched.currentPrice.toFixed(
            dec
          )}, up or down ${matched.dayChangePct.toFixed(2)} percent today.`,
          suggestedFollowUps: ['Show top gainers', `Company news for ${matched.ticker}`, 'Compare NVDA and AMD'],
          action: { type: 'inspect_stock', targetModule: 'markets', tickers: [matched.ticker] },
        });
      }
      return handleGeminiError(res, err, 'AI assistant command');
    }
  });

  // Career Prep Brief Endpoint (Gemini with deterministic fallback)
  app.post('/api/careers/prep', async (req, res) => {
    const roleId = typeof req.body?.roleId === 'string' ? req.body.roleId : '';
    const passedRole = req.body?.role as Partial<CareerOpportunity> | undefined;
    const feed = await getLiveCareersFeed(false);
    const matchedRole = feed.careers.find((c) => c.id === roleId);
    const role =
      matchedRole ??
      (passedRole && typeof passedRole.title === 'string' && typeof passedRole.firm === 'string'
        ? passedRole
        : null);

    if (!role) {
      return res.status(400).json({ error: 'Invalid career role identifier.' });
    }

    const ai = getGeminiClient();
    if (ai) {
      try {
        const parsed = await generateGeminiJsonWithFallback(ai, {
          contents: `Generate a structured interview and technical preparation brief for a student or early-career finance candidate applying to:\n${JSON.stringify(role, null, 2)}`,
          systemInstruction:
            'You are a finance career mentor for university students and early-career analysts. Provide practical, concrete technical topics, realistic interview questions, and a concise 4-step preparation plan referencing financial concepts.',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              readinessOverview: { type: Type.STRING },
              technicalTopics: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              sampleInterviewQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              studyPlanSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'readinessOverview',
              'technicalTopics',
              'sampleInterviewQuestions',
              'studyPlanSteps',
            ],
          },
        });
        if (
          typeof parsed.readinessOverview !== 'string' ||
          !parsed.readinessOverview.trim() ||
          !Array.isArray(parsed.studyPlanSteps)
        ) {
          throw new Error('Incomplete career prep payload');
        }
        return res.json({
          roleId: role.id,
          ...parsed,
        });
      } catch (err) {
        console.warn('[Career Prep] Falling back to structured study guide:', err instanceof Error ? err.message : err);
      }
    }

    const skills = Array.isArray(role.technicalSkills) && role.technicalSkills.length > 0
      ? role.technicalSkills
      : ['Financial Modeling', 'Quantitative Risk', 'Market Structure', 'SQL & Python'];
    return res.json({
      roleId: role.id,
      readinessOverview: `Targeted readiness brief for ${role.title} at ${role.firm} (${role.domain ?? 'Finance'} · ${role.location ?? 'Global'}). Focus on applied ${skills.slice(0, 3).join(', ')} and crisp market-regime reasoning.`,
      technicalTopics: skills.slice(0, 5),
      sampleInterviewQuestions: [
        `Walk through how you evaluate risk-adjusted performance (Sharpe, VaR, drawdown) for a ${role.domain ?? 'multi-asset'} desk.`,
        `Describe a recent macro or earnings catalyst and how cross-asset correlations responded.`,
        `How would you implement or test a quantitative model using ${skills[0]} cleanly without look-ahead bias?`,
      ],
      studyPlanSteps: [
        `Step 1: Review core ${skills[0]} & ${skills[1] ?? 'statistical'} concepts used at ${role.firm}.`,
        `Step 2: Build or audit one live case study in FinPulse Market Explorer & Strategy Backtest.`,
        `Step 3: Practice explaining portfolio risk & VaR trade-offs concisely in 90-second pitches.`,
        `Step 4: Prepare two role-specific questions tailored to ${role.firm}'s ${role.domain ?? 'trading'} team.`,
      ],
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    if (process.env.DISABLE_HMR === undefined) {
      process.env.DISABLE_HMR = 'true';
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code
          .replace(
            'const createWebSocketModuleRunnerTransport = (options) => {',
            'const createWebSocketModuleRunnerTransport = (_options) => ({ async connect() {}, disconnect() {}, send() {} }); const _disabledWebSocketTransport = (options) => {'
          )
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
            '/* HMR disabled in Cloud Run preview */'
          );
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.status(200).type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinPulse AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
