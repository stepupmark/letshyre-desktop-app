import { session } from "electron";
import { record } from "@main/journal/event-journal";
import { proxyFlag } from "./proxy-route";

const rootOf = (certificate: Electron.Certificate): Electron.Certificate => {
  let current = certificate;
  while (current.issuerCert && current.issuerCert.fingerprint !== current.fingerprint) {
    current = current.issuerCert;
  }
  return current;
};

// Records the root that vouched for the API, so an interception proxy's own root shows up for a
// reviewer. Chromium's verdict stands; corporate TLS inspection keeps working.
export const watchApiCertificate = (apiBaseUrl: string): void => {
  const host = new URL(apiBaseUrl).hostname;
  let seen: string | null = null;
  session.defaultSession.setCertificateVerifyProc((request, callback) => {
    if (request.hostname === host) {
      const root = rootOf(request.certificate);
      if (root.fingerprint !== seen) {
        seen = root.fingerprint;
        record({
          type: "network.apiCertificate",
          root: root.subjectName,
          issuer: request.certificate.issuerName,
          verified: request.verificationResult,
        });
      }
    }
    callback(-3);
  });
};

export const proxyFlags = async (apiBaseUrl: string): Promise<string[]> => {
  const route = await session.defaultSession.resolveProxy(apiBaseUrl).catch(() => "DIRECT");
  const flag = proxyFlag(route);
  return flag ? [flag] : [];
};
