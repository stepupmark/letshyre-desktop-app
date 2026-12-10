// Chromium answers resolveProxy with a PAC-style list such as "PROXY host:8080; DIRECT".
// Only the kinds are kept; the address may say who runs the proxy.
export const proxyFlag = (route: string): string | null => {
  const kinds = route
    .split(";")
    .map((entry) => entry.trim().split(/\s+/)[0]?.toUpperCase() ?? "")
    .filter((kind) => kind && kind !== "DIRECT");
  return kinds.length > 0 ? `apiProxy:${[...new Set(kinds)].join(",")}` : null;
};
