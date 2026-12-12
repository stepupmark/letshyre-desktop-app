import { load } from "koffi";

const SYNCHRONIZE = 0x100000;
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const WAIT_TIMEOUT = 0x102;
// FILETIME counts 100 ns steps from 1601, which is this many ms before 1970.
const EPOCH_GAP_MS = 11_644_473_600_000;
// Chromium reports the start time from the same call, rounded to the millisecond.
const START_TOLERANCE_MS = 1000;

export const sameStart = (filetime: number, startedAtMs: number): boolean =>
  Math.abs(filetime / 10_000 - EPOCH_GAP_MS - startedAtMs) <= START_TOLERANCE_MS;

// The handle is opened once and kept, so it still means main after Windows hands the PID to
// another process. Null when the PID is gone or no longer the process that started us.
export const watchProcess = (pid: number, startedAtMs: number): (() => boolean) | null => {
  const kernel32 = load("kernel32.dll");
  const OpenProcess = kernel32.func(
    "intptr_t __stdcall OpenProcess(uint32_t access, int32_t inherit, uint32_t pid)",
  );
  const GetProcessTimes = kernel32.func(
    "int32_t __stdcall GetProcessTimes(intptr_t h, _Out_ uint64_t *created, _Out_ uint64_t *exited, _Out_ uint64_t *kernel, _Out_ uint64_t *user)",
  );
  const WaitForSingleObject = kernel32.func(
    "uint32_t __stdcall WaitForSingleObject(intptr_t h, uint32_t ms)",
  );
  const CloseHandle = kernel32.func("int32_t __stdcall CloseHandle(intptr_t h)");

  const handle = Number(OpenProcess(SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid));
  if (!handle) return null;
  const created = [0];
  if (
    !GetProcessTimes(handle, created, [0], [0], [0]) ||
    !sameStart(Number(created[0]), startedAtMs)
  ) {
    CloseHandle(handle);
    return null;
  }
  return () => WaitForSingleObject(handle, 0) === WAIT_TIMEOUT;
};
