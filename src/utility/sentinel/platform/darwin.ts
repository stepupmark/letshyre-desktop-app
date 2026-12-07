import { execFile, execFileSync } from "node:child_process";
import { basename } from "node:path";
import { load } from "koffi";
import { z } from "zod";
import { appBundleOf } from "@shared/blocklist/blocklist";
import type { DisplayDevice, ProcessInfo, WindowInfo } from "@shared/sentinel/deep-rules";
import type { Platform } from "./platform";

// Written and type-checked on Windows; every native call here needs the macOS rows of the
// lab matrix. Each check falls back to the old answer when its binding fails, so a wrong
// binding never turns into an unverified scan.

const TIMEOUT_MS = 8000;
const DEVICE_REFRESH_MS = 60_000;
const UTF8 = 0x0800_0100;
const PROC_PIDTBSDINFO = 3;
const BSDINFO_SIZE = 136;
const BSDINFO_PPID_OFFSET = 16;
const ON_SCREEN_ONLY = 1;
const CF_NUMBER_SINT64 = 4;
// Above normal app windows: floating panels, status items and overlays.
const OVERLAY_LAYER = 3;
const WS_EX_CLICK_THROUGH_OVERLAY = 0x80000 | 0x20 | 0x8;

const run = (command: string, args: string[]): string =>
  execFileSync(command, args, { encoding: "utf8", timeout: TIMEOUT_MS });

const cameraListSchema = z.object({
  SPCameraDataType: z
    .array(z.object({ _name: z.string() }).transform((camera) => camera["_name"]))
    .catch([]),
});

const audioListSchema = z.object({
  SPAudioDataType: z
    .array(
      z
        .object({
          _items: z
            .array(z.object({ _name: z.string() }).transform((item) => item["_name"]))
            .catch([]),
        })
        .transform((group) => group["_items"]),
    )
    .catch([]),
});

// system_profiler can take seconds, so it runs in the background and the scan reads the
// last answer.
const backgroundList = (dataType: string, parse: (json: unknown) => string[]) => {
  let value: string[] = [];
  let at = 0;
  let running = false;
  return (): string[] => {
    if (!running && Date.now() - at > DEVICE_REFRESH_MS) {
      running = true;
      execFile(
        "system_profiler",
        [dataType, "-json"],
        { encoding: "utf8", timeout: TIMEOUT_MS * 4 },
        (error, stdout) => {
          running = false;
          at = Date.now();
          if (error) return;
          try {
            value = parse(JSON.parse(stdout || "{}"));
          } catch {
            value = [];
          }
        },
      );
    }
    return value;
  };
};

const psProcesses = (): ProcessInfo[] =>
  run("ps", ["-axo", "pid=,ppid=,comm="])
    .split("\n")
    .flatMap((line) => {
      const match = /^\s*(\d+)\s+(\d+)\s+(.+)$/.exec(line);
      if (!match) return [];
      const path = match[3]?.trim() ?? "";
      return [{ pid: Number(match[1]), ppid: Number(match[2]), name: nameOf(path), path }];
    });

// The app bundle when the process lives in one ("brave browser.app"), else the executable.
const nameOf = (path: string): string => appBundleOf(path) ?? basename(path);

const createNative = () => {
  const system = load("/usr/lib/libSystem.B.dylib");
  const cg = load("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics");
  const cf = load("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation");
  const api = {
    proc_listallpids: system.func("int proc_listallpids(_Out_ void *buffer, int size)"),
    proc_pidpath: system.func("int proc_pidpath(int pid, _Out_ void *buffer, uint32_t size)"),
    proc_pidinfo: system.func(
      "int proc_pidinfo(int pid, int flavor, uint64_t arg, _Out_ void *buffer, int size)",
    ),
    CGGetOnlineDisplayList: cg.func(
      "int32_t CGGetOnlineDisplayList(uint32_t max, _Out_ uint32_t *displays, _Out_ uint32_t *count)",
    ),
    CGDisplayIsInMirrorSet: cg.func("int32_t CGDisplayIsInMirrorSet(uint32_t display)"),
    CGDisplayIsBuiltin: cg.func("int32_t CGDisplayIsBuiltin(uint32_t display)"),
    CGWindowListCopyWindowInfo: cg.func(
      "void *CGWindowListCopyWindowInfo(uint32_t option, uint32_t relativeTo)",
    ),
    CFArrayGetCount: cf.func("long CFArrayGetCount(void *array)"),
    CFArrayGetValueAtIndex: cf.func("void *CFArrayGetValueAtIndex(void *array, long index)"),
    CFDictionaryGetValue: cf.func("void *CFDictionaryGetValue(void *dict, void *key)"),
    CFNumberGetValue: cf.func(
      "bool CFNumberGetValue(void *number, int type, _Out_ int64_t *value)",
    ),
    CFStringGetCString: cf.func(
      "bool CFStringGetCString(void *string, _Out_ void *buffer, long size, uint32_t encoding)",
    ),
    CFStringCreateWithCString: cf.func(
      "void *CFStringCreateWithCString(void *allocator, const char *text, uint32_t encoding)",
    ),
    CFRelease: cf.func("void CFRelease(void *object)"),
  };

  const key = (name: string): unknown => api.CFStringCreateWithCString(null, name, UTF8);
  const KEYS = {
    pid: key("kCGWindowOwnerPID"),
    number: key("kCGWindowNumber"),
    layer: key("kCGWindowLayer"),
    name: key("kCGWindowName"),
    sharing: key("kCGWindowSharingState"),
  };

  const numberOf = (dict: unknown, name: unknown): number | null => {
    const value = api.CFDictionaryGetValue(dict, name);
    if (!value) return null;
    const out = [0];
    return api.CFNumberGetValue(value, CF_NUMBER_SINT64, out) ? Number(out[0]) : null;
  };

  const textOf = (dict: unknown, name: unknown): string => {
    const value = api.CFDictionaryGetValue(dict, name);
    if (!value) return "";
    const buffer = Buffer.alloc(1024);
    if (!api.CFStringGetCString(value, buffer, buffer.length, UTF8)) return "";
    return buffer.toString("utf8", 0, Math.max(0, buffer.indexOf(0)));
  };

  const pathOf = (pid: number): string | null => {
    const buffer = Buffer.alloc(4096);
    const length = Number(api.proc_pidpath(pid, buffer, buffer.length));
    return length > 0 ? buffer.toString("utf8", 0, length) : null;
  };

  const ppidOf = (pid: number): number => {
    const info = Buffer.alloc(BSDINFO_SIZE);
    return Number(api.proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, info, BSDINFO_SIZE)) === BSDINFO_SIZE
      ? info.readUInt32LE(BSDINFO_PPID_OFFSET)
      : 0;
  };

  return {
    processes: (): ProcessInfo[] => {
      const buffer = Buffer.alloc(4 * 8192);
      const count = Number(api.proc_listallpids(buffer, buffer.length));
      if (count <= 0) throw new Error("proc_listallpids failed");
      return Array.from({ length: count }, (_, i) => buffer.readInt32LE(i * 4))
        .filter((pid) => pid > 0)
        .flatMap((pid) => {
          const path = pathOf(pid);
          return path ? [{ pid, ppid: ppidOf(pid), name: nameOf(path), path }] : [];
        });
    },

    // Mirrored panels, AirPlay and Sidecar are all online displays.
    displays: (): DisplayDevice[] => {
      const ids = new Uint32Array(32);
      const count = [0];
      if (api.CGGetOnlineDisplayList(ids.length, ids, count) !== 0) {
        throw new Error("CGGetOnlineDisplayList failed");
      }
      return Array.from(ids.slice(0, count[0] ?? 0), (id) => ({
        name: api.CGDisplayIsBuiltin(id) ? "Built-in display" : `Display ${id}`,
        id: api.CGDisplayIsInMirrorSet(id) ? `mirror:${id}` : String(id),
        adapter: "",
      }));
    },

    // Windows owned by main are ours (content protection makes them unshareable).
    windows: (ownPid: number): WindowInfo[] => {
      const list = api.CGWindowListCopyWindowInfo(ON_SCREEN_ONLY, 0);
      if (!list) throw new Error("CGWindowListCopyWindowInfo failed");
      try {
        const found: WindowInfo[] = [];
        for (let i = 0; i < Number(api.CFArrayGetCount(list)); i += 1) {
          const dict = api.CFArrayGetValueAtIndex(list, i);
          const pid = numberOf(dict, KEYS.pid) ?? 0;
          if (!pid || pid === ownPid) continue;
          found.push({
            id: String(numberOf(dict, KEYS.number) ?? i),
            pid,
            title: textOf(dict, KEYS.name),
            className: "",
            exStyle:
              (numberOf(dict, KEYS.layer) ?? 0) >= OVERLAY_LAYER ? WS_EX_CLICK_THROUGH_OVERLAY : 0,
            captureExcluded: numberOf(dict, KEYS.sharing) === 0,
          });
        }
        return found;
      } finally {
        api.CFRelease(list);
      }
    },
  };
};

type Native = ReturnType<typeof createNative>;

export const createDarwinPlatform = (): Platform => {
  let native: Native | null = null;
  try {
    native = createNative();
  } catch {
    native = null;
  }
  // A binding that throws is dropped for the rest of the run, and the old answer is used.
  const guarded = <T>(call: (bindings: Native) => T, fallback: () => T): T => {
    if (!native) return fallback();
    try {
      return call(native);
    } catch {
      native = null;
      return fallback();
    }
  };
  const cameras = backgroundList(
    "SPCameraDataType",
    (json) => cameraListSchema.parse(json).SPCameraDataType,
  );
  const audio = backgroundList("SPAudioDataType", (json) =>
    audioListSchema.parse(json).SPAudioDataType.flat(),
  );

  return {
    processes: () => guarded((bindings) => bindings.processes(), psProcesses),
    windows: () =>
      guarded(
        (bindings) => bindings.windows(process.ppid),
        () => [],
      ),
    // Screen Sharing and Remote Management start this only while someone is connected.
    remoteSession: () =>
      guarded(
        (bindings) =>
          bindings.processes().some((proc) => basename(proc.path ?? "") === "screensharingd"),
        () => false,
      ),
    virtualMachine: () => run("sysctl", ["-n", "kern.hv_vmm_present"]).trim() === "1",
    cameraNames: cameras,
    obsVirtualCamLive: () => null,
    audioDeviceNames: audio,
    displays: () =>
      guarded(
        (bindings) => bindings.displays(),
        () => null,
      ),
    originalName: () => null,
    terminate: (pid) => {
      try {
        process.kill(pid, "SIGKILL");
        return true;
      } catch {
        return false;
      }
    },
    suspend: (pid) => {
      try {
        process.kill(pid, "SIGSTOP");
        return true;
      } catch {
        return false;
      }
    },
    resume: (pid) => {
      try {
        process.kill(pid, "SIGCONT");
      } catch {
        // Already gone.
      }
    },
    driverStore: "",
    systemDirs: [],
    osDirs: ["/system/", "/usr/libexec/", "/usr/sbin/", "/usr/bin/", "/library/apple/"],
    foregroundProcess: () => null,
    vmHints: () => ({ biosVersion: "", disk: "", services: [] }),
    inputDevices: () => null,
    selfCheck: () => ({ debugged: false, foreign: [] }),
  };
};
