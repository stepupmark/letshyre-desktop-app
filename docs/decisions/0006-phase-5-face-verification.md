# 0006: Phase 5, first slice: face verification

Date: 2026-11-15. Phase 5 (media) is being built in slices. This first one makes the interview
check that the person on camera is the one who passed the identity step. Verified on Windows
with the built app, the mock backend and Chromium's fake camera; not against the real AI
service.

## What it does

- The live photo that matched at the identity step is kept in main's memory (never on disk)
  and registered with the AI service when the first question appears.
- The interview window opens the camera, shows a small self-view, and sends main a 640 px JPEG
  every 5 seconds. Main forwards it to `continuous-verify` with the interview session ID.
- Verdicts follow the site's rules (`shared/vision/face-policy.ts`): only a match resets a run
  of mismatches; the first mismatch of a run gets a second look a second later; a score of 0.4
  or more is borderline and does not count; an unavailable service never ends anything. A lost
  registration is redone twice.
- Two counted mismatches in a row, or three in all (the rule limits), end the interview with
  `face_mismatch`.

## Configuration

`MAIN_VITE_AI_DETECTION_URL` is the AI service's address, baked in at build time like the API
address, required for production builds, and https-only when packaged. The service takes no
bearer token. Development points it at the mock (`/ai` on port 4010); `GET /mock/face-match/false`
makes the mock stop matching.

## Not yet (rest of Phase 5)

- Frames go over IPC from the page. The plan's vision worker with `ImageBitmap` transfer,
  device tiers and on-device face and phone watches come next.
- No-face, several faces and phones (`/api/v1/detect`, held incidents, the site's strike
  policy) are logged by the service but not yet acted on.
- A counted mismatch is not shown to the candidate yet (the site's "identity check X of Y").
- Recording with compositing, the uploader utility, and voice activity detection.

## Verified here

- An interview registered the face and checked it every 5 seconds with matches.
- With the mock switched to mismatch: held, counted, then ended with `reason=face_mismatch`,
  the "Interview ended early" page, and the lockdown released.
