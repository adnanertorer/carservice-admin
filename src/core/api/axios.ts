import axios, { CanceledError, type InternalAxiosRequestConfig } from "axios";
import { toast } from "react-toastify";
import {
  clearToken,
  getSession,
  normalizeTenantId,
  setSession,
  type AuthSession,
  type AuthTokens,
} from "../auth/TokenService";
import type { ISingleResponse } from "./responses/ISingleResponse";

const baseURL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "http://localhost:7290/api" : "https://api.fixybear.com/api");

const api = axios.create({ baseURL });
export const authApi = axios.create({ baseURL });

export const tenantRequestConfig = (tenantId: string) => ({
  headers: { "X-Tenant-Id": normalizeTenantId(tenantId) },
});

type SessionRequest = InternalAxiosRequestConfig & {
  sessionId?: string;
  retried?: boolean;
};

const refreshRequests = new Map<string, Promise<AuthSession>>();

async function refreshSession(session: AuthSession) {
  const { data } = await authApi.post<ISingleResponse<AuthTokens>>(
    "/user/refresh",
    { refreshToken: session.refreshToken },
    tenantRequestConfig(session.tenantId),
  );

  const next = data.data;
  if (!data.succeeded || !next?.token || !next.refreshToken ||
      next.tenantId?.toLowerCase() !== session.tenantId) {
    throw new Error("Oturum yenilenemedi.");
  }
  if (getSession()?.sessionId !== session.sessionId) throw new CanceledError();

  return setSession(next, session.sessionId);
}

function refreshOnce(session: AuthSession) {
  const pending = refreshRequests.get(session.sessionId);
  if (pending) return pending;

  const refresh = refreshSession(session).finally(() => refreshRequests.delete(session.sessionId));
  refreshRequests.set(session.sessionId, refresh);
  return refresh;
}

api.interceptors.request.use((config: SessionRequest) => {
  const session = getSession();
  if (config.sessionId && config.sessionId !== session?.sessionId) throw new CanceledError();
  if (session) {
    config.sessionId = session.sessionId;
    config.headers.set("Authorization", `Bearer ${session.token}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const { sessionId } = response.config as SessionRequest;
    if (sessionId && sessionId !== getSession()?.sessionId) throw new CanceledError();
    return response;
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) throw error;

    const request = error.config as SessionRequest | undefined;
    const session = getSession();
    if (request?.sessionId && request.sessionId !== session?.sessionId) throw new CanceledError();

    if (error.response?.status === 401 && request && !request.retried && session && request.sessionId) {
      request.retried = true;
      try {
        if (request.headers.get("Authorization") === `Bearer ${session.token}`) {
          await refreshOnce(session);
        }
      } catch (refreshError) {
        if (getSession()?.sessionId === session.sessionId) {
          clearToken();
          window.location.replace("/login");
        }
        throw refreshError;
      }
      return api(request);
    }

    if (error.response?.status === 400) {
      toast.error(getApiErrorMessage(error, "Geçersiz istek. Lütfen bilgilerinizi kontrol edin."));
    }
    throw error;
  },
);

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback;

  const data: unknown = error.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  if (typeof data !== "object" || data === null) return fallback;

  const problem = data as { detail?: unknown; errors?: unknown; Errors?: unknown };
  const errors = problem.errors ?? problem.Errors;
  if (typeof errors === "object" && errors !== null) {
    const messages = Object.values(errors).flatMap((entry: unknown) => {
      if (typeof entry === "string" || Array.isArray(entry)) return entry;
      if (typeof entry !== "object" || entry === null) return [];
      const item = entry as { errors?: unknown; Errors?: unknown };
      const messages = item.errors ?? item.Errors;
      return Array.isArray(messages) ? messages : [];
    }).filter((item): item is string => typeof item === "string" && !!item.trim());

    if (messages.length) return messages.join(" ");
  }

  return typeof problem.detail === "string" && problem.detail.trim() ? problem.detail : fallback;
}

export default api;
