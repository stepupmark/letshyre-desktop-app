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
  interviewFrame: {},
  page: { mainFrame: {}, reload: vi.fn(), on: vi.fn() },
}));

vi.mock("electron", () => ({
  app: { isPackaged: true, getPath: electron.getPath },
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
  windowsWithRole: () => [{ webContents: { mainFrame: electron.interviewFrame } }],
}));
vi.mock("@main/windows/recorder-window", () => ({
  createRecorderWindow: () => ({
    webContents: electron.page,
    isDestroyed: () => false,
    destroy: vi.fn(),
  }),
}));

const requestCapture = (frame: unknown) =>
  new Promise<Electron.Streams | null>((resolve) => electron.capture?.({ frame }, resolve));

test("only the recorder page may capture the interview window, and a page that cannot record is restarted, not forever", async () => {
  vi.useFakeTimers();
  try {
    const recorder = createScreenRecorder(
      {} as RecordingApi,
      () => "u1",
      () => undefined,
    );
    recorder.prepare();
    const granted = await requestCapture(electron.page.mainFrame);
    expect(granted?.video).toBe(electron.interviewFrame);
    expect(await requestCapture({})).toBeNull();

    recorder.failed("capture failed", true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(electron.page.reload).toHaveBeenCalledTimes(1);
    expect(recorder.status()).toBe("trouble");

    await vi.advanceTimersByTimeAsync(9 * 60_000);
    expect(electron.page.reload).toHaveBeenCalledTimes(3);
    expect(recorder.status()).toBe("trouble");

    await recorder.chunk(new Uint8Array([1]));
    expect(recorder.status()).toBe("starting");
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
    expect(recorder.status()).toBe("trouble");

    await recorder.chunk(new Uint8Array([1]));
    await vi.waitFor(() => expect(api.chunk).toHaveBeenCalledWith("upload-1", 0, Buffer.from([1])));
    expect(recorder.status()).toBe("on");
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
});

test("an interview entered again at once, before its sign-in is back, is still recorded", async () => {
  const folder = await mkdtemp(join(tmpdir(), "letshyre-recorder-"));
  try {
    electron.getPath.mockReturnValue(folder);
    let user: string | null = null;
    const api = {
      start: vi.fn(async () => "upload-1"),
      chunk: vi.fn(async () => undefined),
      complete: vi.fn(),
      outcome: vi.fn(),
    };
    const recorder = createScreenRecorder(
      api,
      () => user,
      () => undefined,
    );
    recorder.prepare();
    void recorder.stop();
    recorder.prepare();
    expect(recorder.status()).toBe("starting");
    const started = recorder.start({ interviewId: "i1", sessionId: "s1", userId: "u1" });
    while (!recorder.config().live) await Promise.resolve();
    // It comes while the recording is still being set up on disk.
    const first = recorder.chunk(new Uint8Array([1]));
    await Promise.all([started, first]);
    user = "u1";
    await recorder.chunk(new Uint8Array([2]));
    await vi.waitFor(() => expect(api.chunk).toHaveBeenCalledTimes(2));
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
});

test("a slow page that writes just before its reload is left alone, and strikes keep their place", async () => {
  vi.useFakeTimers();
  electron.page.reload.mockClear();
  electron.getPath.mockImplementation(() => {
    throw new Error("disk error");
  });
  try {
    const recorder = createScreenRecorder(
      {} as RecordingApi,
      () => "u1",
      () => undefined,
    );
    recorder.prepare();
    await vi.advanceTimersByTimeAsync(11_000);
    recorder.alive();
    await vi.advanceTimersByTimeAsync(5000);
    expect(electron.page.reload).not.toHaveBeenCalled();

    const scope = { interviewId: "i1", sessionId: "s1", userId: "u1" };
    await recorder.start(scope).catch(() => undefined);
    await vi.advanceTimersByTimeAsync(15_000);
    await recorder.chunk(new Uint8Array([1]));
    // Alive without chunks: nothing is being kept, so the page is loaded again.
    for (let i = 0; i < 4; i += 1) {
      await vi.advanceTimersByTimeAsync(15_000);
      recorder.alive();
    }
    await vi.advanceTimersByTimeAsync(1000);
    expect(electron.page.reload).toHaveBeenCalledTimes(1);
    recorder.alive();
    await vi.advanceTimersByTimeAsync(1000);
    expect(recorder.videoMs()).toBe(16_000);
  } finally {
    vi.useRealTimers();
  }
});
