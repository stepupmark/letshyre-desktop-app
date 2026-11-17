import { expect, test } from "vitest";
import { createWebmChunker } from "./webm-chunker";

// Video is track 1, audio track 2, as Chromium's MediaRecorder writes them.
// One EBML element of ten bytes holding the TrackNumber and the "V_VP8" codec id.
const HEADER = [
  0x1a, 0x45, 0xdf, 0xa3, 0x8a, 0xd7, 0x81, 0x01, 0x86, 0x85, 0x56, 0x5f, 0x56, 0x50, 0x38,
];
const block = (track: number, keyframe: boolean) => [
  0xa3,
  0x84,
  0x80 | track,
  0,
  0,
  keyframe ? 0x80 : 0,
];
// An unknown-size Cluster with a Timecode, as Chromium writes them.
const CLUSTER_START = [0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
const TIMECODE = [0xe7, 0x81, 0x00];
const cluster = (...blocks: number[][]) => [...CLUSTER_START, ...TIMECODE, ...blocks.flat()];

test("chunks start with the init segment and cut only where a video keyframe begins", () => {
  let clock = 0;
  const chunks: number[][] = [];
  const chunker = createWebmChunker({
    targetMs: 15_000,
    onChunk: (chunk) => chunks.push([...chunk]),
    now: () => clock,
  });
  const first = cluster(block(1, true));
  const delta = cluster(block(2, true), block(1, false));
  const key = cluster(block(2, true), block(1, true));

  chunker.push(new Uint8Array([...HEADER, ...first, ...delta]));
  clock = 16_000;
  chunker.push(new Uint8Array([...key, ...delta, ...delta]));
  chunker.flush();

  expect(chunks).toEqual([
    [...HEADER, ...first, ...delta],
    [...HEADER, ...key, ...delta, ...delta],
  ]);
});

test("Cluster id bytes inside a frame do not cut a chunk", () => {
  let clock = 0;
  const chunks: number[][] = [];
  const chunker = createWebmChunker({
    targetMs: 15_000,
    onChunk: (chunk) => chunks.push([...chunk]),
    now: () => clock,
  });
  // A delta frame whose payload looks like a new Cluster opening on a keyframe.
  const lookalike = [...CLUSTER_START, ...TIMECODE, ...block(1, true)];
  const tricky = [0xa3, 0x80 | (4 + lookalike.length), 0x81, 0, 0, 0, ...lookalike];
  const stream = [...HEADER, ...cluster(block(1, true), tricky)];

  chunker.push(new Uint8Array(stream));
  clock = 16_000;
  chunker.push(new Uint8Array(0));
  chunker.flush();

  expect(chunks).toEqual([stream]);
});
