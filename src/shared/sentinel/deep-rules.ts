// The deep checks as pure functions over facts the sentinel collects. Keyword lists and
// rules are ported from v1's agent.py, which stays the reference for behaviour.
import { ALL_BLOCKED, displayName } from "@shared/blocklist/blocklist";
import type { Threat } from "./threat.schema";
import { isVirtualAudio } from "./virtual-audio";

export type ProcessInfo = { pid: number; ppid: number; name: string; path: string | null };

// One active monitor as Windows lists it: its own name and id, and its adapter's name.
export type DisplayDevice = { name: string; id: string; adapter: string };

export type WindowInfo = {
  id: string;
  pid: number;
  title: string;
  className: string;
  exStyle: number;
  captureExcluded: boolean;
};

const SUSPICIOUS_WINDOW_TITLES = [
  "parakeet",
  "chatgpt",
  "claude",
  "gemini",
  "copilot",
  "deepseek",
  "perplexity",
  "final round",
  "finalround",
  "interview copilot",
  "interview coder",
  "interviewcoder",
  "cluely",
  "locked in ai",
  "lockedinai",
  "sensei ai",
  "sensai",
  "interview solver",
  "interviewman",
  "aceround",
  "ace round",
  "hedy ai",
  "hedyai",
  "pmodule",
  "interview assistant",
  "ai answer",
  "ai helper",
  "coding assistant",
  "answer overlay",
  "stealth mode",
  "invisible overlay",
];

const SUSPICIOUS_WINDOW_CLASSES = ["tcplistener", "websocketserver", "apiproxy", "tunnelserver"];

// Programs whose titles are documents, folders or mail: a file called "Gemini notes" open in
// Word is not an AI tool.
const TITLE_HOSTS = new Set([
  "explorer.exe",
  "winword.exe",
  "excel.exe",
  "powerpnt.exe",
  "onenote.exe",
  "outlook.exe",
  "notepad.exe",
  "wordpad.exe",
  "acrord32.exe",
  "acrobat.exe",
  "sumatrapdf.exe",
]);

const SAFE_WINDOW_CLASSES = [
  "chrome",
  "widgetwin",
  "msedge",
  "firefox",
  "opera",
  "shell_traywnd",
  "progman",
  "button",
  "tooltips_class32",
];

const AI_TOOL_PROCESS_KEYWORDS = [
  "pmodule",
  "parakeet",
  "finalround",
  "final round",
  "final_round",
  "interviewcoder",
  "interview-coder",
  "interview_coder",
  "cluely",
  "lockedin",
  "locked-in",
  "locked_in",
  "sensai",
  "sensei",
  "interviewsolver",
  "interview-solver",
  "interviewman",
  "interview-man",
  "aceround",
  "ace-round",
  "hedy",
  "hedyai",
  "interviewcopilot",
  "interview-copilot",
  "interviewassistant",
  "interview-assistant",
];

const AI_TOOL_PATH_KEYWORDS = [
  "parakeet",
  "pmodule",
  "finalroundai",
  "final round ai",
  "interviewcoder",
  "cluely",
  "lockedinai",
  "locked in ai",
  "sensaiai",
  "interviewsolver",
  "interviewman",
  "aceround",
  "hedyai",
];

const AUTOMATION_MARKERS = [
  "chromedriver",
  "geckodriver",
  "edgedriver",
  "phantomjs",
  "selenium",
  "webdriver",
];

// System pop-ups that legitimately draw click-through topmost windows.
const OVERLAY_ALLOWED = new Set([
  "explorer.exe",
  "searchhost.exe",
  "shellexperiencehost.exe",
  "textinputhost.exe",
  "nvidia share.exe",
  "nvidia overlay.exe",
  "gamebar.exe",
  "gamebarftserver.exe",
  "widgets.exe",
  "startmenuexperiencehost.exe",
  "msedgewebview2.exe",
  "runtimebroker.exe",
]);

// Laptop on-screen displays, trusted only from the driver store, which needs admin to write.
const OVERLAY_TRUSTED_IN_DRIVER_STORE = new Set(["fnhotkeyutility.exe"]);

export const OVERLAY_MIN_VISIBLE_MS = 5000;

// "loopback" alone also names ordinary audio interfaces, so only Rogue Amoeba's is listed.
// Apps that route audio through a virtual device while they run.
const VIRTUAL_AUDIO_FEEDERS = ["voicemeeter", "voicemeeterpro", "voicemeeter8", "audiorelay"];

const VIRTUAL_CAMERA_KEYWORDS = [
  "obs virtual camera",
  "obs-camera",
  "manycam",
  "snap camera",
  "xsplit vcam",
  "e2esoft",
  "logi capture",
  "logitech capture",
  "altercam",
  "camtwist",
  "mmhmm",
  "splitcam",
  "youcam",
  "virtual camera",
  "virtual webcam",
  "droidcam",
  "iriun",
  "camo",
  "epoccam",
  "ndi webcam",
  "ndi virtual",
  "streamlabs",
  "vmix",
  "finecam",
];

// HDMI capture cards are real hardware that can carry another machine's picture; they are
// reported, not blocked.
const CAPTURE_CARD_KEYWORDS = ["cam link", "hdmi capture", "capture card"];
// Cheap cards are named only this; "USB Video Device" is an ordinary webcam.
const CAPTURE_CARD_NAME = "usb video";

// NVIDIA Broadcast filters the real webcam's own picture, so it is not a substitute feed.
const VIRTUAL_CAMERA_ALLOWED = ["nvidia broadcast"];

// The app that feeds each camera, by image name without ".exe".
const VIRTUAL_CAMERA_FEEDERS: readonly (readonly [string, readonly string[]])[] = [
  ["obs", ["obs64", "obs32", "obs"]],
  ["manycam", ["manycam"]],
  ["snap camera", ["snap camera"]],
  ["xsplit", ["xsplit.vcam", "xsplitvcam"]],
  ["e2esoft", ["vcam"]],
  ["logi", ["logicapture", "logi capture"]],
  ["altercam", ["altercam"]],
  ["camtwist", ["camtwist"]],
  ["mmhmm", ["mmhmm"]],
  ["splitcam", ["splitcam"]],
  ["youcam", ["youcam"]],
  ["droidcam", ["droidcam", "droidcamapp"]],
  ["iriun", ["iriunwebcam"]],
  ["camo", ["camo"]],
  ["epoccam", ["epoccamtray"]],
  ["streamlabs", ["streamlabs obs", "streamlabs desktop"]],
  ["vmix", ["vmix64", "vmix"]],
  ["finecam", ["finecam"]],
];

// Guest-side tools only. Hyper-V and WSL host services must never be listed.
const VM_GUEST_PROCESSES = new Set([
  "vmtoolsd.exe",
  "vboxservice.exe",
  "vboxtray.exe",
  "qemu-ga.exe",
  "xenservice.exe",
]);
const VM_BIOS_KEYWORDS = ["vmware", "virtualbox", "innotek", "qemu", "parallels", "bochs"];

const RENAMED_BLOCKLIST = new Set(ALL_BLOCKED.filter((name) => name.endsWith(".exe")));

const lower = (text: string | null): string => (text ?? "").toLowerCase();
const stem = (name: string): string => name.replace(/\.[^.\\/]*$/, "");
const includesAny = (text: string, keywords: readonly string[]): boolean =>
  keywords.some((keyword) => text.includes(keyword));

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Whole words only, so "sensei.exe" is Sensei AI and "adobesenseihelper.exe" is not.
const wordMatcher = (keywords: readonly string[]) => {
  const words = new RegExp(
    `(?:^|[^a-z0-9])(?:${keywords.map(escapeRegExp).join("|")})(?:$|[^a-z0-9])`,
  );
  return (text: string | null): boolean => words.test(lower(text));
};

const isAiToolName = wordMatcher(AI_TOOL_PROCESS_KEYWORDS);
const isAiToolPath = wordMatcher(AI_TOOL_PATH_KEYWORDS);
const isSuspiciousTitle = wordMatcher(SUSPICIOUS_WINDOW_TITLES);

// Blank-looking characters some tools use so their name reads as empty (ParakeetAI ships as
// U+2800 ".exe").
const visible = (text: string): string => text.replace(/[⠀ㅤᅟᅠﾠ\p{C}\p{Z}]/gu, "");

// A name a person can read: the friendly name, the image, or failing that the install folder.
export const readableName = (name: string, path: string | null): string => {
  const known = displayName(lower(name));
  if (known !== lower(name)) return known;
  if (visible(stem(name))) return name;
  const folder = (path ?? "").split(/[\\/]/).slice(-2, -1)[0] ?? "";
  return visible(folder) ? folder : "";
};

const threatFor = (type: Threat["type"], proc: ProcessInfo): Threat => ({
  type,
  name: readableName(proc.name, proc.path),
  pid: proc.pid,
});

export const findAiTools = (procs: readonly ProcessInfo[]): Threat[] =>
  procs
    .filter((proc) => isAiToolName(proc.name) || isAiToolPath(proc.path))
    .map((proc) => threatFor("aiTool", proc));

const BLOCKED_NAMES = new Set(ALL_BLOCKED);

// A process start worth a check straight away rather than on the next tick.
export const isSuspiciousStart = (name: string): boolean =>
  BLOCKED_NAMES.has(name) || isAiToolName(name);

// Only the executable's own name: a developer's "selenium" project folder is not automation.
const imageName = (proc: ProcessInfo): string =>
  lower(proc.path).split(/[\\/]/).pop() || lower(proc.name);

export const findAutomation = (procs: readonly ProcessInfo[]): Threat[] =>
  procs
    .filter((proc) => includesAny(imageName(proc), AUTOMATION_MARKERS))
    .map((proc) => threatFor("automation", proc));

const WS_EX_CLICK_THROUGH_OVERLAY = 0x80000 | 0x20 | 0x8;

// An allowed name counts only from a folder that needs administrator rights to write, so a
// cheating overlay renamed "explorer.exe" is not exempt.
const isAllowedOverlay = (
  proc: ProcessInfo,
  { systemDirs, driverStore, osDirs = [] }: WindowScanContext,
): boolean => {
  const name = lower(proc.name);
  const path = lower(proc.path);
  if (osDirs.some((dir) => path.startsWith(dir))) return true;
  if (OVERLAY_ALLOWED.has(name)) return systemDirs.some((dir) => path.startsWith(`${dir}\\`));
  return OVERLAY_TRUSTED_IN_DRIVER_STORE.has(name) && path.startsWith(driverStore);
};

// Windows that matter for the overlay rules: click-through topmost layered, or hidden from
// screen capture. Their ids feed the persistence filter before findWindowThreats runs.
export const isOverlayCandidate = (win: WindowInfo): boolean =>
  (win.exStyle & WS_EX_CLICK_THROUGH_OVERLAY) === WS_EX_CLICK_THROUGH_OVERLAY ||
  win.captureExcluded;

// Remembers when each overlay was first seen; pop-ups like the volume display come and go.
export const keepPersistent = (
  firstSeen: ReadonlyMap<string, number>,
  ids: readonly string[],
  now: number,
): { firstSeen: Map<string, number>; persistent: Set<string> } => {
  const next = new Map(ids.map((id) => [id, firstSeen.get(id) ?? now]));
  const persistent = new Set(
    [...next].filter(([, since]) => now - since >= OVERLAY_MIN_VISIBLE_MS).map(([id]) => id),
  );
  return { firstSeen: next, persistent };
};

type WindowScanContext = {
  procs: readonly ProcessInfo[];
  persistent: ReadonlySet<string>;
  ownPaths: ReadonlySet<string>;
  // Lowercased, without a trailing separator: the Windows folder and Program Files.
  systemDirs: readonly string[];
  driverStore: string;
  osDirs?: readonly string[];
};

// One threat per process and type; titles and class names stay out of what is shown.
export const findWindowThreats = (
  windows: readonly WindowInfo[],
  context: WindowScanContext,
): Threat[] => {
  const { procs, persistent, ownPaths } = context;
  const byPid = new Map(procs.map((proc) => [proc.pid, proc]));
  const found = new Map<string, Threat>();
  const add = (type: Threat["type"], proc: ProcessInfo) => {
    found.set(`${type}:${proc.pid}`, threatFor(type, proc));
  };

  for (const win of windows) {
    const proc = byPid.get(win.pid);
    if (!proc || ownPaths.has(lower(proc.path))) continue;
    const className = lower(win.className);

    if (isSuspiciousTitle(win.title) && !TITLE_HOSTS.has(lower(proc.name))) {
      add("windowTitle", proc);
    }
    if (
      !includesAny(className, SAFE_WINDOW_CLASSES) &&
      includesAny(className, SUSPICIOUS_WINDOW_CLASSES)
    ) {
      add("windowClass", proc);
    }
    if (!persistent.has(win.id) || isAllowedOverlay(proc, context)) continue;
    if (win.captureExcluded) add("hiddenWindow", proc);
    else if (isOverlayCandidate(win)) add("overlay", proc);
  }
  return [...found.values()];
};

const normaliseOriginal = (original: string): string => {
  const name = lower(original).replace(/\.mui$/, "");
  return /\.[^.]+$/.test(name) ? name : `${name}.exe`;
};

// A blocked app renamed to dodge the image-name check, caught by its version resource.
export const findRenamedApps = (
  procs: readonly ProcessInfo[],
  originals: ReadonlyMap<string, string | null>,
  ownPaths: ReadonlySet<string>,
): Threat[] =>
  procs.flatMap((proc) => {
    const name = lower(proc.name);
    if (!proc.path || RENAMED_BLOCKLIST.has(name) || ownPaths.has(lower(proc.path))) return [];
    const raw = originals.get(proc.path);
    if (!raw) return [];
    const original = normaliseOriginal(raw);
    if (!RENAMED_BLOCKLIST.has(original) || original === name) return [];
    return [{ type: "renamedApp" as const, name: displayName(original), pid: proc.pid }];
  });

// Surface devices also report "Microsoft Corporation"; only Hyper-V guests say "Virtual Machine".
export const biosIsVm = (maker: string, model: string): boolean => {
  const both = `${lower(maker.trim())} ${lower(model.trim())}`;
  if (includesAny(both, VM_BIOS_KEYWORDS) || /\b(?:kvm|xen)\b/.test(both)) return true;
  return (
    lower(maker.trim()) === "microsoft corporation" && lower(model.trim()) === "virtual machine"
  );
};

// Guest drivers that only a virtual machine installs. Hyper-V host services are not here.
const VM_GUEST_SERVICES = [
  "vboxguest",
  "vboxsf",
  "vboxmouse",
  "vm3dmp",
  "vmhgfs",
  "vmmouse",
  "vioscsi",
  "viostor",
  "netkvm",
  "xenvbd",
  "prl_fs",
];

export type VmHints = { biosVersion: string; disk: string; services: readonly string[] };

// Weaker signs than the BIOS maker, so they are flags for a reviewer and never a block.
export const vmSignals = ({ biosVersion, disk, services }: VmHints): string[] => {
  const found = [biosVersion, disk].filter((text) => includesAny(lower(text), VM_BIOS_KEYWORDS));
  const installed = new Set(services.map(lower));
  return [...found, ...VM_GUEST_SERVICES.filter((service) => installed.has(service))];
};

export const hasVmGuestTools = (procs: readonly ProcessInfo[]): boolean =>
  procs.some(
    (proc) => VM_GUEST_PROCESSES.has(lower(proc.name)) || lower(proc.name).startsWith("prl_tools"),
  );

export const isCaptureCard = (label: string): boolean => {
  const name = lower(label);
  // Chromium adds the USB ids: "USB Video (534d:2109)".
  const bare = name.replace(/\s*\([\da-f]{4}:[\da-f]{4}\)$/, "");
  return bare === CAPTURE_CARD_NAME || includesAny(name, CAPTURE_CARD_KEYWORDS);
};

export const isVirtualCamera = (label: string): boolean => {
  const name = lower(label);
  return !includesAny(name, VIRTUAL_CAMERA_ALLOWED) && includesAny(name, VIRTUAL_CAMERA_KEYWORDS);
};

// A camera is live when its feeder runs (or, for OBS on Windows, its shared memory exists).
// One only installed comes back as a notice: OBS registers its camera on install.
export const findVirtualCameras = (
  labels: readonly string[],
  procs: readonly ProcessInfo[],
  obsLive: boolean | null,
): { threats: Threat[]; notices: string[] } => {
  const threats: Threat[] = [];
  const notices: string[] = [];
  const seen = new Set<string>();
  for (const raw of labels) {
    const label = raw.trim();
    if (seen.has(lower(label))) continue;
    if (isCaptureCard(label)) {
      seen.add(lower(label));
      notices.push(label);
      continue;
    }
    if (!isVirtualCamera(label)) continue;
    seen.add(lower(label));
    const images = VIRTUAL_CAMERA_FEEDERS.find(([vendor]) => lower(label).includes(vendor));
    const feeder = images && procs.find((proc) => images[1].includes(lower(stem(proc.name))));
    const live = images?.[0] === "obs" && obsLive !== null ? obsLive : Boolean(feeder);
    if (!live) {
      notices.push(label);
      continue;
    }
    threats.push(
      feeder
        ? { type: "virtualCamera", name: label, pid: feeder.pid }
        : {
            type: "virtualCamera",
            name: label,
          },
    );
  }
  return { threats, notices };
};

// Indirect-display drivers that turn a tablet, a phone or another PC into a second screen.
const VIRTUAL_DISPLAY_KEYWORDS = [
  "spacedesk",
  "parsec",
  "iddsampledriver",
  "idd sample",
  "usbmmidd",
  "duet display",
  "virtual display",
  "splashtop",
  "luna display",
];

// Miracast and Intel WiDi monitors carry these in their device ids.
const SCREEN_CAST_MARKERS = ["miracast", "widi"];

export const findDisplayThreats = (devices: readonly DisplayDevice[]): Threat[] =>
  devices.flatMap((device): Threat[] => {
    const text = lower(`${device.name} ${device.adapter}`);
    const name = device.name.trim() || device.adapter.trim();
    if (includesAny(lower(device.id), SCREEN_CAST_MARKERS)) return [{ type: "screenCast", name }];
    if (includesAny(text, VIRTUAL_DISPLAY_KEYWORDS)) return [{ type: "virtualDisplay", name }];
    return [];
  });

// Installed is only a notice, as with cameras; a routing app running makes it a threat. The
// microphone the interview actually opened is checked by label in main.
export const findVirtualAudio = (
  deviceNames: readonly string[],
  procs: readonly ProcessInfo[],
): { threats: Threat[]; notices: string[] } => {
  const names = [...new Set(deviceNames.map((name) => name.trim()))].filter(isVirtualAudio);
  const feeder = procs.find((proc) => VIRTUAL_AUDIO_FEEDERS.includes(lower(stem(proc.name))));
  if (!feeder) return { threats: [], notices: names };
  return {
    threats: names.map((name) => ({ type: "virtualAudio" as const, name, pid: feeder.pid })),
    notices: [],
  };
};
