import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { ContractApi } from "@main/api/contract.api";
import {
  beginInterviewJournal,
  endInterviewJournal,
  openJournal,
  record,
} from "@main/journal/event-journal";
import { createReviewUploads } from "./review-upload";
import { createServerEvents } from "./server-events";

const folder = vi.hoisted(() => ({ path: "", keys: new Map<string, string>() }));
vi.mock("electron", () => ({ app: { getPath: () => folder.path } }));
vi.mock("@main/platform/logger", () => ({
  logger: { warn: () => undefined, error: () => undefined },
}));
vi.mock("@main/platform/protected-file", () => ({
  protectedFile: (path: string) => ({
    read: async () => folder.keys.get(path) ?? null,
    write: async (text: string) => Boolean(folder.keys.set(path, text)),
    remove: async () => void folder.keys.delete(path),
  }),
}));

const first = { userId: "u1", sessionId: "s1", interviewId: "i1" };
const second = { userId: "u1", sessionId: "s2", interviewId: "i2" };
const isActive = () => true;
const loss = { type: "recording.chunkLost", index: 1 };

beforeAll(async () => {
  folder.path = await mkdtemp(join(tmpdir(), "letshyre-review-"));
  await openJournal();
});
afterAll(() => rm(folder.path, { recursive: true, force: true }));

test("a loss found after a relaunch sends the whole journal again, never only its end", async () => {
  const sent: string[] = [];
  const contract = {
    uploadJournal: async (_scope: unknown, lines: string) => void sent.push(lines),
  } as unknown as ContractApi;
  beginInterviewJournal(first);
  record({ type: "interview.started" });
  endInterviewJournal();
  await createReviewUploads(contract).enqueue(first, isActive);

  await openJournal();
  record(loss, first);
  await createReviewUploads(contract).sendAgain(first, isActive);
  expect(sent).toHaveLength(2);
  expect(sent[1]).toMatch(/interview\.started[^]*recording\.chunkLost/);

  record(loss, second);
  await createReviewUploads(contract).sendAgain(second, isActive);
  expect(sent).toHaveLength(2);
});

test("a loss from an earlier interview is not sent under the one being taken", async () => {
  const batches = vi.fn(async (_ids: unknown, _events: readonly unknown[]) => undefined);
  const events = createServerEvents({ events: batches } as unknown as ContractApi);
  events.start(second, isActive);
  record(loss, first);
  record(loss, second);
  await events.stop();
  expect(batches).toHaveBeenCalledExactlyOnceWith(second, [expect.objectContaining(loss)]);
});
