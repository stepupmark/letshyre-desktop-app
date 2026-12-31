# Backend follow-ups

Date: 2026-12-24. The findings of [platform-audit.md](./platform-audit.md) that need the server: 9, 19, 16
and 8, in the order to do them. Everything here was read from the code of this app, the interview site
(`../letshyre-interview`) and the 1.4.x app (`../letshre-electron-app`). The backend code was not seen, and
these server calls were only tried against the mock backend, so each finding starts with questions.

| Finding | Problem                                                    | Backend                                              | App                                                        |
| ------- | ---------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------- |
| 9       | Nobody can see why an interview was flagged or ended       | Take the event log, or confirm the existing endpoint | Send it there; add a time and number to live events        |
| 19      | A lost start can use up an attempt                         | Make a repeated start return the same interview      | Save the start key, only if the server relies on it        |
| 16      | A recording with missing pieces is not reported as such    | Handle and report gaps                               | Send what is missing; check the video before deleting ours |
| 8       | A skipped voice question may be refused, or scored as zero | Take the skip and leave it out of the score          | Send a `skipped` field, once one exists                    |

Not needed from the backend any more:

- **7.** The server does not cancel a refresh token when it is used, so a lost reply can be retried.
- **12.** The server keeps no interview timer, so it has no pauses to accept. If it gets one, see
  [0027](./decisions/0027-reconnect-inside-the-interview.md).

## 9. The proctoring log does not reach the server

**Problem.** The app records what happened during the interview: strikes, closed apps, lost internet,
camera trouble, a skipped head turn or question. That record stays in an encrypted file on the candidate's
computer. The hiring team gets the recording and a short reason for the ending. A candidate who disputes
it cannot be answered, and every "a reviewer is told" in our decisions depends on this.

**The app today.** It already tries to send the record, to addresses that are only our proposal. All are
under `/user/v1/candidate/interview/ai/`:

| Call             | When                             | Sends                                                              |
| ---------------- | -------------------------------- | ------------------------------------------------------------------ |
| `POST events/`   | Every 5 s during the interview   | JSON: `interview_id`, `session_id`, `events` (up to 50 a call)     |
| `POST journal/`  | After the interview              | Form: `session_id`, `journal`, a file with one JSON event per line |
| `POST evidence/` | After the interview, per picture | Form: `session_id`, `frame`, the JPEG behind a strike              |

A 404 is taken as "not built yet". Live events are then off for that interview, and the journal and
pictures are tried again later. Pictures and unsent uploads are deleted after 7 days, journals after 30,
or 8 days after they were sent.

- Code: `src/main/interview/server-events.ts` (the list of events sent live),
  `src/main/interview/review-upload.ts`, `src/main/api/contract.api.ts`.

**An endpoint exists already.** The site and 1.4.x send their log to
`POST /user/v1/candidate/interview/proctoring/log/`, once per interview. This app does not use it. The body:

```json
{
  "interview_id": "…",
  "session_id": "…",
  "run_id": "…",
  "proctoring_token": "…",
  "source": "cv_detect",
  "event_type": "batch_proctoring_logs",
  "payload": {
    "total_records": 1,
    "records": [
      {
        "timestamp": "2026-12-24T10:15:00.000Z",
        "source": "cv_detect",
        "event_type": "detection_failure",
        "payload": {}
      }
    ]
  }
}
```

**Ask the backend**

1. Can this app send its log to `proctoring/log/`, with its own `source` and event names?
2. The site's code says the server keeps one batch per interview. Is a second one refused, added or replaced?
3. Who reads the log today, and where does the hiring team see it?
4. Where can the strike pictures go, and how long are they kept?
5. Later: can `events/` be built, so that a record survives a computer that never comes back online?

**Suggested order.** Use `proctoring/log/` first, since it exists. Then the pictures, then live events.

**Work in the app**

- Send the finished journal to the agreed address in its format, with the retry `review-upload.ts` has.
- Live events carry `at` and `seq`, so the server can order them and drop a batch that was sent twice.
  `seq` starts again when the app does, so a journal finished after a restart is ordered by `at`.
- A journal can arrive twice: it is sent again when recording pieces are lost after the interview. The
  later one is complete, so it replaces the earlier.
- Update the evidence section of [threat-model.md](./threat-model.md).

**Done when** a test interview with a closed app and a strike shows both, with their times, to the hiring
team, and an interview that ended offline shows them after the next launch.

## 19. A lost start can use up an attempt

**Problem.** The server can start an interview without the candidate ever seeing a question:

1. The reply is lost because the internet dropped.
2. The app or computer crashes before the reply arrives.
3. The candidate leaves while the questions are being prepared.

The next start may use a second attempt, or be refused.

**The app today.** `POST /user/v1/candidate/interview/ai/start/` carries an `Idempotency-Key` header. A
network error or a 5xx is tried once more with the same key, and so is the candidate's own retry in that
window. The key is kept in memory only, so cases 2 and 3 come back with a new one. A start that was
answered after the candidate left is recorded as `interview.startCancelledLate`.

- Code: `src/main/interview/interview-controller.ts` (`startKey`, `requestStart`, `begin`),
  `src/main/api/interview.api.ts` (`start`).

**Ask the backend**

1. When is an attempt used: at the start, or at the first answer?
2. Is `Idempotency-Key` read on `start/`? What about `answer/` and `auto_submit/force/`, which send one too?
3. What happens to an interview that was started and never answered? Can it be started again?
4. What does `start/` answer when no attempts are left, so the app can tell that from other refusals?

**Suggested fix.** Use the attempt at the first answer. Until then, a new start by the same candidate
returns the same interview and the same questions. That covers all three cases, and restarting cannot be
used to fish for easier questions.

**Work in the app**

- None for the suggested fix.
- If the server relies on the key: save it, encrypted and per account, before the call, use it again after
  a restart, and drop it at the first accepted answer.
- Either way, show "no attempts left" as its own message, not as a general failure.

**Done when** each of the three cases ends with one interview, one attempt used and the same first question.

## 16. Recordings with missing pieces

**Problem.** The recording is uploaded in pieces and joined by the server. If some pieces are refused to
the end, nobody is told the video has a gap. It can look as if the candidate hid something.

**The app today.** All under `/user/v1/candidate_interview/video_upload/`: `start/`, then `chunk/` with
`upload_id`, `chunk_index` (from 0) and `chunk`, then `complete/` with only `upload_id`.

- A refused piece stays on disk and is offered again. After three refusals in a row the upload rests, longer
  each time, and after five rests it waits for the next launch.
- Pieces that are still refused, or that cannot be read from disk, are left out and `complete/` is called
  without them. They are recorded as `recording.chunkLost`, which reaches nobody until 9 is done.
- After `complete/` the app asks `status/` and deletes its copy only on `completed`. After `failed` it keeps
  the files and asks for the join again at the next launch, for up to 7 days.
- Code: `src/main/recording/upload-queue.ts` (`complete`, `skip`), `src/main/api/recording.api.ts`.

**An endpoint exists already.** 1.4.x polls `GET video_upload/status/<upload_id>/` after `complete/` and
reads `status` (`completed` or `failed`) and `interview.video_url`. This app polls it too, and asks again
later on any other status. The video address must not reach the renderer.

**Ask the backend**

1. If piece 7 is missing, does the video skip it, stop there, or fail?
2. Can `complete/` take the number of pieces and the missing ones? For example:

   ```json
   { "upload_id": "…", "total_chunks": 120, "missing_chunks": [7, 8] }
   ```

3. Can the hiring team see "part of this recording is missing", with the reason?
4. Is `status/` still supported, how long does joining take, and can pieces be sent again after `failed`?
5. Does a repeated `complete/` get the same answer as the first?
6. Are the pieces re-encoded when they are joined, or copied as they are? This app
   sends only VP8 until H.264 in WebM is known to work.
7. Which words can `status` hold besides `completed` and `failed`, for example while it is still joining?
8. What are the size limits on `chunk/`, on the server and on any proxy before it?
9. Does joining cope with timestamps that start again from zero? They do after a bitrate change or a restart.
10. Can the same piece be sent twice? It is when the answer to the first is lost.
11. When one interview has two uploads, after an app crash, which one does the hiring team see?

**Work in the app**

- Send the total and the missing pieces with `complete/`.

**Done when** an upload with one refused piece plays to the end and is marked as incomplete, and a failed
join leaves the files on the computer.

## 8. A skipped voice question

**Problem.** When no microphone works, the candidate can skip a voice question. The server has no way to be
told that, so it may refuse the skip, which leaves the candidate stuck, or score it as a bad answer.

**The app today** (agreed 2026-12-24):

1. A microphone fails, and the others are offered. The candidate can switch as often as they like.
2. **Skip question** appears only when every microphone has failed, after at least two tries.
3. The app records `answer.skipped` and moves on to the next question the server sends.

The skip goes to `POST /user/v1/candidate/interview/ai/answer/` as text in place of the audio:

```json
{
  "interview_id": "…",
  "session_id": "…",
  "answer": "[No answer: the candidate's microphone did not work]"
}
```

- Code: `src/main/api/interview.api.ts` (`SKIPPED_ANSWER`),
  `src/renderer/app/features/interview/components/microphone-fallback.tsx`.

**Ask the backend**

1. Does `answer/` accept text for a voice question? If not, the candidate sees "Couldn't submit your
   answer" and stays on it. **Confirm this one before release.**
2. How is that text scored?
3. Can there be a real field? For example `"skipped": true, "skip_reason": "microphone_failed"`.

**Suggested fix.** Add the field, send the next question, leave the skipped one out of the score, and show
"Skipped: microphone problem" to the hiring team.

**Still to decide (product):** left out of the score, or zero? Leaving it out is the suggestion. Someone could
unplug the microphone to avoid a hard question, so a skip should also be looked at by a reviewer. That needs 9.

**Work in the app.** Send the field in place of the text. Small.

**Done when** a skipped voice question leads to the next one, on the last question submits the interview,
and is scored as agreed.

## Voice answers in the auto-submit

Added 2026-12-31. When an interview is cut short, `auto_submit/force/` now carries the unsent voice answer as
`audio_file`, in the format `answer/` takes. See [0032](./decisions/0032-unsent-take-in-auto-submit.md).

**Check on staging before release:** end an interview during a voice question. The scorecard should have
`audio_file_provided: true`, play the audio, and list no question after that one.

**Ask the backend**

1. What is the largest request body, on the server and on any proxy before it?
2. Is `Idempotency-Key` read here, and what does a second auto-submit get?
3. If `answer/` is still being processed, can the auto-submit put the same answer on the next question? Can we
   send a question number?
4. Can a question that was created but never shown be left out of the score?
