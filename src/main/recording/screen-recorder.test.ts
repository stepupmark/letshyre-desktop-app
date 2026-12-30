import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import type { RecordingApi } from "@main/api/recording.api";
import { createScreenRecorder } from "./screen-recorder";

type Reply = (streams: Electron.Streams | null) => void;
type CaptureHandler = (request: { frame: unknown }, reply: Reply) => void;

const electron = vi.hoisted(() => ({
  capture: undefined as CaptureHandler | undefined,
  getPath: vi.fn(),
  page: { mainFrame: {}, reload: vi.fn(), on: vi.fn() },
}));

vi.mock("electron", () => ({
  app: { isPackaged: true, getPath: electron.getPath },
  desktopCapturer: { getSources: async () => [{ id: "screen:0", display_id: "1" }] },
  screen: { getPrimaryDisplay: () => ({ id: 1 }) },
  session: {
    defaultSession: {
      setDisplayMediaRequestHandler: (handler: CaptureHandler) => {
        electron.capture = handler;
      },
    },
  },
}));
vi.mock("@main/journal/event-journal", () => ({ record: vi.fn() }));
vi.mock("@main/platform/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock("@main/platform/protected-file", () => ({
  protectedFile: () => ({ read: async () => null, write: async () => true }),
}));
vi.mock("@main/windows/window-registry", () => ({
  broadcast: vi.fn(),
  registerWindow: vi.fn(),
  windowsWithRole: () => [],
}));
vi.mock("@main/windows/recorder-window", () => ({
  createRecorderWindow: () => ({ webContents: electron.page, isDestroyed: () => false }),
}));

const requestCapture = () =>
  new Promise<Electron.Streams | null>((resolve) =>
    electron.capture?.({ frame: electron.page.mainFrame }, resolve),
  );

test("a capture is given only when named, and a page that cannot record is restarted, not forever", async () => {
  vi.useFakeTimers();
  try {
    const recorder = createScreenRecorder(
      {} as RecordingApi,
      () => "u1",
      () => undefined,
    );
    recorder.prepare();
    recorder.nextCapture("screen");
    expect(await requestCapture()).toMatchObject({ video: { id: "screen:0" } });
    expect(await requestCapture()).toBeNull();

    recorder.failed("capture failed", true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(electron.page.reload).toHaveBeenCalledTimes(1);
    expect(recorder.healthy()).toBe(false);

    await vi.advanceTimersByTimeAsync(9 * 60_000);
    expect(electron.page.reload).toHaveBeenCalledTimes(3);
    expect(recorder.healthy()).toBe(false);

    await recorder.chunk(new Uint8Array([1]));
    expect(recorder.healthy()).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test("a recording that cannot be saved at first says so, and is saved from the next chunk", async () => {
  const folder = await mkdtemp(join(tmpdir(), "letshyre-recorder-"));
  try {
    const api = {
      start: vi.fn(async () => "upload-1"),
      chunk: vi.fn(async () => undefined),
      complete: vi.fn(),
      outcome: vi.fn(),
    };
    const recorder = createScreenRecorder(
      api,
      () => "u1",
      () => undefined,
    );
    electron.getPath
      .mockImplementationOnce(() => {
        throw new Error("disk error");
      })
      .mockReturnValue(folder);
    recorder.prepare();
    await expect(
      recorder.start({ interviewId: "i1", sessionId: "s1", userId: "u1" }),
    ).rejects.toThrow("disk error");
    expect(recorder.healthy()).toBe(false);

    await recorder.chunk(new Uint8Array([1]));
    await vi.waitFor(() => expect(api.chunk).toHaveBeenCalledWith("upload-1", 0, Buffer.from([1])));
    expect(recorder.healthy()).toBe(true);
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
});
