# 0007: Phase 5, second slice: camera checks

Date: 2026-11-15. The interview now acts on what the AI service's detector sees: an empty
seat, a second person, a phone or a laptop. Verified on Windows with the built app, the mock
backend and Chromium's fake camera; not against the real detector.

## What it does

- Every camera frame goes to both `continuous-verify` and `/api/v1/detect` (JSON, base64,
  4 s timeout). A detector that cannot answer never counts.
- `shared/vision/detect-rules.ts` reads the answer the way the site does: a second person
  outranks everything, a face under a quarter of the main one's size is background, no face
  hides objects, and boxes under 0.35 confidence or below the area floor are dropped.
- `shared/vision/camera-incidents.ts` decides when a finding strikes, ported from the site's
  incident tracker, stabilizer and strike policy:
  - two of the last three frames confirm it; a phone at 0.6 or more confirms on one;
  - an empty seat strikes only after 7 seconds;
  - each incident strikes once, then again every `heldSeconds` (30) it stays; objects only
    once more. A phone and a laptop together are one incident;
  - a strike the ledger holds back (reaction window) stays due for the next frame.
- While a finding builds up, main asks for frames every second (up to nine) instead of five.
- The strikes (`no_face`, `multiple_faces`, `phone`, `device`) count on the normal limit.
- A counted identity mismatch now shows "Identity check X of Y". It is not a strike.

## Hints (added after the first commit)

The site's soft warnings, never counted: "Keep face in frame" from 3 seconds into an empty
seat, and "Look at the camera" or "Eyes closed" when three of the last five frames say so.
Main repeats a hint at most every 5 seconds; the interview window shows it for 4 seconds as a
banner, not while a strike notice is open, and not the gaze one within 3 seconds of a key
press. Verified with the mock's `looking-away` and `no-face` scenes.

## Not yet (rest of Phase 5)

- Baselines for furniture-like objects (TV, book); the long look-away strike, which the site
  ships shadowed.
- The vision worker with device tiers and on-device watches; frames still go over IPC.
- Recording (done in 0008) and voice activity detection.

## Verified here

Mock scenes are switched with `GET /mock/detect/clean|no-face|two-people|phone|laptop`.

- Phone: strike 1 within one frame, with the phone copy.
- Laptop: strike 2 with "Please put away the laptop" and the final warning.
- Face mismatch: "Identity check 1 of 3" without a strike.
- Empty seat: strike 3 about 7 seconds after it was first seen (one-second frames meanwhile),
  ending the interview with `violation_limit`.
