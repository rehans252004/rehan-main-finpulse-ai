import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
] as const;

const DRIVE_READ_SCOPES = new Set([
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.file',
]);

const SHEETS_READ_SCOPES = new Set([
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.readonly',
]);

const SHEETS_WRITE_SCOPES = new Set([
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
]);

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

function buildWorkspaceProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  // Force Google to show the account picker + granular permission checkboxes
  // so missing Drive/Sheets scopes can always be re-granted.
  provider.setCustomParameters({
    prompt: 'select_account consent',
    include_granted_scopes: 'true',
  });
  return provider;
}

let isSigningIn = false;
// In-memory cache only (never stored in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedGrantedScopes: string[] = [];

export async function fetchGrantedTokenScopes(
  accessToken: string
): Promise<string[]> {
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { scope?: string };
    if (typeof data.scope === 'string') {
      return data.scope
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}

export function evaluateWorkspacePermissions(grantedScopes: string[]) {
  if (grantedScopes.length === 0) {
    return {
      verified: false,
      canBrowseDrive: true,
      canReadSheets: true,
      canWriteSheets: true,
    };
  }
  const hasAny = (allowed: Set<string>) =>
    grantedScopes.some((s) => allowed.has(s));

  return {
    verified: true,
    canBrowseDrive: hasAny(DRIVE_READ_SCOPES),
    canReadSheets: hasAny(SHEETS_READ_SCOPES),
    canWriteSheets: hasAny(SHEETS_WRITE_SCOPES),
  };
}

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string, grantedScopes: string[]) => void,
  onAuthFailure?: () => void
): Unsubscribe {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken, cachedGrantedScopes);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedGrantedScopes = [];
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      cachedGrantedScopes = [];
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
  grantedScopes: string[];
}> {
  try {
    isSigningIn = true;
    const provider = buildWorkspaceProvider();
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Google sign-in succeeded, but no Workspace access token was returned. Please grant spreadsheet access and try again.'
      );
    }
    cachedAccessToken = credential.accessToken;
    cachedGrantedScopes = await fetchGrantedTokenScopes(cachedAccessToken);
    return {
      user: result.user,
      accessToken: cachedAccessToken,
      grantedScopes: cachedGrantedScopes,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export function getGrantedWorkspaceScopes(): string[] {
  return cachedGrantedScopes;
}

export function clearCachedWorkspaceToken(): void {
  cachedAccessToken = null;
  cachedGrantedScopes = [];
}

export async function logoutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  cachedGrantedScopes = [];
  await auth.signOut();
}
