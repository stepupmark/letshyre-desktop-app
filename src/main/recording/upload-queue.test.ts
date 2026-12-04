import { AxiosError, AxiosHeaders } from "axios";
import { expect, test, vi } from "vitest";
import type { RecordingApi } from "@main/api/recording.api";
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

const setup = (chunk: RecordingApi["chunk"], isSignedIn = () => true) => {
  const api = {
    start: vi.fn(async () => "upload-1"),
    chunk: vi.fn(chunk),
    complete: vi.fn(async () => undefined),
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
    userId: "u1",
    uploadId: null,
    nextIndex: 0,
    finished: false,
    createdAt: 0,
  };
  const queue = createUploadQueue({ api, store, manifest, isSignedIn });
  return { api, store, queue };
};

test("a chunk the server refuses is not retried", async () => {
  const { api, queue } = setup(async () => {
    throw refused(413);
  });
  await queue.add(new Uint8Array([1]));
  await vi.waitFor(() => expect(api.chunk).toHaveBeenCalledTimes(1));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(api.chunk).toHaveBeenCalledTimes(1);
});

test("chunks stay on disk until the upload is complete", async () => {
  const { api, store, queue } = setup(async () => undefined);
  await queue.add(new Uint8Array([1]));
  await vi.waitFor(() => expect(api.chunk).toHaveBeenCalledTimes(1));
  expect(store.drop).not.toHaveBeenCalled();
  await queue.finish();
  await vi.waitFor(() => expect(store.remove).toHaveBeenCalledWith("r1"));
  expect(api.complete).toHaveBeenCalledWith("upload-1");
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
