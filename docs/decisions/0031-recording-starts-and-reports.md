# 0031: Recordings that start, restart and report

Date: 2026-12-30. Changes [0008](./0008-phase-5-recording.md).

## Context

Under `pnpm dev` no interview was ever recorded. React's StrictMode ran the recorder's effect twice, and the two
recorders shared the two captures main handed out in order. Each failed on its second one, nothing tried again, and
the log did not mention recording. The e2e tests missed it: they run the built app, where effects run once, and
Chromium's fake media flags answer `getDisplayMedia()` without asking main.

## Decision

- **One picture: the interview window**, fitted into 1600×900. It already shows the camera beside the question. The
  whole screen and a second camera used to be drawn next to it, which repeated both and left the questions at a quarter
  of the size. A capture of the screen alone would miss the window, because content protection hides it there. The cost:
  an app shown over the window is not in the video, and the camera is smaller and absent while no question is open.
- **1600×900, not full HD.** At 1920×1080 VP8 took three times the CPU, and with the computer busy a third to a half of
  the frames were lost. At 1600×900 none were. A chunk with under half its frames is logged and journalled.
- **One sound track throughout**, silent while no microphone works, so every chunk has the same tracks. The chosen
  microphone is tried again every 5 seconds, then the default one unless it is virtual: that would be a strike for a
  device the candidate did not choose. The candidate is told until sound is back.
- **The sound track needs no speakers.** If it stops anyway the page restarts, because the file holds the video back
  while it waits for sound.
- **The video starts with the interview.** The page records from the lock but keeps nothing until then. Strikes in the
  journal carry `videoMs`, their place in the video; a restart counts up to the last chunk saved.
- **"Recording" shows only once video is being written and there is somewhere to save it.** A page that
  writes nothing within 10 seconds is reloaded, and given twice as long each time. One that writes just before its
  reload is left alone.
- **Main gives only the recorder page a capture**, and only of that window.
- **A page that records nothing is reloaded**, up to three times in ten minutes: after a failed start, a crash, or a
  minute without a chunk. It sends its last seconds first when it still can. The candidate sees the warning until
  video is written again.
- **Every step is in `main.log`**: start, upload, each chunk, the join, and the server's words for a refusal. Failed
  requests name their endpoint, with anything that could be an id replaced. Copied diagnostics still leave it out.
- **The upload is opened when the recording starts**, so a refusal shows at once.
- **A recording that cannot be written at the start** is tried again with each chunk.
- **Our copy is deleted only once `status/` says `completed`.** The candidate need not wait for that. A server that
  never answers is asked again at the next launch, without sending the chunks again.
- **A slow link still finishes.** A chunk gets a minute plus the time its size needs at 64 kbit/s, and goes alone when
  one takes longer than it records.
- **A chunk the disk refuses is sent from memory**, up to eight at a time.
- **A failed join is asked for twice more** before the candidate is told, and again at the next launch.
- **The end-to-end tests use the real capture**, without Chromium's fake prompt, and play an uploaded chunk.
- **VP8 only.** The backend was said to accept H.264 only in MP4.

## Not yet

- This layout against the real backend (the earlier one was joined there), a weak laptop, a Mac and the packaged app.
