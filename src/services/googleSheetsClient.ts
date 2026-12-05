import type {
  MarketOverviewPayload,
  PortfolioPosition,
} from '../types/finance';

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabMeta[];
}

export type SheetCellValue = string | number | boolean;

async function googleApiJson<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const apiMessage =
      parsed?.error?.message ||
      (res.status === 401
        ? 'Google Workspace session expired. Please sign in with Google again.'
        : `Google API error (${res.status})`);
    const detailsReason = Array.isArray(parsed?.error?.details)
      ? parsed.error.details.some(
          (d: { reason?: string }) => d?.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT'
        )
      : false;
    const isInsufficientScope =
      res.status === 403 &&
      (detailsReason || /insufficient authentication scopes/i.test(apiMessage));

    const err = new Error(apiMessage) as Error & {
      status?: number;
      isInsufficientScope?: boolean;
    };
    err.status = res.status;
    err.isInsufficientScope = isInsufficientScope;
    throw err;
  }

  return (parsed ?? {}) as T;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

function quoteSheetTitle(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

export async function listUserSpreadsheets(
  accessToken: string,
  searchQuery?: string
): Promise<DriveSpreadsheetFile[]> {
  const filters = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  const cleanSearch = (searchQuery ?? '').trim().replace(/'/g, "\\'");
  if (cleanSearch) {
    filters.push(`name contains '${cleanSearch}'`);
  }

  const params = new URLSearchParams({
    q: filters.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });

  const data = await googleApiJson<{ files?: DriveSpreadsheetFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return Array.isArray(data.files) ? data.files : [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))'
  );

  const raw = await googleApiJson<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}?fields=${fields}`,
    accessToken
  );

  const sheets: SheetTabMeta[] = (raw.sheets ?? []).map((s, idx) => ({
    sheetId: s.properties?.sheetId ?? idx,
    title: s.properties?.title || `Sheet${idx + 1}`,
    rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
    columnCount: s.properties?.gridProperties?.columnCount ?? 26,
  }));

  return {
    spreadsheetId: raw.spreadsheetId || cleanId,
    title: raw.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      raw.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cleanId)}/edit`,
    sheets,
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  a1Bounds = 'A1:Z200'
): Promise<string[][]> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const fullRange = `${quoteSheetTitle(sheetTitle)}!${a1Bounds}`;
  const data = await googleApiJson<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(fullRange)}`,
    accessToken
  );
  return Array.isArray(data.values) ? data.values : [];
}

export async function createWorkbookWithTabs(
  accessToken: string,
  title: string,
  tabs: Array<{ title: string; rows: SheetCellValue[][] }>
): Promise<SpreadsheetMetadata> {
  const created = await googleApiJson<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: title.trim() || 'FinPulse AI Workbook' },
      sheets: tabs.map((tab) => ({
        properties: { title: tab.title },
      })),
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  if (tabs.length > 0) {
    await googleApiJson(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: tabs.map((tab) => ({
            range: `${quoteSheetTitle(tab.title)}!A1`,
            values: tab.rows,
          })),
        }),
      }
    );
  }

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
    sheets: (created.sheets ?? []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title || tabs[idx]?.title || `Sheet${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function writeRowsToExistingSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: SheetCellValue[][],
  mode: 'overwrite' | 'append'
): Promise<{ updatedRows: number; updatedRange: string }> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const quoted = quoteSheetTitle(sheetTitle);

  if (mode === 'overwrite') {
    await googleApiJson(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(`${quoted}!A:Z`)}:clear`,
      accessToken,
      { method: 'POST', body: JSON.stringify({}) }
    );

    const res = await googleApiJson<{
      updatedRows?: number;
      updatedRange?: string;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(`${quoted}!A1`)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: rows }),
      }
    );

    return {
      updatedRows: res.updatedRows ?? rows.length,
      updatedRange: res.updatedRange ?? `${sheetTitle}!A1`,
    };
  }

  const res = await googleApiJson<{
    updates?: { updatedRows?: number; updatedRange?: string };
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values/${encodeURIComponent(`${quoted}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );

  return {
    updatedRows: res.updates?.updatedRows ?? rows.length,
    updatedRange: res.updates?.updatedRange ?? `${sheetTitle}!A1`,
  };
}

export type FinPulseExportKind =
  | 'market_snapshot'
  | 'portfolio_holdings'
  | 'sector_summary'
  | 'full_workbook';

export function buildDatasetRows(
  kind: Exclude<FinPulseExportKind, 'full_workbook'>,
  overview: MarketOverviewPayload,
  positions: PortfolioPosition[]
): { tabTitle: string; rows: SheetCellValue[][] } {
  if (kind === 'market_snapshot') {
    const header: SheetCellValue[] = [
      'Ticker',
      'Asset Class',
      'Name',
      'Sector',
      'Currency',
      'Spot Price',
      '1D Change (%)',
      '1M Change (%)',
      'YTD Change (%)',
      'P/E Ratio',
      'Market Cap ($B)',
      'Sharpe Ratio',
      'Beta',
      'Source',
    ];
    const body = overview.equities.map((eq) => {
      const dec = eq.priceDecimals ?? 2;
      return [
        eq.ticker,
        eq.assetClass,
        eq.name,
        eq.sector,
        eq.currencySymbol ?? '$',
        Number(eq.currentPrice.toFixed(dec)),
        Number(eq.dayChangePct.toFixed(2)),
        Number(eq.monthChangePct.toFixed(2)),
        Number(eq.ytdChangePct.toFixed(2)),
        Number(eq.fundamentals.peRatio.toFixed(2)),
        Number(eq.fundamentals.marketCapB.toFixed(2)),
        Number(eq.risk.sharpeRatio.toFixed(2)),
        Number(eq.risk.beta.toFixed(2)),
        eq.quoteSource ?? 'Model Series',
      ];
    });
    return { tabTitle: 'Market Quotes', rows: [header, ...body] };
  }

  if (kind === 'sector_summary') {
    const header: SheetCellValue[] = [
      'Sector',
      'Instruments',
      'Total Market Cap ($B)',
      '1D Avg (%)',
      '1M Avg (%)',
      '1Q Avg (%)',
      'YTD Avg (%)',
      'Avg P/E',
      'Avg Volatility (%)',
      'Top Performer',
    ];
    const body = overview.sectors.map((sec) => [
      sec.sector,
      sec.stockCount,
      Number(sec.totalMarketCapB.toFixed(1)),
      Number(sec.avgDayChangePct.toFixed(2)),
      Number(sec.avgMonthChangePct.toFixed(2)),
      Number(sec.avgQuarterChangePct.toFixed(2)),
      Number(sec.avgYtdChangePct.toFixed(2)),
      Number(sec.avgPeRatio.toFixed(2)),
      Number(sec.avgVolatilityPct.toFixed(2)),
      sec.topPerformer,
    ]);
    return { tabTitle: 'Sector Analytics', rows: [header, ...body] };
  }

  // portfolio_holdings
  const eqMap = new Map(overview.equities.map((e) => [e.ticker, e]));
  const header: SheetCellValue[] = [
    'Ticker',
    'Name',
    'Asset Class',
    'Shares / Units',
    'Entry Price',
    'Live Spot Price',
    'Cost Basis',
    'Market Value',
    'Unrealized P&L',
    'Unrealized P&L (%)',
    'Source',
  ];

  const body = positions.map((pos) => {
    const eq = eqMap.get(pos.ticker);
    const dec = eq?.priceDecimals ?? 2;
    const spot = eq?.currentPrice ?? pos.avgCost;
    const costBasis = pos.avgCost * pos.shares;
    const marketValue = spot * pos.shares;
    const pnl = marketValue - costBasis;
    const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
    return [
      pos.ticker,
      eq?.name ?? pos.ticker,
      eq?.assetClass ?? 'Multi-Asset',
      pos.shares,
      Number(pos.avgCost.toFixed(dec)),
      Number(spot.toFixed(dec)),
      Number(costBasis.toFixed(2)),
      Number(marketValue.toFixed(2)),
      Number(pnl.toFixed(2)),
      Number(pnlPct.toFixed(2)),
      eq?.quoteSource ?? 'Model Series',
    ];
  });

  return { tabTitle: 'Portfolio Holdings', rows: [header, ...body] };
}

export function parsePortfolioRowsFromSheet(
  rows: string[][],
  knownTickers: Set<string>
): Array<{ ticker: string; shares: number; avgCost: number }> {
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());

  const findCol = (patterns: string[]) =>
    header.findIndex((col) => patterns.some((p) => col.includes(p)));

  const tickerIdx = findCol(['ticker', 'symbol', 'asset']);
  const sharesIdx = findCol(['shares', 'units', 'qty', 'quantity']);
  const costIdx = findCol(['entry', 'avg cost', 'cost', 'price']);

  if (tickerIdx < 0 || sharesIdx < 0) return [];

  const parsed: Array<{ ticker: string; shares: number; avgCost: number }> = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rawTicker = (row[tickerIdx] ?? '').trim().toUpperCase();
    if (!rawTicker || !knownTickers.has(rawTicker)) continue;

    const cleanNum = (val: string | undefined) =>
      Number(String(val ?? '').replace(/[^0-9.-]/g, ''));

    const shares = cleanNum(row[sharesIdx]);
    const avgCost = costIdx >= 0 ? cleanNum(row[costIdx]) : 0;
    if (!Number.isFinite(shares) || shares <= 0) continue;
    if (!Number.isFinite(avgCost) || avgCost <= 0) continue;

    parsed.push({ ticker: rawTicker, shares, avgCost });
  }

  return parsed;
}
