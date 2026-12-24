export type WifiSecurity = { authentication: string; encryption: string };

const AUTH = {
  open: 1,
  wpa: 3,
  wpaPsk: 4,
  rsna: 6,
  rsnaPsk: 7,
  wpa3: 8,
  wpa3Sae: 9,
  owe: 10,
  wpa3Ent: 11,
} as const;
const CIPHER_NONE = 0;
const CIPHER_TKIP = 2;

const PSK: Record<number, string> = {
  [AUTH.wpaPsk]: "WPAPSK",
  [AUTH.rsnaPsk]: "WPA2PSK",
  [AUTH.wpa3Sae]: "WPA3SAE",
};
const ACCOUNT: readonly number[] = [AUTH.wpa, AUTH.rsna, AUTH.wpa3, AUTH.wpa3Ent];

// WEP and the older shared-key kinds are left out: they are broken, and Windows is dropping them.
export const kindOf = (auth: number, cipher: number) => {
  if (PSK[auth]) return "password" as const;
  if (ACCOUNT.includes(auth)) return "account" as const;
  if (auth === AUTH.owe || (auth === AUTH.open && cipher === CIPHER_NONE)) return "open" as const;
  return "unsupported" as const;
};

export const securityOf = (auth: number, cipher: number): WifiSecurity => {
  if (auth === AUTH.owe) return { authentication: "OWE", encryption: "AES" };
  const authentication = PSK[auth];
  if (!authentication) return { authentication: "open", encryption: "none" };
  return { authentication, encryption: cipher === CIPHER_TKIP ? "TKIP" : "AES" };
};

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

const escapeXml = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? "");

// Control characters and the marks that reorder text, so a network can't dress up as another.
const UNSAFE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\uFFFD]/gu;

export const networkName = (ssid: Uint8Array): string => {
  const name = new TextDecoder().decode(ssid).replace(UNSAFE, "").trim();
  return name || Array.from(ssid, (byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const profileXml = (
  profile: string,
  id: string,
  security: WifiSecurity,
  password: string | null,
): string => {
  const isRawKey = password !== null && /^[0-9a-f]{64}$/i.test(password);
  const key =
    password === null
      ? ""
      : `<sharedKey><keyType>${isRawKey ? "networkKey" : "passPhrase"}</keyType><protected>false</protected><keyMaterial>${escapeXml(password)}</keyMaterial></sharedKey>`;
  return `<?xml version="1.0"?><WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1"><name>${escapeXml(profile)}</name><SSIDConfig><SSID><hex>${id.toUpperCase()}</hex></SSID></SSIDConfig><connectionType>ESS</connectionType><connectionMode>auto</connectionMode><MSM><security><authEncryption><authentication>${security.authentication}</authentication><encryption>${security.encryption}</encryption><useOneX>false</useOneX></authEncryption>${key}</security></MSM></WLANProfile>`;
};
