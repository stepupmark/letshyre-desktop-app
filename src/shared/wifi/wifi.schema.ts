import { z } from "zod";

// Windows joins a network by the raw bytes of its name, which need not be readable text.
export const networkIdSchema = z.string().regex(/^(?:[0-9a-f]{2}){1,32}$/);

export const NETWORK_KINDS = ["open", "password", "account", "unsupported"] as const;

export const wifiNetworkSchema = z.strictObject({
  id: networkIdSchema,
  name: z.string(),
  bars: z.number().int().min(1).max(3),
  // "account" needs a username, which only a network already saved on the computer can supply.
  kind: z.enum(NETWORK_KINDS),
  saved: z.boolean(),
  connected: z.boolean(),
});

export type WifiNetwork = z.infer<typeof wifiNetworkSchema>;

// "blocked": Windows' location setting hides the list. "none": no Wi-Fi adapter to use.
// "unavailable": the app could not look.
export const WIFI_STATES = ["ready", "off", "blocked", "none", "unavailable"] as const;

export type WifiState = (typeof WIFI_STATES)[number];

// What Windows knows of the connection as a whole, cable included. "login": the network wants a
// web page filled in first.
export const INTERNET_LEVELS = ["unknown", "none", "local", "login", "internet"] as const;

export type InternetLevel = (typeof INTERNET_LEVELS)[number];

export const wifiStatusSchema = z.strictObject({
  state: z.enum(WIFI_STATES),
  networks: z.array(wifiNetworkSchema),
  internet: z.enum(INTERNET_LEVELS),
});

export type WifiStatus = z.infer<typeof wifiStatusSchema>;

// A WPA passphrase is 8 to 63 characters, or the 64 hex digits of the key itself.
export const wifiPasswordSchema = z.string().min(8).max(64);

export const wifiJoinSchema = z.strictObject({
  id: networkIdSchema,
  password: wifiPasswordSchema.nullable(),
});

export type WifiJoin = z.infer<typeof wifiJoinSchema>;

export const JOIN_OUTCOMES = [
  "joined",
  "wrongPassword",
  "passwordNeeded",
  "outOfReach",
  "failed",
] as const;

export const joinOutcomeSchema = z.enum(JOIN_OUTCOMES);

export type JoinOutcome = z.infer<typeof joinOutcomeSchema>;
