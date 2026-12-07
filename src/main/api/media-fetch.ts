import { logger } from "@main/platform/logger";
import type { FetchFn } from "./backend-client";

type MediaOptions = {
  allowHttp: boolean;
  origins?: ReadonlySet<string>;
  maxBytes: number;
  types: RegExp;
  timeoutMs: number;
  // Names the type from the bytes when the server sends only a generic one, as storage often does.
  sniff?: (bytes: Uint8Array) => string | null;
};

const GENERIC = /^(|application\/octet-stream|binary\/octet-stream)$/;

// Backends behind a TLS proxy often write http links to their own https host. Browsers upgrade
// those; so does this, and only to an origin that is trusted already.
const upgrade = (url: URL, origins?: ReadonlySet<string>): URL => {
  if (url.protocol !== "http:" || url.port || !origins?.has(`https://${url.hostname}`)) return url;
  const secure = new URL(url.href);
  secure.protocol = "https:";
  return secure;
};

// The origin only: a signed link's query is a credential.
const refuse = (url: URL, reason: string, detail?: Record<string, unknown>): null => {
  logger.warn("media refused", { origin: url.origin, reason, ...detail });
  return null;
};

// Stops at the cap, since a chunked reply has no length to check up front.
const readCapped = async (
  response: Response,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | null> => {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

// Media links come from the backend and are fetched here, so the page's CSP never allows the
// storage host. No cookies go with them.
export const fetchMedia = async (
  fetch: FetchFn,
  url: string,
  { allowHttp, origins, maxBytes, types, timeoutMs, sniff }: MediaOptions,
): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> => {
  let parsed = URL.parse(url);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let redirects = 0; parsed && redirects <= 3; redirects++) {
    parsed = upgrade(parsed, origins);
    const allowed = parsed.protocol === "https:" || (allowHttp && parsed.protocol === "http:");
    if (!allowed || parsed.username || parsed.password) return refuse(parsed, "scheme");
    if (origins && !origins.has(parsed.origin)) return refuse(parsed, "origin");
    const response = await fetch(parsed.href, { credentials: "omit", redirect: "manual", signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const next = response.headers.get("location");
      await response.body?.cancel();
      parsed = next ? URL.parse(next, parsed) : null;
      continue;
    }
    const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
    const size = Number(response.headers.get("content-length") ?? 0);
    const named = types.test(type);
    if (!response.ok || size > maxBytes || !(named || (sniff && GENERIC.test(type)))) {
      await response.body?.cancel();
      return refuse(parsed, "response", { status: response.status, type, size });
    }
    const bytes = await readCapped(response, maxBytes);
    if (!bytes) return refuse(parsed, "size");
    const actual = named ? type : (sniff?.(bytes) ?? null);
    return actual ? { type: actual, bytes } : refuse(parsed, "type", { type });
  }
  return null;
};
