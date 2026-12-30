# 0031: Recordings that start, restart and report

Date: 2026-12-30. Changes [0008](./0008-phase-5-recording.md).

## Context

Under `pnpm dev` no interview was ever recorded. React's StrictMode ran the recorder's effect twice, and the two
recorders shared the two captures main handed out in order. Each failed on its second one, nothing tried again, and
the log did not mention recording. The e2e tests missed it: they run the built app, where effects run once, and
Chromium's fake media flags answer `getDisplayMedia()` without asking main.

## Decision

- **The page names each capture** (`recording.nextCapture`) before asking for it. Main refuses any other request.
- **A page that records nothing is reloaded**, up to three times in ten minutes: after a failed start, a crash, or a
  minute without a chunk. The candidate sees the warning until a chunk arrives.
- **Every step is in `main.log`**: start, upload, each chunk, the join, and the server's words for a refusal. Failed
  requests name their endpoint, with anything that could be an id replaced. Copied diagnostics still leave it out.
- **The upload is opened when the recording starts**, so a refusal shows at once.
- **A recording that cannot be written at the start** is tried again with each chunk.
- **Our copy is deleted only once `status/` says `completed`.** The candidate need not wait for that. A server that
  never answers is asked again at the next launch, without sending the chunks again.
- **VP8 only.** The backend was said to accept H.264 only in MP4.

## Not yet

- An interview recorded against the real backend, and the packaged app.
