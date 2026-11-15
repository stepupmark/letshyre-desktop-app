import { randomBytes } from "node:crypto";
import { expect, test } from "vitest";
import { decodeRecord, encodeRecord } from "./journal-codec";

const key = randomBytes(32);
const record = { seq: 1, type: "session.advanced", to: "security" };

test("a record round-trips", () => {
  expect(decodeRecord(key, encodeRecord(key, record))).toEqual(record);
});

test("an edited record or a different key is rejected", () => {
  const line = encodeRecord(key, record);
  const bytes = Buffer.from(line, "base64");
  bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 1;

  expect(decodeRecord(key, bytes.toString("base64"))).toBeNull();
  expect(decodeRecord(randomBytes(32), line)).toBeNull();
});
