import type { FetchFn } from "./backend-client";

type MediaOptions = {
  allowHttp: boolean;
  origins?: ReadonlySet<string>;
  maxBytes: number;
  types: RegExp;
  timeoutMs: number;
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
  { allowHttp, origins, maxBytes, types, timeoutMs }: MediaOptions,
): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> } | null> => {
  let parsed = URL.parse(url);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let redirects = 0; parsed && redirects <= 3; redirects++) {
    const allowed = parsed.protocol === "https:" || (allowHttp && parsed.protocol === "http:");
    if (!allowed || parsed.username || parsed.password || (origins && !origins.has(parsed.origin)))
      return null;
    const response = await fetch(parsed.href, { credentials: "omit", redirect: "manual", signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const next = response.headers.get("location");
      await response.body?.cancel();
      parsed = next ? URL.parse(next, parsed) : null;
      continue;
    }
    const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
    const size = Number(response.headers.get("content-length") ?? 0);
    if (!response.ok || !types.test(type) || size > maxBytes) {
      await response.body?.cancel();
      return null;
    }
    const bytes = await readCapped(response, maxBytes);
    return bytes ? { type, bytes } : null;
  }
  return null;
};
