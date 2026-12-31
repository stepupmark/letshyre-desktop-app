# 0026: Trouble that is not the candidate's costs them nothing

Date: 2026-12-24. Follows the remaining app findings of [platform-audit.md](../platform-audit.md).

## Context

One refused voice answer, an expired sign-in or a flat headset could cost a candidate every question
that was left. Errors from our own server counted as the candidate's lost connection and used up photo
tries. Sending an answer stopped the clock with no limit, which could be used to gain time.

## Decision

- **Refused voice answer:** a take the server refuses for good is recorded and let go, and the rest of the
  submission is sent. The same holds for a submission sent at the next sign-in. How a take reaches the
  server when the interview ends changed in [0032](./0032-unsent-take-in-auto-submit.md).
- **Sign-in ended:** the interview window asks for the password of the same account and sends the answer
  again. The clock waits up to 3 minutes each time. The password is never shown in plain text, because
  that window is recorded.
- **Microphone:** when the chosen one fails, the others are offered, without the virtual ones. The recording
  moves to the new one too. A take with hardly any speech is turned down once, then accepted and flagged.
- **Skipping a voice question:** offered only after two failed tries, once every microphone has failed.
  It is sent as a text answer that says the microphone did not work, and `answer.skipped` is recorded.
- **Head turn:** a candidate who cannot turn their head can say so and continue. The photo still has to match
  the profile, and `identity.headTurnSkipped` tells a reviewer to check the recording. The same is recorded
  when the on-device face model did not run, which used to pass without a trace.
- **Clock while sending:** 30 s per question are free, plus the time a voice answer needs to upload. After
  that the clock runs and `interview.longSend` is recorded.
- **Disconnects:** only a server that cannot be reached counts, not one that answers with an error.
  A drop within 2 minutes of coming back is the same disconnect. How long each one lasted is recorded.
  Drops no longer end the interview since [0027](./0027-reconnect-inside-the-interview.md).
- **Photo tries:** only an answered check uses one. Tries are kept per account and on disk, so signing out
  or restarting no longer gives new ones. They start over 10 minutes after the last failed one.
- **Recording:** a refused piece stays on disk and is offered again before the upload completes. After
  three refusals in a row the queue rests, longer each time, and after five rests waits for the next launch.
  A leftover recording waits while an interview is being recorded.

## Consequences

- Someone holding up a photo can also say they cannot turn their head. Only a reviewer who sees the flag
  catches that, and the flag stays on the computer until the server takes events (finding 9).
- A candidate who unplugs every microphone can skip a voice question. It goes in without an answer and is recorded.
- The server has no field for a skip, so the text answer needs confirming with the backend.
- A candidate can send a nearly silent voice answer on the second try. It is flagged for a reviewer.
- If the server ends the sign-in because the password was changed or the account was blocked, the
  candidate can only leave. Their answers are kept for the next sign-in.
