// Cuts MediaRecorder output into standalone WebM files: the init segment plus whole
// Clusters, each chunk starting at a Cluster whose first video frame is a keyframe. The
// backend merges these chunks, and each must also decode on its own, so a lost chunk never
// spoils the ones after it. (v1 cut at any Cluster; only its first chunk decoded alone.)

const CLUSTER_ID = [0x1f, 0x43, 0xb6, 0x75];
const SIMPLE_BLOCK = 0xa3;
const TRACK_NUMBER = 0xd7;

const concat = (a: Uint8Array, b: Uint8Array): Uint8Array => {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
};

const clusterOffsets = (bytes: Uint8Array): number[] => {
  const offsets: number[] = [];
  for (let i = 0; i + 3 < bytes.length; i++) {
    if (CLUSTER_ID.every((byte, k) => bytes[i + k] === byte)) offsets.push(i);
  }
  return offsets;
};

// Length of the EBML variable-size integer starting at `at`, or 0 when invalid.
const vintLength = (bytes: Uint8Array, at: number): number => {
  const first = bytes[at] ?? 0;
  for (let length = 1; length <= 8; length++) if (first & (0x80 >> (length - 1))) return length;
  return 0;
};

const vintValue = (bytes: Uint8Array, at: number, length: number): number => {
  let value = (bytes[at] ?? 0) & (0xff >> length);
  for (let k = 1; k < length; k++) value = value * 256 + (bytes[at + k] ?? 0);
  return value;
};

// The video track's number, from the TrackNumber just before its "V_" codec ID.
const videoTrackOf = (init: Uint8Array): number | null => {
  const codec = init.findIndex((byte, i) => byte === 0x56 && init[i + 1] === 0x5f);
  for (let i = codec - 1; i >= 0; i--) {
    if (init[i] === TRACK_NUMBER && init[i + 1] === 0x81) return init[i + 2] ?? null;
  }
  return null;
};

// Whether the first video frame in the Cluster at `start` is a keyframe; null when the
// Cluster has no complete video frame yet.
const startsWithKeyframe = (bytes: Uint8Array, start: number, track: number): boolean | null => {
  const sizeLength = vintLength(bytes, start + 4);
  if (!sizeLength) return null;
  let at = start + 4 + sizeLength;
  while (at < bytes.length) {
    const idLength = vintLength(bytes, at);
    const lengthOfSize = vintLength(bytes, at + idLength);
    if (!idLength || !lengthOfSize) return null;
    const size = vintValue(bytes, at + idLength, lengthOfSize);
    const body = at + idLength + lengthOfSize;
    if (body + size > bytes.length) return null;
    if (bytes[at] === SIMPLE_BLOCK && idLength === 1) {
      const trackLength = vintLength(bytes, body);
      if (vintValue(bytes, body, trackLength) === track) {
        return ((bytes[body + trackLength + 2] ?? 0) & 0x80) !== 0;
      }
    }
    at = body + size;
  }
  return null;
};

type ChunkerOptions = {
  targetMs: number;
  onChunk: (chunk: Uint8Array) => void;
  now?: () => number;
};

export const createWebmChunker = ({ targetMs, onChunk, now = Date.now }: ChunkerOptions) => {
  let init: Uint8Array | null = null;
  let track: number | null = null;
  let tail: Uint8Array = new Uint8Array(0);
  let lastEmit = 0;

  // The last Cluster that starts on a keyframe, past the first one.
  const lastCut = (): number | undefined => {
    const offsets = clusterOffsets(tail).slice(1);
    for (const offset of offsets.toReversed()) {
      if (track === null || startsWithKeyframe(tail, offset, track)) return offset;
    }
    return undefined;
  };

  return {
    push: (bytes: Uint8Array): void => {
      tail = concat(tail, bytes);
      if (!init) {
        const [first] = clusterOffsets(tail);
        if (first === undefined) return;
        init = tail.slice(0, first);
        track = videoTrackOf(init);
        tail = tail.slice(first);
        lastEmit = now();
      }
      if (now() - lastEmit < targetMs) return;
      const cut = lastCut();
      if (cut === undefined) return;
      onChunk(concat(init, tail.slice(0, cut)));
      tail = tail.slice(cut);
      lastEmit = now();
    },

    flush: (): void => {
      if (!init || tail.length === 0) return;
      onChunk(concat(init, tail));
      tail = new Uint8Array(0);
    },
  };
};
