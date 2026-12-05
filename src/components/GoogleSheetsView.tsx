import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { MarketOverviewPayload, PortfolioPosition } from '../types/finance';
import {
  clearCachedWorkspaceToken,
  evaluateWorkspacePermissions,
  getGrantedWorkspaceScopes,
  getWorkspaceAccessToken,
  initWorkspaceAuth,
  logoutGoogleWorkspace,
  signInWithGoogleWorkspace,
} from '../services/googleWorkspaceAuth';
import {
  buildDatasetRows,
  createWorkbookWithTabs,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  listUserSpreadsheets,
  parsePortfolioRowsFromSheet,
  readSheetValues,
  writeRowsToExistingSheet,
  type DriveSpreadsheetFile,
  type FinPulseExportKind,
  type SheetCellValue,
  type SpreadsheetMetadata,
} from '../services/googleSheetsClient';

interface GoogleSheetsViewProps {
  overview: MarketOverviewPayload;
  positions: PortfolioPosition[];
  onImportPositions: (
    imported: Array<{ ticker: string; shares: number; avgCost: number }>
  ) => void;
  onOpenPortfolio: () => void;
}

interface PendingWriteConfirmation {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  mode: 'overwrite' | 'append';
  datasetLabel: string;
  rows: SheetCellValue[][];
}

function GoogleSignInButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="gsi-material-button"
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents">
          {disabled ? 'Connecting to Google...' : 'Sign in with Google'}
        </span>
        <span style={{ display: 'none' }}>Sign in with Google</span>
      </div>
    </button>
  );
}

export function GoogleSheetsView({
  overview,
  positions,
  onImportPositions,
  onOpenPortfolio,
}: GoogleSheetsViewProps) {
  const [needsAuth, setNeedsAuth] = useState<boolean>(!getWorkspaceAccessToken());
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(
    getWorkspaceAccessToken()
  );
  const [grantedScopes, setGrantedScopes] = useState<string[]>(
    getGrantedWorkspaceScopes()
  );
  const [scopeIssueMsg, setScopeIssueMsg] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [driveSearch, setDriveSearch] = useState('');
  const [manualIdInput, setManualIdInput] = useState('');
  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTabTitle, setSelectedTabTitle] = useState<string>('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);

  const [workbookTitle, setWorkbookTitle] = useState(
    `FinPulse AI Workbook - ${overview.asOfDate}`
  );
  const [createKind, setCreateKind] = useState<FinPulseExportKind>('full_workbook');
  const [creatingSheet, setCreatingSheet] = useState(false);

  const [pushKind, setPushKind] =
    useState<Exclude<FinPulseExportKind, 'full_workbook'>>('market_snapshot');
  const [pushMode, setPushMode] = useState<'append' | 'overwrite'>('append');
  const [pendingWrite, setPendingWrite] =
    useState<PendingWriteConfirmation | null>(null);
  const [writingSheet, setWritingSheet] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const permissions = useMemo(
    () => evaluateWorkspacePermissions(grantedScopes),
    [grantedScopes]
  );

  const handleApiError = useCallback((err: unknown, fallback: string) => {
    const typed = err as { status?: number; isInsufficientScope?: boolean };
    if (typed?.status === 401) {
      clearCachedWorkspaceToken();
      setAccessToken(null);
      setGrantedScopes([]);
      setNeedsAuth(true);
      setErrorMsg('Your Google session expired. Please sign in with Google again.');
      return;
    }
    if (typed?.isInsufficientScope) {
      setScopeIssueMsg(
        'Google blocked this request because one or more Drive or Sheets permission checkboxes were unchecked on the Google consent screen.'
      );
      setErrorMsg(null);
      return;
    }
    setErrorMsg(err instanceof Error ? err.message : fallback);
  }, []);

  const loadFiles = useCallback(
    async (token: string, query?: string) => {
      setLoadingFiles(true);
      setErrorMsg(null);
      try {
        const list = await listUserSpreadsheets(token, query);
        setFiles(list);
      } catch (err) {
        handleApiError(err, 'Failed to list Google Spreadsheets from Drive.');
      } finally {
        setLoadingFiles(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user, token, scopes) => {
        setGoogleUser(user);
        setAccessToken(token);
        setGrantedScopes(scopes);
        setNeedsAuth(false);
        const perms = evaluateWorkspacePermissions(scopes);
        if (perms.canBrowseDrive) {
          loadFiles(token);
        } else {
          setScopeIssueMsg(
            'Google Drive permission was not granted during sign-in. Click "Re-authorize & Check Permissions" and select all checkboxes on the Google prompt.'
          );
        }
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setGrantedScopes([]);
        setNeedsAuth(true);
      }
    );
    return () => unsub();
  }, [loadFiles]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    setScopeIssueMsg(null);
    setStatusMsg(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setAccessToken(res.accessToken);
      setGrantedScopes(res.grantedScopes);
      setNeedsAuth(false);
      const perms = evaluateWorkspacePermissions(res.grantedScopes);
      if (!perms.canBrowseDrive || !perms.canReadSheets || !perms.canWriteSheets) {
        const missing: string[] = [];
        if (!perms.canBrowseDrive) missing.push('Google Drive');
        if (!perms.canReadSheets || !perms.canWriteSheets) missing.push('Google Sheets');
        setScopeIssueMsg(
          `Your Google token is missing ${missing.join(' & ')} permissions. Click "Re-authorize & Check Permissions" and check all permission boxes on Google's consent screen before clicking Continue.`
        );
      }
      if (perms.canBrowseDrive) {
        await loadFiles(res.accessToken);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked by popup settings.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutGoogleWorkspace();
    setGoogleUser(null);
    setAccessToken(null);
    setGrantedScopes([]);
    setScopeIssueMsg(null);
    setNeedsAuth(true);
    setFiles([]);
    setSelectedMeta(null);
    setSelectedTabTitle('');
    setSheetRows([]);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const openSpreadsheet = useCallback(
    async (spreadsheetIdOrUrl: string) => {
      const token = accessToken || getWorkspaceAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      const cleanId = extractSpreadsheetId(spreadsheetIdOrUrl);
      if (!cleanId) return;

      setLoadingSheet(true);
      setErrorMsg(null);
      setStatusMsg(null);
      try {
        const meta = await getSpreadsheetMetadata(token, cleanId);
        setSelectedMeta(meta);
        const firstTab = meta.sheets[0]?.title || '';
        setSelectedTabTitle(firstTab);
        if (firstTab) {
          const rows = await readSheetValues(token, meta.spreadsheetId, firstTab);
          setSheetRows(rows);
        } else {
          setSheetRows([]);
        }
      } catch (err) {
        handleApiError(err, 'Unable to read spreadsheet metadata or tab rows.');
      } finally {
        setLoadingSheet(false);
      }
    },
    [accessToken, handleApiError]
  );

  const handleSelectTab = async (tabTitle: string) => {
    const token = accessToken || getWorkspaceAccessToken();
    if (!token || !selectedMeta) return;
    setSelectedTabTitle(tabTitle);
    setLoadingSheet(true);
    setErrorMsg(null);
    try {
      const rows = await readSheetValues(token, selectedMeta.spreadsheetId, tabTitle);
      setSheetRows(rows);
    } catch (err) {
      handleApiError(err, `Failed to load rows from tab "${tabTitle}".`);
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleCreateWorkbook = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = accessToken || getWorkspaceAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setCreatingSheet(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const tabs =
        createKind === 'full_workbook'
          ? [
              (() => {
                const d = buildDatasetRows('market_snapshot', overview, positions);
                return { title: d.tabTitle, rows: d.rows };
              })(),
              (() => {
                const d = buildDatasetRows('portfolio_holdings', overview, positions);
                return { title: d.tabTitle, rows: d.rows };
              })(),
              (() => {
                const d = buildDatasetRows('sector_summary', overview, positions);
                return { title: d.tabTitle, rows: d.rows };
              })(),
            ]
          : [
              (() => {
                const d = buildDatasetRows(createKind, overview, positions);
                return { title: d.tabTitle, rows: d.rows };
              })(),
            ];

      const created = await createWorkbookWithTabs(token, workbookTitle, tabs);
      setStatusMsg(`Created "${created.title}" in your Google Drive.`);
      setSelectedMeta(created);
      const firstTab = created.sheets[0]?.title || '';
      setSelectedTabTitle(firstTab);
      if (firstTab) {
        const rows = await readSheetValues(token, created.spreadsheetId, firstTab);
        setSheetRows(rows);
      }
      await loadFiles(token, driveSearch);
    } catch (err) {
      handleApiError(err, 'Failed to create Google Sheet workbook.');
    } finally {
      setCreatingSheet(false);
    }
  };

  const handleRequestPush = () => {
    if (!selectedMeta || !selectedTabTitle) return;
    const dataset = buildDatasetRows(pushKind, overview, positions);
    const rowsToWrite =
      pushMode === 'append' && sheetRows.length > 0
        ? dataset.rows.slice(1)
        : dataset.rows;

    if (rowsToWrite.length === 0) {
      setErrorMsg(
        pushKind === 'portfolio_holdings'
          ? 'Your Portfolio is currently empty. Add holdings in Portfolio & Alerts first or choose Market Snapshot.'
          : 'No rows available to write.'
      );
      return;
    }

    const labelMap: Record<Exclude<FinPulseExportKind, 'full_workbook'>, string> = {
      market_snapshot: 'Market Snapshot Quotes',
      portfolio_holdings: 'Live Portfolio Holdings',
      sector_summary: 'Sector Performance Summary',
    };

    setErrorMsg(null);
    setPendingWrite({
      spreadsheetId: selectedMeta.spreadsheetId,
      spreadsheetTitle: selectedMeta.title,
      sheetTitle: selectedTabTitle,
      mode: pushMode,
      datasetLabel: labelMap[pushKind],
      rows: rowsToWrite,
    });
  };

  const handleConfirmPush = async () => {
    if (!pendingWrite) return;
    const token = accessToken || getWorkspaceAccessToken();
    if (!token) {
      setPendingWrite(null);
      setNeedsAuth(true);
      return;
    }

    setWritingSheet(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const writeRes = await writeRowsToExistingSheet(
        token,
        pendingWrite.spreadsheetId,
        pendingWrite.sheetTitle,
        pendingWrite.rows,
        pendingWrite.mode
      );
      setStatusMsg(
        `${pendingWrite.mode === 'overwrite' ? 'Updated' : 'Appended'} ${writeRes.updatedRows} row(s) in "${pendingWrite.spreadsheetTitle}" (${pendingWrite.sheetTitle}).`
      );
      const updatedRows = await readSheetValues(
        token,
        pendingWrite.spreadsheetId,
        pendingWrite.sheetTitle
      );
      setSheetRows(updatedRows);
      setPendingWrite(null);
    } catch (err) {
      setPendingWrite(null);
      handleApiError(err, 'Failed to update Google Sheet tab.');
    } finally {
      setWritingSheet(false);
    }
  };

  const knownTickers = useMemo(
    () => new Set(overview.equities.map((e) => e.ticker.toUpperCase())),
    [overview.equities]
  );

  const importableHoldings = useMemo(
    () => parsePortfolioRowsFromSheet(sheetRows, knownTickers),
    [sheetRows, knownTickers]
  );

  const handleImportHoldings = () => {
    if (importableHoldings.length === 0) return;
    onImportPositions(importableHoldings);
    setStatusMsg(
      `Imported ${importableHoldings.length} position(s) from "${selectedTabTitle}" into Live Portfolio Holdings.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Connection Status */}
      <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#10B981]" />
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Google Sheets &amp; Drive Live Workspace Sync
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Browse spreadsheets from Google Drive, import portfolio positions into FinPulse AI, or export live market quotes, sector analytics, and holdings directly to Google Sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {needsAuth || !accessToken ? (
            <GoogleSignInButton onClick={handleLogin} disabled={isLoggingIn} />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <div className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs">
                <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {googleUser?.displayName || 'Google Connected'}
                </div>
                <div className="font-mono text-[11px] text-[#10B981]">
                  {googleUser?.email || 'Workspace Session Active'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#171717]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect Google</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {scopeIssueMsg && !needsAuth && (
        <div className="p-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-xs text-amber-800 dark:text-[#FDE68A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span>Insufficient Google Permissions</span>
            </div>
            <p className="text-amber-700 dark:text-[#FCD34D]/90 leading-relaxed">
              {scopeIssueMsg} (Granted: Drive {permissions.canBrowseDrive ? 'Yes' : 'No'} · Sheets Read {permissions.canReadSheets ? 'Yes' : 'No'} · Sheets Write {permissions.canWriteSheets ? 'Yes' : 'No'})
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F59E0B] text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isLoggingIn ? 'Re-authorizing...' : 'Re-authorize & Check Permissions'}
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 text-xs text-rose-700 dark:text-[#FCA5A5] flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 hover:opacity-75"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="p-4 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 text-xs text-emerald-700 dark:text-[#6EE7B7] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="p-1 hover:opacity-75"
            aria-label="Dismiss status"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Unauthenticated Gate */}
      {needsAuth || !accessToken ? (
        <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Connect Your Google Account to Access Google Sheets
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
              Sign in with Google to view your spreadsheets, import holdings into FinPulse AI, or create and update workbooks with live market analytics. Existing sheets are never modified without your explicit confirmation.
            </p>
          </div>
          <div className="flex justify-center pt-1">
            <GoogleSignInButton onClick={handleLogin} disabled={isLoggingIn} />
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Drive Browser & Direct ID */}
          <aside className="xl:col-span-4 space-y-4 border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#38BDF8]" />
                <span>Your Google Spreadsheets</span>
              </h3>
              <button
                type="button"
                onClick={() => loadFiles(accessToken, driveSearch)}
                disabled={loadingFiles}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-md border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#171717]"
              >
                <RefreshCw
                  className={`w-3 h-3 ${loadingFiles ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadFiles(accessToken, driveSearch);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                  placeholder="Search spreadsheet name..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
              >
                Search
              </button>
            </form>

            {/* Open by URL or ID */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                openSpreadsheet(manualIdInput);
              }}
              className="flex gap-2 pt-2 border-t border-slate-200 dark:border-[#222222]"
            >
              <input
                type="text"
                value={manualIdInput}
                onChange={(e) => setManualIdInput(e.target.value)}
                placeholder="Paste Google Sheet URL or ID..."
                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
              />
              <button
                type="submit"
                disabled={!manualIdInput.trim() || loadingSheet}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#38BDF8] text-slate-950 hover:bg-sky-300 disabled:opacity-50"
              >
                Open
              </button>
            </form>

            <div className="divide-y divide-slate-200 dark:divide-[#222222] max-h-[380px] overflow-y-auto border border-slate-200 dark:border-[#222222] rounded-lg bg-slate-50/50 dark:bg-[#000000]">
              {loadingFiles ? (
                <div className="p-4 text-xs text-slate-500 dark:text-[#94A3B8]">
                  Loading spreadsheets from Google Drive...
                </div>
              ) : files.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 dark:text-[#94A3B8]">
                  No spreadsheets found. Create a new FinPulse workbook on the right or paste a spreadsheet URL above.
                </div>
              ) : (
                files.map((file) => {
                  const isActive = selectedMeta?.spreadsheetId === file.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => openSpreadsheet(file.id)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-[#38BDF8]/12 text-sky-700 dark:text-[#38BDF8]'
                          : 'hover:bg-slate-100 dark:hover:bg-[#171717]/70 text-slate-800 dark:text-[#F8FAFC]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">
                          {file.name}
                        </div>
                        {file.modifiedTime && (
                          <div className="text-[10px] font-mono text-slate-500 dark:text-[#8E8E93]">
                            Modified {file.modifiedTime.slice(0, 10)}
                          </div>
                        )}
                      </div>
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Panel: Create New Workbook + Inspect & Sync Active Sheet */}
          <div className="xl:col-span-8 space-y-6">
            {/* Create New FinPulse Workbook */}
            <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl p-5 space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Create New FinPulse Workbook in Google Sheets
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Generate a fresh spreadsheet pre-populated with live FinPulse market quotes, sector analytics, or your portfolio holdings.
                </p>
              </div>

              <form
                onSubmit={handleCreateWorkbook}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-1">
                    Workbook Title
                  </label>
                  <input
                    type="text"
                    value={workbookTitle}
                    onChange={(e) => setWorkbookTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-1">
                    Dataset Template
                  </label>
                  <select
                    value={createKind}
                    onChange={(e) =>
                      setCreateKind(e.target.value as FinPulseExportKind)
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  >
                    <option value="full_workbook">
                      Complete Workbook (Quotes + Portfolio + Sectors)
                    </option>
                    <option value="market_snapshot">
                      Market Snapshot ({overview.equities.length} Assets)
                    </option>
                    <option value="portfolio_holdings">
                      Portfolio Holdings ({positions.length} Positions)
                    </option>
                    <option value="sector_summary">
                      Sector Summary ({overview.sectors.length} Sectors)
                    </option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={creatingSheet}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs rounded-lg ai-cta disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{creatingSheet ? 'Creating...' : 'Create Sheet'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Active Spreadsheet Inspector & Tab Sync */}
            <section className="border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] rounded-xl overflow-hidden">
              {!selectedMeta ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                  Select a spreadsheet on the left or create a new FinPulse workbook above to inspect tabs, import holdings, or sync live market rows.
                </div>
              ) : (
                <>
                  <div className="p-5 border-b border-slate-200 dark:border-[#222222] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {selectedMeta.title}
                        </h3>
                        <a
                          href={selectedMeta.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#38BDF8] hover:underline shrink-0"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E8E93] truncate">
                        ID: {selectedMeta.spreadsheetId} · {selectedMeta.sheets.length} tab(s)
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Select spreadsheet tab"
                        value={selectedTabTitle}
                        onChange={(e) => handleSelectTab(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC]"
                      >
                        {selectedMeta.sheets.map((tab) => (
                          <option key={tab.sheetId} value={tab.title}>
                            Tab: {tab.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSelectTab(selectedTabTitle)}
                        disabled={loadingSheet}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717]"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`}
                        />
                        <span>Reload</span>
                      </button>
                    </div>
                  </div>

                  {/* Push / Sync Controls */}
                  <div className="p-4 border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1">
                          Sync Dataset into &ldquo;{selectedTabTitle}&rdquo;
                        </label>
                        <select
                          value={pushKind}
                          onChange={(e) =>
                            setPushKind(
                              e.target.value as Exclude<
                                FinPulseExportKind,
                                'full_workbook'
                              >
                            )
                          }
                          className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC]"
                        >
                          <option value="market_snapshot">
                            Market Snapshot ({overview.equities.length} rows)
                          </option>
                          <option value="portfolio_holdings">
                            Portfolio Holdings ({positions.length} rows)
                          </option>
                          <option value="sector_summary">
                            Sector Summary ({overview.sectors.length} rows)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-[#94A3B8] mb-1">
                          Write Mode
                        </label>
                        <select
                          value={pushMode}
                          onChange={(e) =>
                            setPushMode(e.target.value as 'append' | 'overwrite')
                          }
                          className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-[#F8FAFC]"
                        >
                          <option value="append">Append New Rows</option>
                          <option value="overwrite">Overwrite Entire Tab</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={handleRequestPush}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#38BDF8] text-slate-950 hover:bg-sky-300"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Push to Tab</span>
                      </button>
                    </div>

                    {importableHoldings.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleImportHoldings}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/35 hover:bg-[#10B981]/25"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>
                            Import {importableHoldings.length} Holding(s) to Portfolio
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={onOpenPortfolio}
                          className="text-xs text-[#38BDF8] hover:underline"
                        >
                          View Portfolio
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Sheet Rows Preview */}
                  {loadingSheet ? (
                    <div className="p-8 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                      Loading cells from &ldquo;{selectedTabTitle}&rdquo;...
                    </div>
                  ) : sheetRows.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                      This tab is currently empty. Use &ldquo;Push to Tab&rdquo; above to write FinPulse market or portfolio data.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[420px]">
                      <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 z-10">
                          <tr className="border-b border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                            <th className="py-2.5 px-3 font-mono text-[11px] text-slate-400">
                              #
                            </th>
                            {sheetRows[0].map((col, idx) => (
                              <th key={idx} className="py-2.5 px-3 whitespace-nowrap">
                                {col || `Col ${idx + 1}`}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-[#222222] text-xs">
                          {sheetRows.slice(1, 51).map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="hover:bg-slate-50 dark:hover:bg-[#171717]/60"
                            >
                              <td className="py-2 px-3 font-mono text-[11px] text-slate-400">
                                {rIdx + 2}
                              </td>
                              {sheetRows[0].map((_, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="py-2 px-3 font-mono text-slate-800 dark:text-[#E2E8F0] whitespace-nowrap"
                                >
                                  {row[cIdx] ?? ''}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal for Sheet Updates / Overwrites */}
      {pendingWrite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-sheet-write-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#222222] bg-white dark:bg-[#0A0A0A] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  pendingWrite.mode === 'overwrite'
                    ? 'bg-[#F43F5E]/15 text-[#F43F5E]'
                    : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="confirm-sheet-write-title"
                  className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]"
                >
                  {pendingWrite.mode === 'overwrite'
                    ? 'Confirm Overwrite of Google Sheet Tab'
                    : 'Confirm Append to Google Sheet Tab'}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                  {pendingWrite.mode === 'overwrite'
                    ? `This will clear all existing cells in tab "${pendingWrite.sheetTitle}" of "${pendingWrite.spreadsheetTitle}" and replace them with ${pendingWrite.rows.length} row(s) of ${pendingWrite.datasetLabel}.`
                    : `This will append ${pendingWrite.rows.length} row(s) of ${pendingWrite.datasetLabel} to the end of tab "${pendingWrite.sheetTitle}" in "${pendingWrite.spreadsheetTitle}".`}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-xs font-mono space-y-1 text-slate-700 dark:text-[#CBD5E1]">
              <div>Spreadsheet: {pendingWrite.spreadsheetTitle}</div>
              <div>Target Tab: {pendingWrite.sheetTitle}</div>
              <div>
                Operation: {pendingWrite.mode.toUpperCase()} ({pendingWrite.rows.length} rows)
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={writingSheet}
                onClick={() => setPendingWrite(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#171717]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={writingSheet}
                onClick={handleConfirmPush}
                className={`px-4 py-2 text-xs font-semibold rounded-lg text-white disabled:opacity-50 ${
                  pendingWrite.mode === 'overwrite'
                    ? 'bg-[#F43F5E] hover:bg-rose-600'
                    : 'bg-[#0284C7] hover:bg-sky-500'
                }`}
              >
                {writingSheet
                  ? 'Updating Sheet...'
                  : pendingWrite.mode === 'overwrite'
                    ? 'Confirm Overwrite'
                    : 'Confirm Append'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
