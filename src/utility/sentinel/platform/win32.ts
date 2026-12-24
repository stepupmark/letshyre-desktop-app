import { join } from "node:path";
import { array, decode, load, proto, sizeof, struct } from "koffi";
import {
  biosIsVm,
  hasVmGuestTools,
  type DisplayDevice,
  type ProcessInfo,
  type WindowInfo,
} from "@shared/sentinel/deep-rules";
import type { Platform } from "./platform";
import { createInternetCheck, createWin32Wifi } from "./wifi-win32";

// Predefined registry roots are sign-extended 32-bit values on 64-bit Windows.
const HKEY_LOCAL_MACHINE = -2147483646;
const HKEY_CURRENT_USER = -2147483647;
const KEY_READ = 0x20019;
const RRF_RT_REG_SZ = 0x2;
const ERROR_SUCCESS = 0;
const INVALID_HANDLE = -1;

const TH32CS_SNAPPROCESS = 0x2;
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const PROCESS_QUERY_INFORMATION = 0x400;
const PROCESS_VM_READ = 0x10;
const LIST_MODULES_ALL = 0x3;
const RIM_TYPEMOUSE = 0;
const RIM_TYPEKEYBOARD = 1;
const PROCESS_TERMINATE = 0x1;
const PROCESS_SUSPEND_RESUME = 0x800;
const SYNCHRONIZE = 0x100000;
const GWL_EXSTYLE = -20;
const SM_REMOTESESSION = 0x1000;
const SM_REMOTECONTROL = 0x2001;
const FILE_MAP_READ = 0x4;
const DISPLAY_DEVICE_ACTIVE = 0x1;
const DISPLAY_DEVICE_MIRRORING_DRIVER = 0x8;
const DIGCF_PRESENT = 0x2;
const SPDRP_DEVICEDESC = 0x0;
const SPDRP_FRIENDLYNAME = 0xc;

const CAMERA_CLASS = "{ca3e7ab9-b4c3-4ae6-8251-579ef933890f}";
const IMAGE_CLASS = "{6bdd1fc6-810f-11d0-bec7-08002be2fc8a}";
const AUDIO_ENDPOINT_CLASS = "{c166523c-fe0c-4a94-a586-f1a80cfbbf3e}";
// DirectShow's video input category, where OBS, Snap Camera and the like register.
const DSHOW_VIDEO_INPUT = "CLSID\\{860BB310-5D01-11d0-BD3B-00A0C911CE86}\\Instance";
// OBS keeps this shared memory open only while its virtual camera is on.
const OBS_VIRTUALCAM_MAPPING = "OBSVirtualCamVideo";

const guidBytes = (guid: string): Buffer => {
  const hex = guid.replace(/[{}-]/g, "");
  const bytes = Buffer.alloc(16);
  bytes.writeUInt32LE(Number.parseInt(hex.slice(0, 8), 16), 0);
  bytes.writeUInt16LE(Number.parseInt(hex.slice(8, 12), 16), 4);
  bytes.writeUInt16LE(Number.parseInt(hex.slice(12, 16), 16), 6);
  Buffer.from(hex.slice(16), "hex").copy(bytes, 8);
  return bytes;
};

const displayDevice = (): Record<string, unknown> => ({ cb: sizeof("DISPLAY_DEVICEW") });

const toNumbers = (value: unknown): number[] => (Array.isArray(value) ? value.map(Number) : []);

const wide = (buffer: Buffer, chars: number): string =>
  buffer.toString("utf16le", 0, chars * 2).replace(/\0[\s\S]*$/, "");

// A Windows without the Wi-Fi library, such as a server, still gets every other check.
const orNull = <T>(create: () => T): T | null => {
  try {
    return create();
  } catch {
    return null;
  }
};

export const createWin32Platform = (): Platform => {
  const kernel32 = load("kernel32.dll");
  const user32 = load("user32.dll");
  const advapi32 = load("advapi32.dll");
  const setupapi = load("setupapi.dll");
  const versionDll = load("version.dll");
  const ntdll = load("ntdll.dll");

  struct("PROCESSENTRY32W", {
    dwSize: "uint32_t",
    cntUsage: "uint32_t",
    th32ProcessID: "uint32_t",
    th32DefaultHeapID: "uintptr_t",
    th32ModuleID: "uint32_t",
    cntThreads: "uint32_t",
    th32ParentProcessID: "uint32_t",
    pcPriClassBase: "int32_t",
    dwFlags: "uint32_t",
    szExeFile: array("char16_t", 260, "String"),
  });
  struct("DISPLAY_DEVICEW", {
    cb: "uint32_t",
    DeviceName: array("char16_t", 32, "String"),
    DeviceString: array("char16_t", 128, "String"),
    StateFlags: "uint32_t",
    DeviceID: array("char16_t", 128, "String"),
    DeviceKey: array("char16_t", 128, "String"),
  });
  const deviceInfoData = struct("SP_DEVINFO_DATA", {
    cbSize: "uint32_t",
    ClassGuid: array("uint8_t", 16),
    DevInst: "uint32_t",
    Reserved: "uintptr_t",
  });
  proto("int32_t __stdcall EnumWindowsProc(intptr_t hwnd, intptr_t lParam)");

  const api = {
    CloseHandle: kernel32.func("int32_t __stdcall CloseHandle(intptr_t h)"),
    CreateToolhelp32Snapshot: kernel32.func(
      "intptr_t __stdcall CreateToolhelp32Snapshot(uint32_t flags, uint32_t pid)",
    ),
    Process32FirstW: kernel32.func(
      "int32_t __stdcall Process32FirstW(intptr_t snap, _Inout_ PROCESSENTRY32W *entry)",
    ),
    Process32NextW: kernel32.func(
      "int32_t __stdcall Process32NextW(intptr_t snap, _Inout_ PROCESSENTRY32W *entry)",
    ),
    OpenProcess: kernel32.func(
      "intptr_t __stdcall OpenProcess(uint32_t access, int32_t inherit, uint32_t pid)",
    ),
    QueryFullProcessImageNameW: kernel32.func(
      "int32_t __stdcall QueryFullProcessImageNameW(intptr_t h, uint32_t flags, void *buf, _Inout_ uint32_t *size)",
    ),
    TerminateProcess: kernel32.func(
      "int32_t __stdcall TerminateProcess(intptr_t h, uint32_t code)",
    ),
    NtSuspendProcess: ntdll.func("int32_t __stdcall NtSuspendProcess(intptr_t h)"),
    NtResumeProcess: ntdll.func("int32_t __stdcall NtResumeProcess(intptr_t h)"),
    WaitForSingleObject: kernel32.func(
      "uint32_t __stdcall WaitForSingleObject(intptr_t h, uint32_t ms)",
    ),
    OpenFileMappingW: kernel32.func(
      "intptr_t __stdcall OpenFileMappingW(uint32_t access, int32_t inherit, str16 name)",
    ),
    EnumWindows: user32.func("int32_t __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lParam)"),
    IsWindowVisible: user32.func("int32_t __stdcall IsWindowVisible(intptr_t hwnd)"),
    GetForegroundWindow: user32.func("intptr_t __stdcall GetForegroundWindow()"),
    GetRawInputDeviceList: user32.func(
      "uint32_t __stdcall GetRawInputDeviceList(void *list, _Inout_ uint32_t *count, uint32_t size)",
    ),
    GetCurrentProcess: kernel32.func("intptr_t __stdcall GetCurrentProcess()"),
    CheckRemoteDebuggerPresent: kernel32.func(
      "int32_t __stdcall CheckRemoteDebuggerPresent(intptr_t h, _Out_ int32_t *present)",
    ),
    K32EnumProcessModulesEx: kernel32.func(
      "int32_t __stdcall K32EnumProcessModulesEx(intptr_t h, void *mods, uint32_t cb, _Out_ uint32_t *needed, uint32_t filter)",
    ),
    K32GetModuleFileNameExW: kernel32.func(
      "uint32_t __stdcall K32GetModuleFileNameExW(intptr_t h, intptr_t mod, void *buf, uint32_t size)",
    ),
    GetWindowLongPtrW: user32.func(
      "intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int32_t index)",
    ),
    GetWindowThreadProcessId: user32.func(
      "uint32_t __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32_t *pid)",
    ),
    GetWindowTextW: user32.func(
      "int32_t __stdcall GetWindowTextW(intptr_t hwnd, void *buf, int32_t max)",
    ),
    GetClassNameW: user32.func(
      "int32_t __stdcall GetClassNameW(intptr_t hwnd, void *buf, int32_t max)",
    ),
    GetWindowDisplayAffinity: user32.func(
      "int32_t __stdcall GetWindowDisplayAffinity(intptr_t hwnd, _Out_ uint32_t *affinity)",
    ),
    GetSystemMetrics: user32.func("int32_t __stdcall GetSystemMetrics(int32_t index)"),
    EnumDisplayDevicesW: user32.func(
      "int32_t __stdcall EnumDisplayDevicesW(str16 device, uint32_t index, _Inout_ DISPLAY_DEVICEW *dd, uint32_t flags)",
    ),
    RegOpenKeyExW: advapi32.func(
      "int32_t __stdcall RegOpenKeyExW(intptr_t key, str16 sub, uint32_t options, uint32_t sam, _Out_ intptr_t *result)",
    ),
    RegEnumKeyExW: advapi32.func(
      "int32_t __stdcall RegEnumKeyExW(intptr_t key, uint32_t index, void *name, _Inout_ uint32_t *len, void *reserved, void *cls, void *clsLen, void *time)",
    ),
    RegGetValueW: advapi32.func(
      "int32_t __stdcall RegGetValueW(intptr_t key, str16 sub, str16 value, uint32_t flags, void *type, void *data, _Inout_ uint32_t *size)",
    ),
    RegCloseKey: advapi32.func("int32_t __stdcall RegCloseKey(intptr_t key)"),
    SetupDiGetClassDevsW: setupapi.func(
      "intptr_t __stdcall SetupDiGetClassDevsW(void *guid, str16 enumerator, intptr_t parent, uint32_t flags)",
    ),
    SetupDiEnumDeviceInfo: setupapi.func(
      "int32_t __stdcall SetupDiEnumDeviceInfo(intptr_t set, uint32_t index, _Inout_ SP_DEVINFO_DATA *data)",
    ),
    SetupDiGetDeviceRegistryPropertyW: setupapi.func(
      "int32_t __stdcall SetupDiGetDeviceRegistryPropertyW(intptr_t set, SP_DEVINFO_DATA *data, uint32_t prop, void *type, void *buf, uint32_t size, void *required)",
    ),
    SetupDiDestroyDeviceInfoList: setupapi.func(
      "int32_t __stdcall SetupDiDestroyDeviceInfoList(intptr_t set)",
    ),
    GetFileVersionInfoSizeW: versionDll.func(
      "uint32_t __stdcall GetFileVersionInfoSizeW(str16 path, void *handle)",
    ),
    GetFileVersionInfoW: versionDll.func(
      "int32_t __stdcall GetFileVersionInfoW(str16 path, uint32_t handle, uint32_t len, void *data)",
    ),
    VerQueryValueW: versionDll.func(
      "int32_t __stdcall VerQueryValueW(void *block, str16 sub, _Out_ void **value, _Out_ uint32_t *len)",
    ),
  };

  // Image paths only change with the PID, so each is read once per process lifetime.
  const pathCache = new Map<string, string | null>();

  const imagePath = (pid: number): string | null => {
    const handle = Number(api.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid));
    if (!handle) return null;
    try {
      const buffer = Buffer.alloc(1024 * 2);
      const size = [1024];
      return api.QueryFullProcessImageNameW(handle, 0, buffer, size)
        ? wide(buffer, size[0] ?? 0)
        : null;
    } finally {
      api.CloseHandle(handle);
    }
  };

  const processes = (): ProcessInfo[] => {
    const snap = Number(api.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0));
    if (snap === INVALID_HANDLE) throw new Error("process snapshot failed");
    const found: ProcessInfo[] = [];
    try {
      const entry: Record<string, unknown> = { dwSize: sizeof("PROCESSENTRY32W") };
      for (let ok = api.Process32FirstW(snap, entry); ok; ok = api.Process32NextW(snap, entry)) {
        const pid = Number(entry["th32ProcessID"]);
        const name = String(entry["szExeFile"]);
        if (pid === 0) continue;
        const key = `${pid}:${name}`;
        if (!pathCache.has(key)) pathCache.set(key, imagePath(pid));
        found.push({
          pid,
          ppid: Number(entry["th32ParentProcessID"]),
          name,
          path: pathCache.get(key) ?? null,
        });
      }
    } finally {
      api.CloseHandle(snap);
    }
    const live = new Set(found.map((proc) => `${proc.pid}:${proc.name}`));
    for (const key of pathCache.keys()) if (!live.has(key)) pathCache.delete(key);
    return found;
  };

  const windows = (): WindowInfo[] => {
    const found: WindowInfo[] = [];
    const text = Buffer.alloc(512 * 2);
    const ok = api.EnumWindows((hwnd: number) => {
      if (!api.IsWindowVisible(hwnd)) return 1;
      const pid = [0];
      api.GetWindowThreadProcessId(hwnd, pid);
      const affinity = [0];
      api.GetWindowDisplayAffinity(hwnd, affinity);
      const titleLength = Number(api.GetWindowTextW(hwnd, text, 512));
      const title = wide(text, titleLength);
      const classLength = Number(api.GetClassNameW(hwnd, text, 512));
      found.push({
        id: String(hwnd),
        pid: pid[0] ?? 0,
        title,
        className: wide(text, classLength),
        exStyle: Number(api.GetWindowLongPtrW(hwnd, GWL_EXSTYLE)),
        captureExcluded: (affinity[0] ?? 0) !== 0,
      });
      return 1;
    }, 0);
    if (!ok) throw new Error("EnumWindows failed");
    return found;
  };

  const readString = (root: number, sub: string, value: string): string | null => {
    const buffer = Buffer.alloc(1024);
    const size = [buffer.length];
    const status = api.RegGetValueW(root, sub, value, RRF_RT_REG_SZ, null, buffer, size);
    return status === ERROR_SUCCESS ? wide(buffer, (size[0] ?? 0) / 2) : null;
  };

  const subkeys = (root: number, sub: string): string[] => {
    const handle = [0];
    if (api.RegOpenKeyExW(root, sub, 0, KEY_READ, handle) !== ERROR_SUCCESS) return [];
    const key = Number(handle[0]);
    const names: string[] = [];
    try {
      const buffer = Buffer.alloc(256 * 2);
      for (let index = 0; ; index += 1) {
        const length = [256];
        if (
          api.RegEnumKeyExW(key, index, buffer, length, null, null, null, null) !== ERROR_SUCCESS
        ) {
          break;
        }
        names.push(wide(buffer, length[0] ?? 0));
      }
    } finally {
      api.RegCloseKey(key);
    }
    return names;
  };

  const directShowCameras = (): string[] =>
    [
      [HKEY_LOCAL_MACHINE, `SOFTWARE\\Classes\\${DSHOW_VIDEO_INPUT}`],
      [HKEY_LOCAL_MACHINE, `SOFTWARE\\WOW6432Node\\Classes\\${DSHOW_VIDEO_INPUT}`],
      [HKEY_CURRENT_USER, `Software\\Classes\\${DSHOW_VIDEO_INPUT}`],
    ].flatMap(([root, path]) =>
      subkeys(Number(root), String(path)).flatMap(
        (filter) => readString(Number(root), `${String(path)}\\${filter}`, "FriendlyName") ?? [],
      ),
    );

  const devicesOfClass = (classGuid: string): string[] => {
    const set = Number(api.SetupDiGetClassDevsW(guidBytes(classGuid), null, 0, DIGCF_PRESENT));
    if (set === INVALID_HANDLE) throw new Error(`device query failed for ${classGuid}`);
    const names: string[] = [];
    try {
      const buffer = Buffer.alloc(512 * 2);
      for (let index = 0; ; index += 1) {
        const data: Record<string, unknown> = { cbSize: sizeof(deviceInfoData) };
        if (!api.SetupDiEnumDeviceInfo(set, index, data)) break;
        const read = (prop: number) => {
          buffer.fill(0);
          return api.SetupDiGetDeviceRegistryPropertyW(
            set,
            data,
            prop,
            null,
            buffer,
            buffer.length,
            null,
          )
            ? wide(buffer, 512)
            : "";
        };
        const name = read(SPDRP_FRIENDLYNAME) || read(SPDRP_DEVICEDESC);
        if (name) names.push(name);
      }
    } finally {
      api.SetupDiDestroyDeviceInfoList(set);
    }
    return names;
  };

  const displays = (): DisplayDevice[] => {
    const found: DisplayDevice[] = [];
    for (let i = 0; ; i += 1) {
      const adapter = displayDevice();
      if (!api.EnumDisplayDevicesW(null, i, adapter, 0)) break;
      if (!(Number(adapter["StateFlags"]) & DISPLAY_DEVICE_ACTIVE)) continue;
      for (let j = 0; ; j += 1) {
        const monitor = displayDevice();
        if (!api.EnumDisplayDevicesW(String(adapter["DeviceName"]), j, monitor, 0)) break;
        const flags = Number(monitor["StateFlags"]);
        if (flags & DISPLAY_DEVICE_ACTIVE && !(flags & DISPLAY_DEVICE_MIRRORING_DRIVER)) {
          found.push({
            name: String(monitor["DeviceString"]),
            id: String(monitor["DeviceID"]),
            adapter: String(adapter["DeviceString"]),
          });
        }
      }
    }
    return found;
  };

  const originalName = (path: string): string | null => {
    const size = Number(api.GetFileVersionInfoSizeW(path, null));
    if (!size) return null;
    const block = Buffer.alloc(size);
    if (!api.GetFileVersionInfoW(path, 0, size, block)) return null;
    const query = (sub: string): [unknown, number] | null => {
      const value: unknown[] = [null];
      const length = [0];
      return api.VerQueryValueW(block, sub, value, length) && value[0]
        ? [value[0], length[0] ?? 0]
        : null;
    };
    const translation = query("\\VarFileInfo\\Translation");
    const words = translation
      ? toNumbers(decode(translation[0], "uint16_t", Math.floor(translation[1] / 2)))
      : [];
    const languages: string[] = [];
    for (let i = 0; i + 1 < words.length; i += 2) {
      const pair = [words[i] ?? 0, words[i + 1] ?? 0];
      languages.push(pair.map((word) => word.toString(16).padStart(4, "0")).join(""));
    }
    for (const field of ["OriginalFilename", "InternalName"]) {
      for (const language of languages) {
        const found = query(`\\StringFileInfo\\${language}\\${field}`);
        if (!found || found[1] === 0) continue;
        const text = String(decode(found[0], "char16_t", found[1]))
          .split("\0")[0]
          ?.trim();
        if (text) return text;
      }
    }
    return null;
  };

  const terminate = (pid: number): boolean => {
    const handle = Number(api.OpenProcess(PROCESS_TERMINATE | SYNCHRONIZE, 0, pid));
    if (!handle) return false;
    try {
      if (!api.TerminateProcess(handle, 1)) return false;
      api.WaitForSingleObject(handle, 2000);
      return true;
    } finally {
      api.CloseHandle(handle);
    }
  };

  const withSuspendRight = (pid: number, call: (handle: number) => number): boolean => {
    const handle = Number(api.OpenProcess(PROCESS_SUSPEND_RESUME, 0, pid));
    if (!handle) return false;
    try {
      return call(handle) >= 0;
    } finally {
      api.CloseHandle(handle);
    }
  };

  const systemRoot = process.env["SystemRoot"] ?? "C:\\Windows";
  const windowsDir = `${systemRoot.replace(/[\\/]+$/, "").toLowerCase()}\\`;
  const systemDirs = [systemRoot, process.env["ProgramFiles"], process.env["ProgramFiles(x86)"]]
    .filter((dir): dir is string => Boolean(dir))
    .map((dir) => dir.replace(/[\\/]+$/, "").toLowerCase());

  const SERVICES_KEY = "SYSTEM\\CurrentControlSet\\Services";
  const vmHints = () => ({
    biosVersion:
      readString(HKEY_LOCAL_MACHINE, "HARDWARE\\DESCRIPTION\\System\\BIOS", "BIOSVersion") ?? "",
    disk: readString(HKEY_LOCAL_MACHINE, `${SERVICES_KEY}\\disk\\Enum`, "0") ?? "",
    services: subkeys(HKEY_LOCAL_MACHINE, SERVICES_KEY),
  });

  // RAWINPUTDEVICELIST is a handle and a type, 16 bytes on x64.
  const inputDevices = () => {
    const ENTRY = 16;
    const count = [0];
    api.GetRawInputDeviceList(null, count, ENTRY);
    const buffer = Buffer.alloc((count[0] ?? 0) * ENTRY);
    const read = Number(api.GetRawInputDeviceList(buffer, count, ENTRY));
    if (read === 0xffffffff) throw new Error("raw input list failed");
    const types = Array.from({ length: read }, (_, i) => buffer.readUInt32LE(i * ENTRY + 8));
    return {
      mice: types.filter((type) => type === RIM_TYPEMOUSE).length,
      keyboards: types.filter((type) => type === RIM_TYPEKEYBOARD).length,
    };
  };

  const isDebugged = (handle: number): boolean => {
    const present = [0];
    return Boolean(api.CheckRemoteDebuggerPresent(handle, present)) && Boolean(present[0]);
  };

  const selfCheck = (mainPid: number, installDir: string) => {
    const self = isDebugged(Number(api.GetCurrentProcess()));
    const handle = Number(api.OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, 0, mainPid));
    if (!handle) return { debugged: self, foreign: [] };
    try {
      const mods = Buffer.alloc(1024 * 8);
      const needed = [0];
      if (!api.K32EnumProcessModulesEx(handle, mods, mods.length, needed, LIST_MODULES_ALL)) {
        return { debugged: self || isDebugged(handle), foreign: [] };
      }
      const name = Buffer.alloc(1024 * 2);
      const allowed = [installDir, ...systemDirs].map((dir) => `${dir}\\`);
      const foreign: string[] = [];
      for (let i = 0; i < Math.min(needed[0] ?? 0, mods.length) / 8; i += 1) {
        const mod = Number(mods.readBigUInt64LE(i * 8));
        const length = Number(api.K32GetModuleFileNameExW(handle, mod, name, 1024));
        const path = wide(name, length).toLowerCase();
        if (path && !allowed.some((dir) => path.startsWith(dir))) foreign.push(path);
      }
      return { debugged: self || isDebugged(handle), foreign };
    } finally {
      api.CloseHandle(handle);
    }
  };

  const foregroundProcess: Platform["foregroundProcess"] = () => {
    const hwnd = Number(api.GetForegroundWindow());
    if (!hwnd) return null;
    const pid = [0];
    api.GetWindowThreadProcessId(hwnd, pid);
    if (!pid[0]) return null;
    const path = imagePath(pid[0])?.toLowerCase() ?? null;
    // UAC and other prompts running as the system give no path; the process list names them.
    const name =
      path?.split("\\").pop() ??
      processes()
        .find((proc) => proc.pid === pid[0])
        ?.name.toLowerCase();
    return {
      pid: pid[0],
      name: name || null,
      fromWindows: path === null || path.startsWith(windowsDir),
    };
  };

  return {
    processes,
    windows,
    foregroundProcess,
    internet: orNull(createInternetCheck),
    wifi: orNull(createWin32Wifi),
    remoteSession: () =>
      Boolean(api.GetSystemMetrics(SM_REMOTESESSION)) ||
      Boolean(api.GetSystemMetrics(SM_REMOTECONTROL)),
    virtualMachine: (procs) => {
      const bios = "HARDWARE\\DESCRIPTION\\System\\BIOS";
      const maker = readString(HKEY_LOCAL_MACHINE, bios, "SystemManufacturer") ?? "";
      const model = readString(HKEY_LOCAL_MACHINE, bios, "SystemProductName") ?? "";
      return biosIsVm(maker, model) || hasVmGuestTools(procs);
    },
    cameraNames: () => [
      ...directShowCameras(),
      ...devicesOfClass(CAMERA_CLASS),
      ...devicesOfClass(IMAGE_CLASS),
    ],
    obsVirtualCamLive: () => {
      const handle = Number(api.OpenFileMappingW(FILE_MAP_READ, 0, OBS_VIRTUALCAM_MAPPING));
      if (handle) api.CloseHandle(handle);
      return Boolean(handle);
    },
    audioDeviceNames: () => devicesOfClass(AUDIO_ENDPOINT_CLASS),
    displays,
    originalName,
    terminate,
    suspend: (pid) => withSuspendRight(pid, (handle) => Number(api.NtSuspendProcess(handle))),
    resume: (pid) => {
      withSuspendRight(pid, (handle) => Number(api.NtResumeProcess(handle)));
    },
    driverStore: join(systemRoot, "System32", "DriverStore", "FileRepository").toLowerCase(),
    systemDirs,
    osDirs: [],
    vmHints,
    inputDevices,
    selfCheck,
  };
};
