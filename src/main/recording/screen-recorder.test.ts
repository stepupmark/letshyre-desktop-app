import { expect, test, vi } from "vitest";
import type { RecordingApi } from "@main/api/recording.api";
import { createScreenRecorder } from "./screen-recorder";

type Reply = (streams: Electron.Streams | null) => void;
type CaptureHandler = (request: { frame: unknown }, reply: Reply) => void;

const electron = vi.hoisted(() => ({
  capture: undefined as CaptureHandler | undefined,
  page: { mainFrame: {}, reload: vi.fn(), on: vi.fn() },
}));

vi.mock("electron", () => ({
  app: { isPackaged: true },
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
vi.mock("@main/platform/protected-file", () => ({ protectedFile: vi.fn() }));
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
