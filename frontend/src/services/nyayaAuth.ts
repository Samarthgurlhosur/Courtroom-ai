export interface AuthUser {
  id: number;
  full_name: string;
  username: string;
  email: string;
  role: string;
  created_at: string;
  last_login_at?: string | null;
}

const TOKEN_STORAGE_KEY = 'nyaya_auth_token';

// Configurable via frontend/.env -> VITE_AUTH_PORTAL_URL=http://127.0.0.1:8001
export const AUTH_PORTAL_URL =
  (import.meta as any).env?.VITE_AUTH_PORTAL_URL || 'http://127.0.0.1:8001';

/**
 * Extracts ?auth_token=... from the URL after Login redirect,
 * saves it to localStorage, and cleans the address bar.
 */
export function captureTokenFromUrl(): string | null {
  const url = new URL(window.location.href);
  const incomingToken = url.searchParams.get('auth_token');
  if (incomingToken) {
    localStorage.setItem(TOKEN_STORAGE_KEY, incomingToken);
    url.searchParams.delete('auth_token');
    window.history.replaceState({}, document.title, url.toString());
    return incomingToken;
  }
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function getLoginRedirectUrl(): string {
  const currentAppUrl = window.location.origin;
  return `${AUTH_PORTAL_URL}/login?redirect=${encodeURIComponent(currentAppUrl)}`;
}

export function getLogoutRedirectUrl(token?: string | null): string {
  const currentAppUrl = window.location.origin;
  const params = new URLSearchParams({ redirect: currentAppUrl });
  if (token) {
    params.set('token', token);
  }
  return `${AUTH_PORTAL_URL}/logout?${params.toString()}`;
}

/**
 * Verifies the stored/incoming token against the standalone Auth Portal server.
 * Returns the authenticated user or null if missing/expired/invalid.
 */
export async function verifySession(): Promise<AuthUser | null> {
  const token = captureTokenFromUrl();
  if (!token) return null;

  try {
    const res = await fetch(`${AUTH_PORTAL_URL}/api/auth/verify`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      clearStoredToken();
      return null;
    }
    const data = await res.json();
    return data.authenticated ? (data.user as AuthUser) : null;
  } catch (err) {
    console.warn('Auth server unreachable:', err);
    return null;
  }
}

/**
 * Clears local token and redirects to the standalone Logout page
 * so the session is also revoked in SQLite.
 */
export function logoutAndRedirect(): void {
  const token = getStoredToken();
  clearStoredToken();
  window.location.href = getLogoutRedirectUrl(token);
}
