// URL.origin is "null" for custom schemes such as app://, so compare the parts.
export const isSameOrigin = (url: string, trustedOrigin: string): boolean => {
  try {
    const candidate = new URL(url);
    const trusted = new URL(trustedOrigin);
    return candidate.protocol === trusted.protocol && candidate.host === trusted.host;
  } catch {
    return false;
  }
};
