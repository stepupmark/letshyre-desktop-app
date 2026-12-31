import { net } from "electron";
import type { FetchFn } from "./backend-client";

export type UploadFetch = (onSent: (fraction: number) => void) => FetchFn;

const REPORT_EVERY_MS = 200;
const NO_BODY = [204, 205, 304];

// net.fetch can't say how much it has sent. A ClientRequest can, and unlike a streamed body it
// still sends a Content-Length, which some servers need.
export const uploadFetch: UploadFetch = (onSent) => async (input, init) => {
  const source = new Request(input, init);
  const { method, url, signal } = source;
  const body = Buffer.from(await source.arrayBuffer());
  signal.throwIfAborted();
  const { promise, resolve, reject } = Promise.withResolvers<Response>();
  // The same cookies net.fetch would send.
  const request = net.request({ method, url, credentials: "include" });
  source.headers.forEach((value, name) => request.setHeader(name, value));

  const abort = () => {
    reject(signal.reason);
    request.abort();
  };
  signal.addEventListener("abort", abort, { once: true });
  const report = setInterval(() => {
    const { started, current, total } = request.getUploadProgress();
    if (!started || total === 0) return;
    onSent(Math.min(1, current / total));
    if (current >= total) clearInterval(report);
  }, REPORT_EVERY_MS);

  request.on("error", reject);
  request.on("response", (response) => {
    clearInterval(report);
    const chunks: Buffer[] = [];
    response.on("data", (chunk) => chunks.push(chunk));
    response.on("error", reject);
    response.on("aborted", () => reject(new Error("net::ERR_CONNECTION_CLOSED")));
    response.on("end", () => {
      const status = response.statusCode;
      const replied = new Headers();
      for (const [name, value] of Object.entries(response.headers))
        replied.set(name, [value].flat().join(", "));
      resolve(
        new Response(NO_BODY.includes(status) ? null : Buffer.concat(chunks), {
          status,
          headers: replied,
        }),
      );
    });
  });
  onSent(0);
  request.end(body);

  try {
    return await promise;
  } finally {
    clearInterval(report);
    signal.removeEventListener("abort", abort);
  }
};
