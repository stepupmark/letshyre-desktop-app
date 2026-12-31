# 0031: Recordings that start, restart and report

Date: 2026-12-30. Changes [0008](./0008-phase-5-recording.md).

## Context

Under `pnpm dev` no interview was ever recorded. React's StrictMode ran the recorder's effect twice, and the two
recorders shared the two captures main handed out in order. Each failed on its second one, nothing tried again, and
the log did not mention recording. The e2e tests missed it: they run the built app, where effects run once, and
Chromium's fake media flags answer `getDisplayMedia()` without asking main.

## Decision

- **One picture: the interview window**, fitted into 1920×1080. It already shows the camera beside the question. The
  whole screen and a second camera used to be drawn next to it, which repeated both and left the questions at a quarter
  of the size. A capture of the screen alone would miss the window, because content protection hides it there. The cost:
  an app shown over the window is not in the video, and the camera is smaller and absent while no question is open.
- **Main gives only the recorder page a capture**, and only of that window.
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

- This layout against the real backend (the earlier one was joined there), and the packaged app.
