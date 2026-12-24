import { array, decode, load, struct } from "koffi";
import type {
  InternetLevel,
  JoinOutcome,
  WifiJoin,
  WifiNetwork,
  WifiState,
  WifiStatus,
} from "@shared/wifi/wifi.schema";
import { kindOf, networkName, profileXml, securityOf } from "@shared/wifi/wifi-profile";

const OK = 0;
const ACCESS_DENIED = 5;
const ALREADY_EXISTS = 183;
const CLIENT_VERSION = 2;

const INTERFACE_BYTES = 532;
const NETWORK_BYTES = 628;
const NAME_CHARS = 256;
const HAS_PROFILE = 0x2;

const OP_RADIO = 4;
const OP_CONNECTION = 7;
const RADIO_ON = 1;
const RADIO_OFF = 2;
const PHY_BYTES = 12;

const STATE_NOT_READY = 0;
const STATE_CONNECTED = 1;
const STATE_DISCONNECTED = 4;
const STATE_AUTHENTICATING = 7;

const PROFILE_USER = 0x2;
const BSS_ANY = 3;
const MAX_NETWORKS = 40;

const JOIN_POLL_MS = 100;
// A phone's hotspot can take this long to wake up and answer.
const JOIN_LIMIT_MS = 25_000;
// Windows drops the old network before it starts on the new one, which is not a failure yet.
const JOIN_SETTLE_MS = 3000;
// Windows doesn't say when a password is wrong, it checks again every 7 seconds or so. A right one
// passes in well under a second, so this leaves room for one lost check and the next.
const PASSWORD_CHECK_MS = 8000;
const GOOD_SIGNAL = 40;

const LEVELS: readonly InternetLevel[] = ["unknown", "none", "local", "internet", "login"];

type Found = WifiNetwork & {
  guid: Buffer;
  profile: string;
  auth: number;
  cipher: number;
  signal: number;
};

const text16 = (bytes: Buffer, offset: number): string =>
  bytes.toString("utf16le", offset, offset + NAME_CHARS * 2).replace(/\0[\s\S]*$/, "");

const barsOf = (signal: number): number => (signal >= 67 ? 3 : signal >= GOOD_SIGNAL ? 2 : 1);

const bytesAt = (memory: unknown, size: number): Buffer => {
  const bytes: Uint8Array = decode(memory, array("uint8_t", size));
  return Buffer.from(bytes);
};

// Every list Windows hands out starts with its count and an index, then fixed-size items.
const itemsOf = (memory: unknown, itemBytes: number): Buffer[] => {
  const count = bytesAt(memory, 4).readUInt32LE(0);
  if (count === 0) return [];
  const all = bytesAt(memory, 8 + count * itemBytes);
  return Array.from({ length: count }, (_, index) =>
    all.subarray(8 + index * itemBytes, 8 + (index + 1) * itemBytes),
  );
};

const better = (a: Found, b: Found): Found => {
  if (a.connected !== b.connected) return a.connected ? a : b;
  if (a.saved !== b.saved) return a.saved ? a : b;
  return a.signal >= b.signal ? a : b;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Asks Windows, not a server, so nothing leaves the computer. Windows 10 2004 and later.
export const createInternetCheck = (): (() => InternetLevel) => {
  const hint = load("iphlpapi.dll").func(
    "uint32_t __stdcall GetNetworkConnectivityHint(void *hint)",
  );
  return () => {
    const bytes = Buffer.alloc(16);
    return hint(bytes) === OK ? (LEVELS[bytes.readInt32LE(0)] ?? "unknown") : "unknown";
  };
};

export type Wifi = {
  // The networks in range, strongest first. Asks the adapter to look again for next time.
  look: () => Omit<WifiStatus, "internet">;
  join: (input: WifiJoin) => Promise<JoinOutcome>;
  turnOn: () => boolean;
};

export const createWin32Wifi = (): Wifi => {
  const wlan = load("wlanapi.dll");

  struct("WLAN_CONNECTION_PARAMETERS", {
    wlanConnectionMode: "uint32_t",
    strProfile: "str16",
    pDot11Ssid: "void *",
    pDesiredBssidList: "void *",
    dot11BssType: "uint32_t",
    dwFlags: "uint32_t",
  });

  const api = {
    open: wlan.func(
      "uint32_t __stdcall WlanOpenHandle(uint32_t version, void *reserved, _Out_ uint32_t *used, _Out_ void **handle)",
    ),
    free: wlan.func("void __stdcall WlanFreeMemory(void *memory)"),
    interfaces: wlan.func(
      "uint32_t __stdcall WlanEnumInterfaces(void *handle, void *reserved, _Out_ void **list)",
    ),
    networks: wlan.func(
      "uint32_t __stdcall WlanGetAvailableNetworkList(void *handle, void *guid, uint32_t flags, void *reserved, _Out_ void **list)",
    ),
    scan: wlan.func(
      "uint32_t __stdcall WlanScan(void *handle, void *guid, void *ssid, void *data, void *reserved)",
    ),
    query: wlan.func(
      "uint32_t __stdcall WlanQueryInterface(void *handle, void *guid, uint32_t op, void *reserved, _Out_ uint32_t *size, _Out_ void **data, void *type)",
    ),
    set: wlan.func(
      "uint32_t __stdcall WlanSetInterface(void *handle, void *guid, uint32_t op, uint32_t size, void *data, void *reserved)",
    ),
    getProfile: wlan.func(
      "uint32_t __stdcall WlanGetProfile(void *handle, void *guid, str16 name, void *reserved, _Out_ void **xml, _Inout_ uint32_t *flags, void *access)",
    ),
    setProfile: wlan.func(
      "uint32_t __stdcall WlanSetProfile(void *handle, void *guid, uint32_t flags, str16 xml, void *security, int32_t overwrite, void *reserved, _Out_ uint32_t *reason)",
    ),
    deleteProfile: wlan.func(
      "uint32_t __stdcall WlanDeleteProfile(void *handle, void *guid, str16 name, void *reserved)",
    ),
    connect: wlan.func(
      "uint32_t __stdcall WlanConnect(void *handle, void *guid, WLAN_CONNECTION_PARAMETERS *parameters, void *reserved)",
    ),
  };

  let handle: unknown = null;
  // Opened again when the Wi-Fi service restarted and the old handle went with it.
  const withHandle = <T>(work: (handle: unknown) => T): T => {
    if (!handle) {
      const opened = [null];
      const result = api.open(CLIENT_VERSION, null, [0], opened);
      if (result !== OK) throw new Error(`WlanOpenHandle ${result}`);
      handle = opened[0];
    }
    return work(handle);
  };

  const adapters = (): { guid: Buffer; state: number }[] =>
    withHandle((open) => {
      const list = [null];
      const result = api.interfaces(open, null, list);
      if (result !== OK) {
        handle = null;
        throw new Error(`WlanEnumInterfaces ${result}`);
      }
      try {
        return itemsOf(list[0], INTERFACE_BYTES).map((item) => ({
          guid: Buffer.from(item.subarray(0, 16)),
          state: item.readUInt32LE(INTERFACE_BYTES - 4),
        }));
      } finally {
        api.free(list[0]);
      }
    });

  const query = (guid: Buffer, op: number): Buffer | null =>
    withHandle((open) => {
      const size = [0];
      const data = [null];
      if (api.query(open, guid, op, null, size, data, null) !== OK) return null;
      try {
        return bytesAt(data[0], size[0] ?? 0);
      } finally {
        api.free(data[0]);
      }
    });

  const radios = (guid: Buffer): Buffer[] => {
    const state = query(guid, OP_RADIO);
    if (!state) return [];
    return Array.from({ length: state.readUInt32LE(0) }, (_, index) =>
      state.subarray(4 + index * PHY_BYTES, 4 + (index + 1) * PHY_BYTES),
    );
  };

  const isOff = (guid: Buffer): boolean => {
    const phys = radios(guid);
    return (
      phys.length > 0 &&
      phys.every((phy) => phy.readUInt32LE(4) === RADIO_OFF || phy.readUInt32LE(8) === RADIO_OFF)
    );
  };

  const connectedTo = (guid: Buffer): string | null => {
    const current = query(guid, OP_CONNECTION);
    if (!current || current.readUInt32LE(0) !== STATE_CONNECTED) return null;
    return current.toString("hex", 524, 524 + current.readUInt32LE(520));
  };

  const readNetworks = (guid: Buffer): { result: number; found: Found[] } =>
    withHandle((open) => {
      const list = [null];
      const result = api.networks(open, guid, 0, null, list);
      if (result !== OK) return { result, found: [] };
      try {
        const current = connectedTo(guid);
        const found = itemsOf(list[0], NETWORK_BYTES).flatMap((item): Found[] => {
          const ssid = item.subarray(516, 516 + item.readUInt32LE(512));
          // A hidden network has no name to show or join by.
          if (ssid.every((byte) => byte === 0)) return [];
          const id = ssid.toString("hex");
          const auth = item.readUInt32LE(612);
          const cipher = item.readUInt32LE(616);
          const signal = item.readUInt32LE(604);
          const flags = item.readUInt32LE(620);
          return [
            {
              id,
              name: networkName(ssid),
              bars: barsOf(signal),
              kind: kindOf(auth, cipher),
              saved: (flags & HAS_PROFILE) !== 0,
              connected: id === current,
              guid,
              profile: text16(item, 0),
              auth,
              cipher,
              signal,
            },
          ];
        });
        return { result, found };
      } finally {
        api.free(list[0]);
      }
    });

  const survey = (): { state: WifiState; found: Found[] } => {
    const all = adapters();
    if (all.length === 0) return { state: "none", found: [] };
    const on = all.filter(({ guid, state }) => state !== STATE_NOT_READY && !isOff(guid));
    if (on.length === 0) {
      return { state: all.some(({ guid }) => isOff(guid)) ? "off" : "none", found: [] };
    }
    const lists = on.map(({ guid }) => readNetworks(guid));
    if (lists.every(({ result }) => result === ACCESS_DENIED)) {
      return { state: "blocked", found: [] };
    }
    const byId = new Map<string, Found>();
    for (const network of lists.flatMap(({ found }) => found)) {
      const known = byId.get(network.id);
      byId.set(network.id, known ? better(known, network) : network);
    }
    return { state: "ready", found: [...byId.values()] };
  };

  let joining = false;

  const look: Wifi["look"] = () => {
    const { state, found } = survey();
    if (!joining && state === "ready") {
      withHandle((open) => {
        for (const { guid } of adapters()) api.scan(open, guid, null, null, null);
      });
    }
    return {
      state,
      networks: found
        .toSorted((a, b) => b.signal - a.signal)
        .slice(0, MAX_NETWORKS)
        .map(({ id, name, bars, kind, saved, connected }) => ({
          id,
          name,
          bars,
          kind,
          saved,
          connected,
        })),
    };
  };

  const readProfile = (guid: Buffer, name: string): { xml: string; flags: number } | null =>
    withHandle((open) => {
      const xml = [null];
      const flags = [0];
      if (api.getProfile(open, guid, name, null, xml, flags, null) !== OK) return null;
      try {
        const text: string = decode(xml[0], "char16_t", -1);
        return { xml: text, flags: flags[0] ?? 0 };
      } finally {
        api.free(xml[0]);
      }
    });

  const writeProfile = (guid: Buffer, xml: string, flags: number, overwrite: boolean): number =>
    withHandle((open) =>
      api.setProfile(open, guid, flags, xml, null, overwrite ? 1 : 0, null, [0]),
    );

  // Saves the typed password the way Windows does. Returns the profile's name and how to put
  // things back, since a password that turns out wrong must not stay on the computer.
  const saveProfile = (network: Found, password: string | null) => {
    const security = securityOf(network.auth, network.cipher);
    const old = network.saved ? readProfile(network.guid, network.profile) : null;
    if (old) {
      const xml = profileXml(network.profile, network.id, security, password);
      // A profile the computer's administrator set can't be replaced.
      if (writeProfile(network.guid, xml, old.flags, true) !== OK) return null;
      return {
        name: network.profile,
        undo: () => void writeProfile(network.guid, old.xml, old.flags, true),
      };
    }
    for (const name of [network.name, `${network.name} 2`, `${network.name} 3`]) {
      const xml = profileXml(name, network.id, security, password);
      let result = writeProfile(network.guid, xml, 0, false);
      if (result === ACCESS_DENIED) result = writeProfile(network.guid, xml, PROFILE_USER, false);
      if (result === ALREADY_EXISTS) continue;
      if (result !== OK) return null;
      return {
        name,
        undo: () => withHandle((open) => void api.deleteProfile(open, network.guid, name, null)),
      };
    }
    return null;
  };

  const stateOf = (guid: Buffer): number =>
    adapters().find((adapter) => adapter.guid.equals(guid))?.state ?? STATE_NOT_READY;

  const connect = async (network: Found, profile: string) => {
    const started = Date.now();
    const result = withHandle((open) =>
      api.connect(
        open,
        network.guid,
        {
          wlanConnectionMode: 0,
          strProfile: profile,
          pDot11Ssid: null,
          pDesiredBssidList: null,
          dot11BssType: BSS_ANY,
          dwFlags: 0,
        },
        null,
      ),
    );
    if (result !== OK) return { joined: false, authenticated: false };
    const stopsEarly = network.kind === "password" && network.signal >= GOOD_SIGNAL;
    let authenticated = false;
    let checkingSince: number | null = null;
    let tried = false;
    while (Date.now() - started < JOIN_LIMIT_MS) {
      await wait(JOIN_POLL_MS);
      const state = stateOf(network.guid);
      if (state === STATE_AUTHENTICATING) {
        authenticated = true;
        checkingSince ??= Date.now();
        if (stopsEarly && Date.now() - checkingSince >= PASSWORD_CHECK_MS) break;
      } else checkingSince = null;
      if (state === STATE_CONNECTED) {
        if (connectedTo(network.guid) === network.id) return { joined: true, authenticated };
        if (Date.now() - started > JOIN_SETTLE_MS) break;
      } else if (state !== STATE_DISCONNECTED) tried = true;
      else if (tried && Date.now() - started > JOIN_SETTLE_MS) break;
    }
    return { joined: false, authenticated };
  };

  const join = async ({ id, password }: WifiJoin): Promise<JoinOutcome> => {
    if (joining) return "failed";
    joining = true;
    try {
      const network = survey().found.find((each) => each.id === id);
      if (!network) return "outOfReach";
      if (network.kind === "unsupported") return "failed";
      if (network.kind === "account" && !network.saved) return "failed";
      if (network.kind === "password" && !network.saved && password === null)
        return "passwordNeeded";
      const typed = network.kind === "password" ? password : null;
      const written = typed === null && network.saved ? null : saveProfile(network, typed);
      if (!written && !(typed === null && network.saved)) return "failed";
      const { joined, authenticated } = await connect(network, written?.name ?? network.profile);
      if (joined) return "joined";
      written?.undo();
      // Windows only says the join failed. With a fair signal, or once the check of the password
      // had begun, the password is by far the likeliest reason.
      const likelyPassword =
        network.kind === "password" && (authenticated || network.signal >= GOOD_SIGNAL);
      if (likelyPassword) return typed === null ? "passwordNeeded" : "wrongPassword";
      return "outOfReach";
    } finally {
      joining = false;
    }
  };

  const turnOn = (): boolean => {
    for (const { guid } of adapters()) {
      for (const phy of radios(guid)) {
        const next = Buffer.from(phy);
        next.writeUInt32LE(RADIO_ON, 4);
        withHandle((open) => api.set(open, guid, OP_RADIO, next.length, next, null));
      }
    }
    return adapters().some(({ guid }) => !isOff(guid));
  };

  return { look, join, turnOn };
};
