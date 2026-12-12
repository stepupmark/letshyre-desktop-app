import { existsSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Worker } from "node:worker_threads";
import { load } from "koffi";

// The hook runs on its own thread with its own message loop, so a slow scan on the
// sentinel's thread can never make Windows drop it. Windows also drops a hook that once
// answered too slowly, so it is re-installed every few seconds.
const KEY_HOOK_SOURCE = `
const { parentPort, workerData } = require("node:worker_threads");
const koffi = require(workerData.koffi);
const user32 = koffi.load("user32.dll");
const kernel32 = koffi.load("kernel32.dll");
koffi.struct("KBDLLHOOKSTRUCT", { vkCode: "uint32_t", scanCode: "uint32_t", flags: "uint32_t", time: "uint32_t", extra: "uintptr_t" });
koffi.struct("MSG", { hwnd: "intptr_t", message: "uint32_t", wParam: "uintptr_t", lParam: "intptr_t", time: "uint32_t", x: "int32_t", y: "int32_t", priv: "uint32_t" });
const HookProc = koffi.proto("intptr_t __stdcall HookProc(int32_t code, uintptr_t wParam, void *lParam)");
const SetWindowsHookExW = user32.func("intptr_t __stdcall SetWindowsHookExW(int32_t id, HookProc *proc, intptr_t mod, uint32_t thread)");
const UnhookWindowsHookEx = user32.func("int32_t __stdcall UnhookWindowsHookEx(intptr_t hook)");
const CallNextHookEx = user32.func("intptr_t __stdcall CallNextHookEx(intptr_t hook, int32_t code, uintptr_t wParam, void *lParam)");
const GetAsyncKeyState = user32.func("int16_t __stdcall GetAsyncKeyState(int32_t key)");
const GetMessageW = user32.func("int32_t __stdcall GetMessageW(_Out_ MSG *msg, intptr_t hwnd, uint32_t min, uint32_t max)");
const SetTimer = user32.func("uintptr_t __stdcall SetTimer(intptr_t hwnd, uintptr_t id, uint32_t ms, void *proc)");
const GetCurrentThreadId = kernel32.func("uint32_t __stdcall GetCurrentThreadId()");
const GetModuleHandleW = kernel32.func("intptr_t __stdcall GetModuleHandleW(str16 name)");

const VK_TAB = 0x09, VK_ESCAPE = 0x1b, VK_CONTROL = 0x11, VK_LWIN = 0x5b, VK_RWIN = 0x5c;
const VK_SNAPSHOT = 0x2c, WM_KEYDOWN = 0x100, WM_SYSKEYDOWN = 0x104;
const LLKHF_INJECTED = 0x10, LLKHF_ALTDOWN = 0x20, WM_TIMER = 0x113;
let injected = 0, printScreen = 0;

// The Windows key alone opens every Win+ shortcut, so blocking it covers them all.
const shouldBlock = (vk, alt, ctrl) =>
  vk === VK_LWIN || vk === VK_RWIN || (alt && (vk === VK_TAB || vk === VK_ESCAPE)) || (ctrl && vk === VK_ESCAPE);

const onKey = (code, wParam, lParam) => {
  if (code === 0) {
    const info = koffi.decode(lParam, "KBDLLHOOKSTRUCT");
    // Counted here, sent with the timer: a key sent by a program or remote tool, and PrintScreen.
    const message = Number(wParam);
    if (message === WM_KEYDOWN || message === WM_SYSKEYDOWN) {
      if (info.flags & LLKHF_INJECTED) injected += 1;
      if (info.vkCode === VK_SNAPSHOT) printScreen += 1;
    }
    const ctrl = (GetAsyncKeyState(VK_CONTROL) & 0x8000) !== 0;
    if (shouldBlock(info.vkCode, (info.flags & LLKHF_ALTDOWN) !== 0, ctrl)) return 1;
  }
  return CallNextHookEx(0, code, wParam, lParam);
};

const proc = koffi.register(onKey, koffi.pointer(HookProc));
const install = () => SetWindowsHookExW(13, proc, GetModuleHandleW(null), 0);
let hook = install();
parentPort.postMessage({ threadId: GetCurrentThreadId(), hooked: Boolean(hook) });
SetTimer(0, 0, 5000, null);
const msg = {};
while (GetMessageW(msg, 0, 0, 0) > 0) {
  if (msg.message === WM_TIMER) {
    UnhookWindowsHookEx(hook);
    hook = install();
    if (injected || printScreen) parentPort.postMessage({ injected, printScreen });
    injected = 0;
    printScreen = 0;
  }
}
UnhookWindowsHookEx(hook);
koffi.unregister(proc);
`;

const WM_QUIT = 0x12;
const SW_HIDE = 0;
const SW_SHOWNA = 8;
const HWND_NOTOPMOST = -2;
// No size, no move, no activation, and posted rather than sent: the window's thread may be hung.
const SWP_UNPIN = 0x0001 | 0x0002 | 0x0010 | 0x4000;
const TASKBAR_CLASSES = ["Shell_TrayWnd", "Shell_SecondaryTrayWnd"];

export type InputReport = { injected: number; printScreen: number };

export type Lockdown = {
  start: () => Promise<boolean>;
  stop: () => void;
  isActive: () => boolean;
  // Takes windows out of always-on-top, so a hung app's kiosk window stops covering everything.
  unpin: (hwnds: readonly number[]) => void;
};

export const createWin32Lockdown = (
  restoreFile: string,
  onInput: (report: InputReport) => void,
): Lockdown => {
  const user32 = load("user32.dll");
  const FindWindowExW = user32.func(
    "intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)",
  );
  const IsWindowVisible = user32.func("int32_t __stdcall IsWindowVisible(intptr_t hwnd)");
  const ShowWindow = user32.func("int32_t __stdcall ShowWindow(intptr_t hwnd, int32_t cmd)");
  const SetWindowPos = user32.func(
    "int32_t __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int32_t x, int32_t y, int32_t cx, int32_t cy, uint32_t flags)",
  );
  const PostThreadMessageW = user32.func(
    "int32_t __stdcall PostThreadMessageW(uint32_t thread, uint32_t msg, uintptr_t w, intptr_t l)",
  );

  const taskbars = (): number[] =>
    TASKBAR_CLASSES.flatMap((cls) => {
      const found: number[] = [];
      for (let hwnd = Number(FindWindowExW(0, 0, cls, null)); hwnd && found.length < 32;) {
        found.push(hwnd);
        hwnd = Number(FindWindowExW(0, hwnd, cls, null));
      }
      return found;
    });

  const showTaskbars = (): void => {
    for (const hwnd of taskbars()) if (!IsWindowVisible(hwnd)) ShowWindow(hwnd, SW_SHOWNA);
    rmSync(restoreFile, { force: true });
  };

  // A crash while locked leaves the restore file behind; the next start puts things back.
  if (existsSync(restoreFile)) showTaskbars();

  let worker: Worker | null = null;
  let threadId = 0;
  let active = false;
  let rehide: NodeJS.Timeout | null = null;

  const hideTaskbars = (): void => {
    for (const hwnd of taskbars()) if (IsWindowVisible(hwnd)) ShowWindow(hwnd, SW_HIDE);
  };

  const startKeyHook = (): Promise<boolean> =>
    new Promise((resolve) => {
      const koffi = createRequire(__filename).resolve("koffi");
      const current = new Worker(KEY_HOOK_SOURCE, { eval: true, workerData: { koffi } });
      worker = current;
      current.once("message", (message: { threadId: number; hooked: boolean }) => {
        if (worker !== current) {
          resolve(false);
          return;
        }
        threadId = message.threadId;
        resolve(message.hooked);
        current.on("message", onInput);
      });
      current.once("error", () => resolve(false));
      current.once("exit", () => resolve(false));
    });

  return {
    start: async () => {
      if (active) return true;
      // Written before anything changes, so a crash can always be undone.
      writeFileSync(restoreFile, JSON.stringify({ lockedAt: new Date().toISOString() }));
      active = true;
      hideTaskbars();
      // Explorer brings the taskbar back on its own, for example after a display change.
      rehide = setInterval(hideTaskbars, 1000);
      return startKeyHook();
    },
    stop: () => {
      if (!active) return;
      active = false;
      if (rehide) clearInterval(rehide);
      rehide = null;
      if (threadId) PostThreadMessageW(threadId, WM_QUIT, 0, 0);
      const current = worker;
      worker = null;
      threadId = 0;
      setTimeout(() => void current?.terminate(), 2000);
      showTaskbars();
    },
    isActive: () => active,
    unpin: (hwnds) => {
      for (const hwnd of hwnds) SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, SWP_UNPIN);
    },
  };
};
