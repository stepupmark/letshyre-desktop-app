# 0008: Phase 5, third slice: screen recording

Date: 2026-11-15. The interview is recorded and uploaded with v1's backend protocol. Verified
on Windows with the built app and the mock backend, with real screen capture and with
Chromium's fake devices; not against the real backend or its ffmpeg merge.

[0031](./0031-recording-starts-and-reports.md) changes what is captured, the picture size, codec, restarts and status checks.

## What it does

- When the first question appears, main opens a hidden recorder window (its own renderer,
  throttling off). It calls `getDisplayMedia()` twice; main answers the first with the
  primary screen and the second with the interview window's own frame, which the screen
  capture shows black because of content protection. The microphone is added when present.
- Both are drawn side by side on a 1920×540 canvas at 5 fps (device tiers will set this) and
  recorded with one `MediaRecorder`: H.264 when `mediaCapabilities` calls it power-efficient,
  otherwise VP8, with Opus audio. On this PC it picked VP8.
- Output is cut into standalone WebM chunks of about 15 seconds, each starting at a Cluster
  whose first video frame is a keyframe (one every 5 seconds is requested). v1 cut at any
  Cluster, so only its first chunk decoded alone; the merge hid that, but a lost chunk spoilt
  the next ones.
- Each chunk is sealed with AES-256-GCM (key in the OS keystore, chunk index authenticated)
  and written to `<userData>/recordings/<recording>/` before upload. Two upload at a time with
  backoff; after three failed attempts the queue rests 30 seconds. Chunks stay on disk until
  the recording is completed, so an upload session the server loses is sent again in full.
- A chunk that cannot be written, read or is refused by the server is journalled and skipped;
  the rest still upload and complete, since every chunk plays on its own. The backend's merge
  has to accept a gap in `chunk_index`.
- The status line shows recording trouble when no chunk has arrived for 45 seconds, so a
  recorder that never started or crashed twice does not read as healthy.
- Upload backlog steps the bitrate down (1 Mbps, 750, 500 kbps) and back up, as in v1.
- After a crash, the next sign-in uploads what is left and completes it. Uploads older than
  seven days are deleted.
- Recording failures are journalled and never touch the interview.
- The recorder window may only capture the screen; every other window is refused.

## Changes to the plan

- The uploader stays in main rather than a utility process (section 12, item 7: folded unless
  the soak shows main's event loop suffers). The empty uploader utility is gone.
- Chunks reach main over invoke, not a `MessagePort`: one ~0.5 MB message per 15 seconds.

## Verified here

- Real screen capture recorded and uploaded (only pixel statistics were checked, no images).
- With fake devices: chunks decode on their own with both halves present, including one from
  mid-recording.
- Six refused chunk uploads: retried, parked, then all uploaded in order of arrival.
- Ending the interview flushed the last chunk, completed the upload, closed the recorder and
  removed the spill folder.
- Killing the app mid-recording: the next sign-in completed the interrupted upload.

## Not yet

- Device tiers for the frame rate, and the soak that decides where the uploader lives.
- Status polling after complete (v1 polled the merge); the backend owns that result.
