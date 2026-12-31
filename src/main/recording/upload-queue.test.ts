import { AxiosError, AxiosHeaders, type AxiosInstance } from "axios";
import { expect, test, vi } from "vitest";
import { createRecordingApi, type RecordingApi, type UploadOutcome } from "@main/api/recording.api";
import type { Manifest, SpillStore } from "./spill-store";
import { createUploadQueue } from "./upload-queue";

vi.mock("@main/journal/event-journal", () => ({ record: vi.fn() }));

const refused = (status: number) =>
  new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: null,
  });

const setup = (
  chunk: RecordingApi["chunk"],
  canSend = () => true,
  earlier: Partial<Manifest> = {},
) => {
  const api = {
    start: vi.fn(async () => "upload-1"),
    chunk: vi.fn(chunk),
    complete: vi.fn(async () => undefined),
    outcome: vi.fn(async (): Promise<UploadOutcome> => "joined"),
  };
  const store = {
    saveManifest: vi.fn(async () => undefined),
    put: vi.fn(async () => undefined),
    get: vi.fn(async () => Buffer.from([1])),
    drop: vi.fn(async () => undefined),
    waiting: vi.fn(async () => [0]),
    remove: vi.fn(async () => undefined),
    leftovers: vi.fn(),
  } satisfies SpillStore;
  const manifest: Manifest = {
    id: "r1",
    interviewId: "i1",
    sessionId: "s1",
    userId: "u1",
    uploadId: null,
    nextIndex: 0,
    finished: false,
    createdAt: 0,
    ...earlier,
  };
  const onLateLoss = vi.fn();
  const queue = createUploadQueue({ api, store, manifest, canSend, onLateLoss });
  return { api, store, queue, onLateLoss };
};

test("a refused chunk is kept and offered once more, and the rest still completes", async () => {
  vi.useFakeTimers();
  try {
    const { api, store, queue, onLateLoss } = setup(async (_id, index) => {
      if (index === 0) throw refused(413);
    });
    await queue.add(new Uint8Array([1]));
    await queue.add(new Uint8Array([2]));
    await queue.finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.complete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.complete).toHaveBeenCalledExactlyOnceWith("upload-1");
    expect(api.chunk.mock.calls.filter(([, index]) => index === 0)).toHaveLength(2);
    expect(onLateLoss).toHaveBeenCalledExactlyOnceWith({
      userId: "u1",
      sessionId: "s1",
      interviewId: "i1",
    });
    expect(store.drop).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

test("a recording refused in full stays on disk, and goes once the refusals stop", async () => {
  vi.useFakeTimers();
  try {
    let blocked = true;
    const chunk = async () => {
      if (blocked) throw refused(403);
    };
    const add = async (queue: ReturnType<typeof setup>["queue"]) => {
      for (let i = 0; i < 6; i += 1) await queue.add(new Uint8Array([i]));
      await queue.finish();
    };

    const lost = setup(chunk);
    await add(lost.queue);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(lost.api.chunk.mock.calls.length).toBeLessThan(30);
    expect(lost.api.complete).not.toHaveBeenCalled();
    expect(lost.store.remove).not.toHaveBeenCalled();
    expect(lost.store.drop).not.toHaveBeenCalled();
    expect(lost.queue.progress().failed).toBe(true);

    const passing = setup(chunk);
    await add(passing.queue);
    await vi.advanceTimersByTimeAsync(20_000);
    blocked = false;
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(passing.api.complete).toHaveBeenCalledTimes(1);
    const last = passing.store.saveManifest.mock.lastCall as unknown as [Manifest];
    expect(last[0].sent?.toSorted()).toEqual([0, 1, 2, 3, 4, 5]);
  } finally {
    vi.useRealTimers();
  }
});

test("a chunk the disk refuses is sent from memory", async () => {
  const { api, store, queue } = setup(async () => undefined);
  store.put.mockRejectedValueOnce(new Error("disk full"));
  store.saveManifest.mockRejectedValue(new Error("disk full"));
  expect(await queue.add(new Uint8Array([7]))).toBe("memory");
  await queue.add(new Uint8Array([2]));
  await queue.finish();
  await vi.waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  expect(api.start).toHaveBeenCalledTimes(1);
  expect(api.chunk.mock.calls).toEqual([
    ["upload-1", 0, new Uint8Array([7])],
    ["upload-1", 1, Buffer.from([1])],
  ]);
});

test("our copy is deleted only once the server has joined the recording", async () => {
  vi.useFakeTimers();
  try {
    const joining = setup(async () => undefined);
    joining.api.outcome.mockResolvedValueOnce("unsure");
    await joining.queue.add(new Uint8Array([1]));
    await joining.queue.finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(joining.api.complete).toHaveBeenCalledTimes(1);
    expect(joining.store.remove).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(joining.store.remove).toHaveBeenCalledTimes(1);

    const failing = setup(async () => undefined);
    failing.api.outcome.mockResolvedValue("failed");
    await failing.queue.add(new Uint8Array([1]));
    await failing.queue.finish();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(failing.queue.progress().failed).toBe(false);
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(failing.api.complete).toHaveBeenCalledTimes(3);
    expect(failing.store.remove).not.toHaveBeenCalled();
    expect(failing.queue.progress().failed).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test("a finished upload is not sent again when the server cannot tell its status", async () => {
  vi.useFakeTimers();
  try {
    const { api, store, queue } = setup(async () => undefined, undefined, {
      uploadId: "upload-1",
      nextIndex: 1,
      sent: [0],
      finished: true,
      completeSent: true,
    });
    api.outcome.mockResolvedValue("missing");
    queue.resume();
    await vi.advanceTimersByTimeAsync(2 * 60 * 60_000);
    expect(api.complete).toHaveBeenCalledTimes(1);
    expect(api.chunk).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
    expect(queue.progress()).toMatchObject({ pending: 0, failed: false, settled: true });
  } finally {
    vi.useRealTimers();
  }
});

test("a recording with nothing in it is deleted and not written back", async () => {
  const { api, store, queue } = setup(async () => undefined);
  await queue.finish();
  await vi.waitFor(() => expect(store.remove).toHaveBeenCalledTimes(1));
  const saves = store.saveManifest.mock.invocationCallOrder;
  expect(Math.max(...saves)).toBeLessThan(store.remove.mock.invocationCallOrder[0] ?? 0);
  expect(api.complete).not.toHaveBeenCalled();
  expect(queue.progress().failed).toBe(true);
});

test("an upload only sends chunks and completes while its owner is signed in", async () => {
  let user = "other";
  const { api, queue } = setup(
    async () => {
      user = "other";
    },
    () => user === "u1",
  );
  await queue.add(new Uint8Array([1]));
  await queue.finish();
  expect(api.chunk).not.toHaveBeenCalled();
  user = "u1";
  queue.resume();
  await vi.waitFor(() => expect(api.chunk).toHaveBeenCalledTimes(1));
  expect(api.complete).not.toHaveBeenCalled();
  user = "u1";
  queue.resume();
  await vi.waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
});

test("a server that keeps losing the session is called a handful of times, not in a loop", async () => {
  vi.useFakeTimers();
  try {
    const { api, queue } = setup(() => Promise.reject(refused(404)));
    await queue.add(new Uint8Array([1]));
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.chunk).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(api.chunk).toHaveBeenCalledTimes(5);
    expect(queue.progress().failed).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test("a lost reply to complete does not send the whole recording again", async () => {
  vi.useFakeTimers();
  try {
    const { api, store, queue } = setup(async () => undefined);
    api.complete
      .mockRejectedValueOnce(refused(504))
      .mockRejectedValueOnce(refused(404))
      .mockRejectedValueOnce(refused(404));
    api.outcome.mockResolvedValueOnce("unsure");
    await queue.add(new Uint8Array([1]));
    await queue.finish();
    await vi.advanceTimersByTimeAsync(45_000);
    expect(api.outcome).toHaveBeenCalledTimes(1);
    expect(store.remove).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.chunk).toHaveBeenCalledTimes(1);
    expect(store.remove).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

const outcomeOf = (get: () => Promise<unknown>) =>
  createRecordingApi({ get } as unknown as AxiosInstance).outcome("1");

test("only a recording the server has joined counts as safe to delete", async () => {
  const answering = (status: string) => outcomeOf(async () => ({ data: { data: { status } } }));
  expect(await answering("completed")).toBe("joined");
  expect(await outcomeOf(async () => ({ data: { status: "completed" } }))).toBe("joined");
  expect(await answering("FAILED")).toBe("failed");
  expect(await answering("uploading")).toBe("unsure");
  expect(await outcomeOf(() => Promise.reject(refused(503)))).toBe("unsure");
  expect(await outcomeOf(() => Promise.reject(refused(404)))).toBe("missing");
});

test("a piece lost before a restart is reported when the upload finishes after it", async () => {
  const { queue, onLateLoss } = setup(async () => undefined, undefined, {
    nextIndex: 3,
    sent: [0, 2],
    finished: true,
  });
  queue.resume();
  await vi.waitFor(() => expect(onLateLoss).toHaveBeenCalledTimes(1));
});

test("a chunk locked for good is given up and the rest still completes", async () => {
  vi.useFakeTimers();
  try {
    const { api, store, queue } = setup(async () => undefined);
    const locked = Object.assign(new Error("locked"), { code: "EPERM" });
    store.get.mockImplementation(async (_id?: string, index?: number) => {
      if (index === 0) throw locked;
      return Buffer.from([1]);
    });
    store.drop.mockRejectedValue(locked);
    store.remove.mockRejectedValue(locked);
    await queue.add(new Uint8Array([1]));
    await queue.add(new Uint8Array([2]));
    await queue.finish();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.complete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(api.chunk.mock.calls.map(([, index]) => index)).toEqual([1]);
    expect(api.complete).toHaveBeenCalledTimes(1);
    expect(store.saveManifest).toHaveBeenLastCalledWith(
      expect.objectContaining({ discarded: true }),
    );
    expect(queue.progress()).toMatchObject({ pending: 0, failed: false });
  } finally {
    vi.useRealTimers();
  }
});
