import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { protocol } from "electron";
import { isRoutePath, resolveAssetPath } from "./asset-path";

const APP_SCHEME = "app";
const APP_HOST = "bundle";
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;

// React Router's SPA shell boots from inline scripts, so each one is allowed by hash.
const buildCsp = (html: string): string => {
  const hashes = [...html.matchAll(INLINE_SCRIPT)].map(
    ([, body = ""]) => `'sha256-${createHash("sha256").update(body).digest("base64")}'`,
  );
  return [
    "default-src 'self'",
    // WebAssembly for the on-device voice model; it cannot run code from strings.
    `script-src 'self' 'wasm-unsafe-eval' ${hashes.join(" ")}`.trim(),
    // Radix's dialogs inject a <style> element to lock scrolling, and React and Radix set
    // style attributes. Injected CSS cannot reach another host: images, fonts and fetches
    // are all limited to our own origin.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
  ].join("; ");
};

export const registerAppScheme = (): void => {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true },
    },
  ]);
};

export const serveApp = async (clientDir: string): Promise<void> => {
  const shell = await readFile(join(clientDir, "index.html"));
  const shellHeaders = {
    "content-type": "text/html; charset=utf-8",
    "content-security-policy": buildCsp(shell.toString("utf8")),
    "x-content-type-options": "nosniff",
  };

  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.host !== APP_HOST || request.method !== "GET") {
      return new Response(null, { status: 400 });
    }
    if (url.pathname === "/" || isRoutePath(url.pathname)) {
      return new Response(shell, { headers: shellHeaders });
    }

    const filePath = resolveAssetPath(clientDir, url.pathname);
    if (!filePath) return new Response(null, { status: 403 });

    try {
      return new Response(await readFile(filePath), {
        headers: {
          "content-type": MIME_TYPES[extname(filePath)] ?? "application/octet-stream",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
};
