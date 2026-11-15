import axios, { isAxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";

export type FetchFn = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export const REQUEST_TIMEOUT_MS = 15_000;

export const createHttp = (baseURL: string, fetch: FetchFn): AxiosInstance =>
  axios.create({
    baseURL,
    adapter: "fetch",
    env: { fetch },
    // No default Content-Type: axios sets JSON for objects, and a fixed JSON header would
    // make it serialise FormData uploads as JSON instead of multipart.
    timeout: REQUEST_TIMEOUT_MS,
  });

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
