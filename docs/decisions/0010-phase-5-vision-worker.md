# 0010: Phase 5, fifth slice: vision worker and device tiers

Date: 2026-11-15. The interview window's camera work moves into a worker, gains the site's
on-device face and phone watches, and is paced by a device tier. Verified on Windows in the
built app with Chromium's fake camera.

## What it does

- `features/vision/lib/vision.worker.ts` is a module worker running MediaPipe Tasks Vision
  1.0.1 (the site's version) on WASM: BlazeFace short range and EfficientDet-Lite0 limited to
  "cell phone" (the site's two models, copied from its `public/mediapipe/models`). It also
  encodes the JPEG for the cloud checks. The page only grabs `ImageBitmap`s and transfers them.
- The worker blocks every fetch to another origin, as the site's worker does, since no CSP
  reaches it and MediaPipe would otherwise send usage logs.
- The watches never strike. A face count that changes to none or several, held for two
  samples, or a phone at 0.5 or more held for two samples, asks main for a cloud check at
  once (at most every 1.5 seconds) instead of at the next five-second tick.
- Main picks a tier once per interview from cores, memory and whether the GPU composites:
  | Tier | Face watch | Phone watch | Recording |
  | ---- | ---------- | ----------- | --------- |
  | A    | 300 ms     | 1 s         | 8 fps     |
  | B    | 500 ms     | 2 s         | 5 fps     |
  | C    | 1 s        | off         | 4 fps     |
- Five slow watches in a row (face over 150 ms, with the phone over 1 s) step the tier down
  for the rest of the interview; at C the phone watch stops, and if C is still too slow the
  watches stop and the cloud checks carry on alone. The five-second cloud loop never slows.

## Changes to the plan

- The cloud calls stay in main, not the worker: the renderer keeps no network access to the
  AI service, and main already owns the policies they feed.
- The tier comes from the hardware rather than a two-second benchmark, and the governor reacts
  only to the watches' own timings. Event-loop lag, Compute Pressure and thermal or battery
  events are not wired in, and the recording's frame rate is fixed when it starts.
- MediaPipe clears its loader global after building each detector and a module import never
  runs twice, so the worker keeps the loader's factory and restores it before each build.

## Verified here

- Both models load in about 0.6 s; a face watch takes ~20 ms and one with the phone model
  ~250 to 350 ms on this PC, which picked tier B.
- Cloud frames encoded in the worker kept flowing; local triggers added about six cloud checks
  a minute on the fake camera's pattern, whose face count flickers.
- Stepping down went B to C (phone watch off) and stayed at C.
- Not exercised with a real face, a real phone or a slow device.
