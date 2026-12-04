import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import {
  beginInterviewJournal,
  endInterviewJournal,
  journalUploaded,
  markJournalUploaded,
  openJournal,
  readJournal,
  record,
} from "./event-journal";

const folder = vi.hoisted(() => ({ path: "" }));
vi.mock("electron", () => ({ app: { getPath: () => folder.path } }));
vi.mock("@main/platform/protected-file", () => ({
  protectedFile: () => ({ read: async () => null, write: async () => true }),
}));

test("a later interview cannot include or acknowledge another candidate's journal", async () => {
  folder.path = await mkdtemp(join(tmpdir(), "letshyre-journal-"));
  const first = { userId: "first", sessionId: "first-session", interviewId: "interview" };
  const second = { ...first, userId: "second" };
  try {
    await openJournal();
    record({ type: "diagnostics" });
    beginInterviewJournal(first);
    record({ type: "first-interview" });
    endInterviewJournal();
    beginInterviewJournal(second);
    record({ type: "second-interview" });
    endInterviewJournal();

    expect(await readJournal(first)).toMatch(/first-interview/);
    const secondJournal = await readJournal(second);
    expect(secondJournal).toMatch(/second-interview/);
    expect(secondJournal).not.toMatch(/first-interview|diagnostics/);
    await markJournalUploaded(second);
    expect(await journalUploaded(first)).toBe(false);
  } finally {
    await rm(folder.path, { recursive: true, force: true });
  }
});
