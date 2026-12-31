// Cuts MediaRecorder output into standalone WebM files: the init segment plus whole
// Clusters, each chunk starting at a Cluster whose first video frame is a keyframe. The
// backend merges these chunks, and each must also decode on its own, so a lost chunk never
// spoils the ones after it. (v1 cut at any Cluster; only its first chunk decoded alone.)
//
// Clusters are found by walking the element sizes, never by searching for their id, which
// can turn up inside compressed video.

const SEGMENT_ID = 0x18538067;
const CLUSTER_ID = 0x1f43b675;
const SIMPLE_BLOCK = 0xa3;
const TRACK_NUMBER = 0xd7;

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

const idValue = (bytes: Uint8Array, at: number, length: number): number => {
  let value = 0;
  for (let k = 0; k < length; k++) value = value * 256 + (bytes[at + k] ?? 0);
  return value;
};

type Element = { id: number; header: number; size: number };

// The element at `at`, or null when its header is not all here yet.
const readElement = (bytes: Uint8Array, at: number): Element | null => {
  const idLength = vintLength(bytes, at);
  const sizeLength = vintLength(bytes, at + idLength);
  if (!idLength || !sizeLength || at + idLength + sizeLength > bytes.length) return null;
  return {
    id: idValue(bytes, at, idLength),
    header: idLength + sizeLength,
    size: vintValue(bytes, at + idLength, sizeLength),
  };
};

// The video track's number, from the TrackNumber just before its "V_" codec ID.
const videoTrackOf = (init: Uint8Array): number | null => {
  const codec = init.findIndex((byte, i) => byte === 0x56 && init[i + 1] === 0x5f);
  for (let i = codec - 1; i >= 0; i--) {
    if (init[i] === TRACK_NUMBER && init[i + 1] === 0x81) return init[i + 2] ?? null;
  }
  return null;
};

export const countVideoFrames = (chunk: Uint8Array): number => {
  const track = videoTrackOf(chunk);
  let frames = 0;
  let at = 0;
  while (at < chunk.length) {
    const element = readElement(chunk, at);
    if (!element) break;
    const body = at + element.header;
    if (element.id === SIMPLE_BLOCK && vintValue(chunk, body, vintLength(chunk, body)) === track)
      frames += 1;
    at = element.id === SEGMENT_ID || element.id === CLUSTER_ID ? body : body + element.size;
  }
  return frames;
};

// Whether the first video frame in the Cluster at `start` is a keyframe; null when the
// Cluster has no complete video frame yet.
const startsWithKeyframe = (bytes: Uint8Array, start: number, track: number): boolean | null => {
  const cluster = readElement(bytes, start);
  if (!cluster) return null;
  let at = start + cluster.header;
  while (at < bytes.length) {
    const child = readElement(bytes, at);
    if (!child || child.id === CLUSTER_ID) return null;
    const body = at + child.header;
    if (body + child.size > bytes.length) return null;
    if (child.id === SIMPLE_BLOCK) {
      const trackLength = vintLength(bytes, body);
      if (vintValue(bytes, body, trackLength) === track) {
        return ((bytes[body + trackLength + 2] ?? 0) & 0x80) !== 0;
      }
    }
    at = body + child.size;
  }
  return null;
};

// A growing byte buffer that is not copied on every push.
const createBuffer = () => {
  let data = new Uint8Array(1 << 16);
  let length = 0;
  return {
    view: () => data.subarray(0, length),
    append: (bytes: Uint8Array) => {
      if (length + bytes.length > data.length) {
        const grown = new Uint8Array(Math.max(data.length * 2, length + bytes.length));
        grown.set(data.subarray(0, length));
        data = grown;
      }
      data.set(bytes, length);
      length += bytes.length;
    },
    shift: (count: number) => {
      data.copyWithin(0, count, length);
      length -= count;
    },
  };
};

type ChunkerOptions = {
  targetMs: number;
  onChunk: (chunk: Uint8Array) => void;
  now?: () => number;
};

export const createWebmChunker = ({ targetMs, onChunk, now = Date.now }: ChunkerOptions) => {
  const buffer = createBuffer();
  let init: Uint8Array | null = null;
  let track: number | null = null;
  // Where the walk stopped, and the Cluster starts it found, all relative to the buffer.
  let walked = 0;
  let clusters: number[] = [];
  let lastEmit = 0;

  // Segment and Cluster are entered (Chromium writes them with unknown sizes); everything
  // else is skipped whole.
  const walk = () => {
    const bytes = buffer.view();
    while (walked < bytes.length) {
      const element = readElement(bytes, walked);
      if (!element) return;
      if (element.id === CLUSTER_ID) clusters.push(walked);
      if (element.id === SEGMENT_ID || element.id === CLUSTER_ID) {
        walked += element.header;
        continue;
      }
      if (walked + element.header + element.size > bytes.length) return;
      walked += element.header + element.size;
    }
  };

  const drop = (count: number) => {
    buffer.shift(count);
    walked -= count;
    clusters = clusters.map((offset) => offset - count).filter((offset) => offset >= 0);
  };

  // The last Cluster that starts on a keyframe, past the first one.
  const lastCut = (): number | undefined => {
    const bytes = buffer.view();
    for (const offset of clusters.slice(1).toReversed()) {
      if (track === null || startsWithKeyframe(bytes, offset, track)) return offset;
    }
    return undefined;
  };

  return {
    push: (bytes: Uint8Array): void => {
      buffer.append(bytes);
      walk();
      if (!init) {
        const [first] = clusters;
        if (first === undefined) return;
        init = buffer.view().slice(0, first);
        track = videoTrackOf(init);
        drop(first);
        lastEmit = now();
      }
      if (now() - lastEmit < targetMs) return;
      const cut = lastCut();
      if (cut === undefined) return;
      const body = buffer.view().subarray(0, cut);
      const chunk = new Uint8Array(init.length + body.length);
      chunk.set(init);
      chunk.set(body, init.length);
      onChunk(chunk);
      drop(cut);
      lastEmit = now();
    },

    flush: (): void => {
      const body = buffer.view();
      if (!init || body.length === 0) return;
      const chunk = new Uint8Array(init.length + body.length);
      chunk.set(init);
      chunk.set(body, init.length);
      onChunk(chunk);
      drop(body.length);
    },
  };
};
