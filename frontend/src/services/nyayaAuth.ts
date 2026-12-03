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

export function storeToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export interface LoginResponse {
  message: string;
  token: string;
  expires_at: string;
  user: AuthUser;
}

/**
 * Authenticates credentials against the existing Nyaya Auth Portal API.
 * Preserves exact validation, error messages, and token storage.
 */
export async function loginWithPortalApi(
  identifier: string,
  password: string
): Promise<LoginResponse> {
  const res = await fetch(`${AUTH_PORTAL_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || 'Login failed.');
  }

  storeToken(data.token);
  return data as LoginResponse;
}

export interface RegisterPayload {
  full_name: string;
  username: string;
  email: string;
  password: string;
}

/**
 * Registers a new Advocate account against the existing Nyaya Auth Portal API.
 * Preserves exact validation, error messages, and token storage.
 */
export async function registerWithPortalApi(
  payload: RegisterPayload
): Promise<LoginResponse> {
  const res = await fetch(`${AUTH_PORTAL_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: payload.full_name,
      username: payload.username,
      email: payload.email,
      password: payload.password,
      role: 'Advocate',
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || 'Registration failed.');
  }

  storeToken(data.token);
  return data as LoginResponse;
}

/**
 * Revokes the current session in SQLite via /api/auth/logout and clears local token
 * without redirecting away from the Constitution Book SPA experience.
 */
export async function logoutSession(): Promise<void> {
  const token = getStoredToken();
  clearStoredToken();
  if (!token) return;

  try {
    await fetch(`${AUTH_PORTAL_URL}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ token }),
    });
  } catch (err) {
    console.warn('Auth server logout call failed, local session cleared:', err);
  }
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
