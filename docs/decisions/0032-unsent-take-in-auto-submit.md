# 0032: An unsent voice answer goes inside the auto-submit

Date: 2026-12-31. Changes how [0026](./0026-no-lost-answers.md) sends a take when the interview ends.

## Context

A normal answer goes to `answer/`, which replies with the next question, or with the scorecard after the
last one. An interview that is cut short (strikes, time, leaving) goes to `auto_submit/force/`, which ends it
and replies with the scorecard.

An unsent take went to `answer/` first and the auto-submit followed. The server moved on to a question the
candidate never saw, and the interview ended on that one. The last seconds of a take still being recorded
were lost as well.

## Decision

- **One request:** `auto_submit/force/` carries the unsent answer of the current question: `audio_file` for a
  take, `answer` for anything else, never both. A submission sent at the next sign-in does the same.
- **Refused audio:** on 400, 413, 415 or 422 the submission is sent once more without it, under its own
  idempotency key, and `interview.answerRefused` is recorded. On a server
  error or a timeout the second try leaves the audio out if it fails again, for a saved submission too. One
  answer never costs the whole interview.
- **A take in progress:** when a voice question closes, the page hands over what it had recorded
  (`interview.finishVoice`). Main waits up to 3 seconds for it, 2 when the computer shuts down, and then
  sends the copy it already holds. That copy is at most 5 seconds behind.
- **Recording again:** a finished take is sent rather than the start of the one meant to replace it.
- **Size:** voice answers are recorded at 32 kbps, as on the interview site.

## Consequences

- A take cut off by the ending is not checked for silence.
- If the interview ends while an answer is still on its way to `answer/`, or after its reply was lost, the
  server may already have moved on. That interview can still end on an unseen question, and the same answer
  can be put on it.
- The server's handling was only tried against the mock backend. See
  [backend-follow-ups.md](../backend-follow-ups.md).
