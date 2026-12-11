const SESSION_KEY = "carservice_session";
const LAST_TENANT_KEY = "carservice_last_tenant";

export interface AuthTokens {
  token: string;
  refreshToken: string;
  tenantId: string;
}

export interface AuthSession extends AuthTokens {
  sessionId: string;
}

export const normalizeTenantId = (value: string) => value.trim().toLowerCase();

export function isTenantId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value) &&
    value !== "00000000-0000-0000-0000-000000000000";
}

export function getSession(): AuthSession | null {
  const value = localStorage.getItem(SESSION_KEY);
  if (!value) return null;

  try {
    const session = JSON.parse(value) as Partial<AuthSession> | null;
    return session &&
      typeof session.token === "string" && session.token &&
      typeof session.refreshToken === "string" && session.refreshToken &&
      typeof session.sessionId === "string" && session.sessionId &&
      isTenantId(session.tenantId)
      ? session as AuthSession
      : null;
  } catch {
    return null;
  }
}

export const getLastTenantId = () => localStorage.getItem(LAST_TENANT_KEY) ?? "";
export const rememberTenantId = (id: string) =>
  localStorage.setItem(LAST_TENANT_KEY, normalizeTenantId(id));

export function setSession(tokens: AuthTokens, sessionId?: string) {
  const session: AuthSession = {
    ...tokens,
    tenantId: normalizeTenantId(tokens.tenantId),
    sessionId: sessionId ?? crypto.getRandomValues(new Uint32Array(4)).join("-"),
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.removeItem("token");
  localStorage.removeItem("refresh_token");
  rememberTenantId(session.tenantId);
  return session;
}

export function clearToken() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("refresh_token");
}
