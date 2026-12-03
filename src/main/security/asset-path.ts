import { extname, resolve, sep } from "node:path";

// Returns null for anything that would leave rootDir.
export const resolveAssetPath = (rootDir: string, pathname: string): string | null => {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  // A backslash separates folders only on Windows; no asset has one, so it is refused everywhere.
  if (decoded.includes("\0") || decoded.includes("\\")) return null;

  const root = resolve(rootDir);
  const target = resolve(root, `.${sep}${decoded}`);
  return target === root || target.startsWith(root + sep) ? target : null;
};

// Client-side routes have no extension and fall back to the SPA shell.
export const isRoutePath = (pathname: string): boolean => extname(pathname) === "";
