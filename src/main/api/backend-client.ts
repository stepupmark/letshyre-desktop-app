import { randomUUID } from "node:crypto";
import axios, { isAxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { logger } from "@main/platform/logger";

export type FetchFn = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export const REQUEST_TIMEOUT_MS = 15_000;

// Requests run in main, so the window's DevTools never see them. Without a status the
// cause (refused, DNS, certificate, proxy) lives only in error.cause; this keeps it.
export const describeFailure = (error: unknown): string | null => {
  if (!isAxiosError(error) || error.response?.status === 401) return null;
  const { method = "get", baseURL = "", url = "" } = error.config ?? {};
  const full = /^https?:/.test(url)
    ? url
    : `${baseURL.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
  const id = error.config?.headers?.get?.("X-Request-Id");
  const target = `${method.toUpperCase()} ${full.split("?")[0]}${id ? ` [${String(id)}]` : ""}`;
  if (error.response) return `${target} -> ${error.response.status}`;
  const cause = error.cause instanceof Error ? error.cause.message : "";
  return [`${target} ->`, error.code, cause || error.message].filter(Boolean).join(" ");
};

export const createHttp = (baseURL: string, fetch: FetchFn): AxiosInstance => {
  const http = axios.create({
    baseURL,
    adapter: "fetch",
    env: { fetch },
    // No default Content-Type: axios sets JSON for objects, and a fixed JSON header would
    // make it serialise FormData uploads as JSON instead of multipart.
    timeout: REQUEST_TIMEOUT_MS,
  });
  // Matches a client log line to the backend's log for the same request.
  http.interceptors.request.use((config) => {
    config.headers.set("X-Request-Id", randomUUID());
    return config;
  });
  http.interceptors.response.use(undefined, (error: unknown) => {
    const failure = describeFailure(error);
    if (failure) logger.warn(`http ${failure}`);
    throw error;
  });
  return http;
};

// Any HTTP answer means the backend is reachable; only no answer at all is offline.
export const createReachability =
  (baseURL: string, fetch: FetchFn, timeoutMs = 4000) =>
  async (): Promise<boolean> => {
    try {
      await fetch(baseURL, { method: "HEAD", signal: AbortSignal.timeout(timeoutMs) });
      return true;
    } catch {
      return false;
    }
  };

type BackendClientOptions = {
  baseURL: string;
  fetch: FetchFn;
  getAccessToken: () => string | null;
  getLanguage: () => string;
  // Resolves to the new access token, or null when the session is over.
  refreshTokens: () => Promise<string | null>;
};

export const createBackendClient = (options: BackendClientOptions): AxiosInstance => {
  const client = createHttp(options.baseURL, options.fetch);
  const retried = new WeakSet<InternalAxiosRequestConfig>();
  let refreshing: Promise<string | null> | null = null;

  // Concurrent 401s share one refresh; a rotated refresh token is single-use.
  const refreshOnce = (): Promise<string | null> =>
    (refreshing ??= options.refreshTokens().finally(() => {
      refreshing = null;
    }));

  client.interceptors.request.use((config) => {
    const token = options.getAccessToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
    config.headers.set("Accept-Language", options.getLanguage());
    return config;
  });

  client.interceptors.response.use(undefined, async (error: unknown) => {
    if (!isAxiosError(error) || error.response?.status !== 401) throw error;
    const config = error.config;
    if (!config || retried.has(config)) throw error;

    const token = await refreshOnce();
    if (!token) throw error;
    retried.add(config);
    return client.request(config);
  });

  return client;
};
