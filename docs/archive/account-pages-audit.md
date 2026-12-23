# Account pages audit: forgot password, profile, score cards

Status: all four phases are done (af31439, bb1abb3, 0505921 and the tidy commit after them). In phase 3 the band colours went to `renderer/app/lib/bands.ts` rather than the account feature, since the strength meter in the auth feature uses them too.

Scope: everything added in 7475437, 24fc987 and 0ca87ad.

- Main: `main/api/account.api.ts`, `main/ipc/handlers/account.handlers.ts`, `shared/account/account.schema.ts`, the contract entries.
- Pages: `features/auth/components/ForgotScreen.tsx`, `features/account/*`, the `_account.*` and `forgot-password` routes.

The website (`letshyre-frontends/apps/app`) was used as the reference for backend behaviour. It was only read, never changed.

## Findings

### High: wrong behaviour a candidate will hit

**H1. A spoken answer fails to play after another card was opened or hovered.**

- Main keeps the recording URLs of the last `scorecards.get` only (`account.handlers.ts:46`).
- The page caches each card for 5 minutes and prefetches a card on hover (`ScorecardsScreen.tsx:26`).
- Repro: on the list, hover card A, then card B, then open A. A comes from the cache, main still holds B's URLs, and pressing play shows "Couldn't load".
- Fix: keep URLs per card id (a small map, last 10 cards). On a miss, fetch the card again in main before giving up.

**H2. Unknown reset errors say "That code isn't right".**

- `fromMessage` falls back to `incorrect` for any 4xx it doesn't recognise (`account.api.ts:281`).
- Email step: an inactive account or a rejected address tells the candidate their code is wrong, before they have a code.
- Password step: a password the backend rejects (too common, same as before) shows the same wrong-code message.
- The website uses a fallback per step (`sendFailed`, `resetFailed`).
- Fix: pass the step's fallback into `resetErrorOf`. Add `sendFailed` and `saveFailed` with their own copy.

**H3. An expired verification on the password step is a dead end.**

- Only `sessionLost` sends the candidate back to the start (`ForgotScreen.tsx:315`).
- `expired` shows "Ask for a new one", but that step has no way to ask.
- The website treats an expired code on this step as a lost verification.
- Fix: restart on `expired` too.

### Medium

**M1. A password over 128 characters reads as "Can't reach the server".** The contract rejects it (`BAD_INPUT`), and the page shows every thrown error as a network error. Fix: check the length on the page, with its own message.

**M2. "Too many wrong codes" appears on the email step.** A 429 from send-code maps to `tooMany`, whose copy is about codes. Fix: split it into `tooManyCodes` (code step) and `rateLimited` (any step).

**M3. A score card that doesn't exist offers Retry forever.**

- `ScorecardScreen` shows the same "missing" heading and Retry button for a 404, a bad id in the URL (`BAD_INPUT`) and a network drop.
- Fix: show "not found" without Retry for `REJECTED` or `BAD_INPUT`. Keep Retry for network and server errors.

**M4. The profile endpoint has two parsers and is fetched twice.**

- `profile.api.ts` (zod) and `account.api.ts` (hand-written helpers) both read `/user/v1/candidate_profile/`.
- The profile page calls both: `profile.get` for the photo, `account.profile` for the body. The score cards page calls `profile.get` for attempts.
- The two disagree on attempts left. The dashboard uses the server's `interview_attempts_remaining`; the profile page computes `max - used`.
- Fix: one parser that returns the full profile with `photoUrl` and the server's `remaining`. `profile.get` becomes a projection of it.

**M5. Spoken answer downloads can exceed the size cap in memory.** The 25 MB cap is checked against `content-length` and then after the whole body is read. A chunked response has no length, so the whole body is buffered first. Fix: read the stream and stop once it passes the cap.

**M6. History bars overflow at high scores.** The bar's height is a percentage of an `li` that also holds the score label (`ScorecardsScreen.tsx:115`). At about 88 or more, the bar and label push out of the 8 rem chart. Fix: give the bar its own track element.

**M7. The attempts meter draws one segment per allowed attempt, with no limit** (`ProfileScreen.tsx:118`). A plan with a large `max` renders hundreds of spans. Fix: draw segments up to 10 attempts; above that, show the text alone.

### Low: code quality and organisation

**L1. `main/api/account.api.ts` mixes three subjects in 370 lines.** It holds password reset, profile and score cards, and its `str`/`num`/`record` helpers repeat what `profile.api.ts` does with zod. The handlers file and `shared/account/account.schema.ts` mix the same three subjects.

**L2. `ForgotScreen.tsx` is 418 lines with six components.**

**L3. The account feature imports `profileQuery` and `profilePhotoQuery` from the dashboard feature,** a cross-feature dependency.

**L4. Band colours are defined three times:** `ScoreScale` (`SOFT`, `SOLID`, `BAND_TEXT`), `ScorecardsScreen` (`BAR`, a copy of `SOLID`), and `StrengthMeter`, which writes them inline.

**L5. The detail page repeats itself.** The summary shows the first strength and the first gap, and Insights lists both again.

**L6. One condition is redundant:** `report.score === null || !band` in `ScorecardScreen.tsx:65`.

**L7. Every account navigation calls `session.get` twice.** The `_account` layout loader and each child loader both call it.

**L8. The reset session outlives sign-in.** Main keeps the reset key after a successful login. It should be cleared once the candidate signs in.

**L9. `account.profile` and `profile.get` are confusing channel names.** After M4 there should be one name for the full profile.

### Checked and fine

- Hiding whether an email has an account: an unknown email gets a session with no key, and every code counts as a failure.
- The reset key never reaches the page. `MAX_TRIES` resets only when a new code is sent.
- Correct answers are removed in main unless the server allows them (N14), and a unit test covers it.
- The audio URL comes only from the backend; the page passes an id and an index. Only https is allowed in a packaged build.
- Logout clears the query cache (`useSessionSync.ts:16`), so one candidate's data can't show for the next.
- Stopping at the first unanswered question matches the website (`candidate/lib/scorecard.ts:46`).
- The `+91` prefix matches the website's `phoneOf`.

## Implementation plan

Four phases with one commit each. Bugs come first because they are small and independent; the restructuring then moves already-fixed code.

### Phase 1: fix the bugs (H1–H3, M1–M3, M5–M7)

1. `account.handlers.ts`
   - Replace `recordings` with a `Map<id, urls>` capped at 10 entries.
   - In `scorecards.audio`, on a miss, call `api.scorecard(id)` and store its URLs before failing.
2. `account.api.ts`
   - Change the signature to `resetErrorOf(error, fallback)`. Send-code passes `sendFailed`, reset passes `saveFailed`, verify keeps `incorrect`.
   - 429 maps to `rateLimited`. The `MAX_TRIES` lockout keeps `tooManyCodes`.
3. `account.schema.ts`: update `RESET_ERRORS` to add `sendFailed`, `saveFailed` and `rateLimited`, and rename `tooMany` to `tooManyCodes`.
4. `ForgotScreen`
   - Restart on `expired` in the password step.
   - Check `password.length > 128` before saving.
   - Add the copy for the new errors to `desktop.json`.
5. `ScorecardScreen`: read `query.error`. `REJECTED` and `BAD_INPUT` show "not found" with a link back. Everything else shows Retry.
6. `account.api.ts` `audio`: read `response.body` in chunks, abort past 25 MB, then join the chunks.
7. `History`: wrap each bar in a track (`flex-1 flex items-end`) so the label sits outside the percentage.
8. Attempts meter: draw segments only when `max <= 10`.
9. Tests (two, the ones that guard the high findings):
   - Handler test: open card A, then B, then play A; it loads.
   - `resetErrorOf` test: an unknown 400 maps to the step's fallback, not `incorrect`.

### Phase 2: one profile source (M4, L3, L9)

1. Move the full-profile parser into `main/api/profile.api.ts`, using the existing zod style. Add `photoUrl` and `attempts.remaining` (from the server, with `max - used` as the fallback).
2. `profile.handlers.ts` fetches once:
   - `profile.full` returns the full profile and sets `photoUrl`.
   - `profile.get` returns the dashboard's slice of the same response.
3. Move `profileQuery`, `profilePhotoQuery` and `fullProfileQuery` into `features/account/api`; dashboard imports from there.
4. ProfileScreen uses `fullProfileQuery` plus the photo. ScorecardsScreen reads attempts from the same cached profile.
5. Delete `account.profile` from the channels and the contract.

### Phase 3: file organisation (L1, L2, L4); no behaviour change

1. Main
   - `api/password-reset.api.ts`: send, verify, reset and the error mapping.
   - `api/scorecard.api.ts`: list, card, audio and their parsers.
   - Delete `account.api.ts`. Move the test to `scorecard.api.test.ts` and `password-reset.api.test.ts`.
   - Handlers: `password-reset.handlers.ts` and `scorecard.handlers.ts`.
2. Shared: split `account.schema.ts` into `password-reset.schema.ts`, `scorecard.schema.ts` and the profile schema.
3. Pages
   - `features/auth/components/forgot/`: `ForgotScreen`, `EmailStep`, `CodeStep`, `PasswordStep`, `StrengthMeter`.
   - `features/account/lib/bands.ts`: one source for band classes, used by `ScoreScale`, the list and the strength meter.
   - Rename `features/account` to `features/scorecards` and keep the profile under `features/profile`, or keep both in `account`. Recommended: keep `account`; it is three pages behind one shell.

### Phase 4: tidy (L5–L8)

1. Insights lists strengths and gaps from the second item on, since the summary shows the first.
2. Remove the redundant `!band` condition.
3. Drop the `_account` layout loader; the child loaders already guard their steps.
4. Clear the reset session in main when `auth.login` succeeds.

### Checks after each phase

- `pnpm typecheck` and `pnpm exec oxlint --deny-warnings`.
- Run only the unit tests touched in that phase.
- `pnpm exec react-router build`, then `pnpm test:e2e -g "resets their password"`. That runs the one e2e test for these pages; it locks the PC, so it needs your go-ahead.
- Phase 1 also needs a manual check of H1 on the mock: hover two cards, open the first, press play.

## Effort

| Phase             | Files                 | Size       |
| ----------------- | --------------------- | ---------- |
| 1. Bugs           | about 9, plus 2 tests | Half a day |
| 2. Profile source | about 8               | 2–3 hours  |
| 3. Organisation   | moves only            | 2 hours    |
| 4. Tidy           | 4                     | 30 minutes |
