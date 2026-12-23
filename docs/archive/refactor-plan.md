# Whole-app refactor plan

Review of `proctor-desktop-v2` at a9a8382: about 19,400 lines in `src`, plus 32 unit test files and 3 e2e tests.

This plan sits on top of `docs/audit-plan.md`. That audit covered the proctoring domain in depth (lockdown, scans, camera, recording, upload, the backend contract), and phases 0–12 of it are in code. Those findings are not repeated here. This pass looks at what that audit did not: hardening of the app's own code, gaps in the tests, structure, accessibility, UI consistency and dependencies.

Status: all six phases are done. What differs from the plan:

- **S1.** A stray error in main is logged and journaled, and the interview carries on. It does not trigger the auto-submit: ending an interview over our own bug is what audit 1.2 rules out.
- **S5.** The error page shows English fallbacks, since i18n may be what failed.
- **T1–T3.** Three new test files, 12 cases in all. None of the existing tests were removed; each one checks a separate rule a candidate depends on.
- **Q1.** Only the clock moved out, to `interview-clock.ts`. The rest of the controller shares one state machine, its ids and its timers, so splitting it further would mean passing that state around without making anything safer. Q2 moved `uploadAfterSubmit` to `review-upload.ts`.
- **A1.** One `useRouteAnnouncer` hook in the root replaces a `meta` export per route. It names the window after the page's `h1`, and moves focus there only when the old focus went away with the old screen.
- **A4.** The keyboard review was done by reading the code, not on a device. It found no hidden focus rings and no click handlers on non-controls. It did find one small target: the skill remove button was 18px and is now 24px.
- **U1.** `PageTitle` comes in three sizes (`page`, `step`, `notice`). The account pages' header helper is now `PageHeader`.
- **U2.** The page widths were deliberate. Only the centred notices changed, from `max-w-xl` to `max-w-md`.

## Where the app stands

Strong already; keep as is:

- **Electron security.**
  - Windows run sandboxed with context isolation and no Node, and devtools are off in packaged builds.
  - Every web contents is guarded: no webviews, no new windows, no navigation off our own origin.
  - Permissions are allowlisted, and screen capture is allowed only in the recorder window.
  - Downloads are blocked.
  - Fuses are hardened: no run-as-node, ASAR integrity, only-load-from-ASAR.
  - There is a single-instance lock.
- **IPC.** One invoke channel. Every call checks four things: the sender frame is trusted, the window's role is allowed on that channel, the session is in an allowed state, and the input passes its zod schema. The preload exposes only `invoke` and `on`, and both check their names against allowlists.
- **CSP.** The page is served from `app://bundle`, and the inline boot scripts are allowed by sha256 hash. There's no `unsafe-eval`; `wasm-unsafe-eval` is there for the voice model. `object-src`, `base-uri` and `form-action` are all `'none'`.
- **Secrets.** They're written with `safeStorage`'s async API, and tokens and recording URLs never reach the page.
- **Stack.** Already current: React 19.3, React Router 8, TypeScript 7, Vite 8, Electron 45, zod 4, Tailwind 4. There is no `forwardRef` and no `any`, and there's one justified lint suppression.
- **Accessibility basics.**
  - `lang` is set and every image has `alt`.
  - Sixteen screens have an `h1`, and the main screens have `main` landmarks.
  - There are thirty live regions and alerts, and the option list has a roving tab stop.
  - Reduced motion is honoured, and there are no `div`s with click handlers.

So this is a refactor of a sound codebase, not a rescue. The work below is ranked by risk to a candidate.

## Findings

Each finding is tagged:

- **Sev**: High, Medium or Low.
- **Kind**: Bug, Security, A11y, UX, Quality, Test or Deps.

### Security and crash safety

| ID  | Sev    | Kind     | Where                           | Finding                                                                                                                                                                                                                            | Fix                                                                                                                                                                                           |
| --- | ------ | -------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | High   | Bug      | `src/main` (nothing handles it) | No `uncaughtException` or `unhandledRejection` handler in main. A stray throw makes Electron show its raw "A JavaScript error occurred" dialog, which in a locked interview can sit behind the kiosk window. Nothing is journaled. | Register both early in `main.ts`: log, journal `app.crashed`, and don't show a dialog. During an interview, hand the error to the flow's existing fail-safe (auto-submit), not a silent exit. |
| S2  | Medium | Security | `main/api/profile.api.ts:86-96` | The profile photo is read whole with `arrayBuffer()`, and only then checked against the size cap. That's the same bug fixed for audio (M5), which uses `readCapped`.                                                               | Move `readCapped` and the https/http URL check into `main/api/media-fetch.ts`, and use it for both the photo and audio.                                                                       |
| S3  | Low    | Security | `main.ts:71`                    | `net.fetch` for CDN media sends the default session's cookies.                                                                                                                                                                     | Pass `credentials: "omit"` from the shared media fetch.                                                                                                                                       |
| S4  | Low    | Security | `security/permissions.ts:11-18` | `will-navigate` guards the top frame only.                                                                                                                                                                                         | Add the same check on `will-frame-navigate` and `will-redirect`. It costs nothing and closes the subframe and redirect paths.                                                                 |
| S5  | Medium | Bug      | `renderer/app/root.tsx:50-62`   | The root error boundary shows "Something went wrong." with no way out, and the text isn't translated. A render error on the setup or account pages is a dead end; the interview has its own boundary.                              | Show a translated heading, a "Reload" button (`location.reload()`) and "Back to home", and journal the error through IPC.                                                                     |

### Tests (only the ones that guard a candidate)

| ID  | Sev    | Kind | Where                                                | Finding                                                                                                                                                                                      | Fix                                                                                                                                                                                                             |
| --- | ------ | ---- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | High   | Test | `main/ipc/ipc-router.ts`                             | The security boundary between page and main has no unit test.                                                                                                                                | One table test covering: an untrusted frame is refused, a wrong role is refused, a wrong state is refused, bad input gives `BAD_INPUT`, an `IpcError` is passed through, and an unknown throw gives `INTERNAL`. |
| T2  | High   | Test | `main/interview/interview-controller.ts` (540 lines) | The module that starts, retries and auto-submits interviews has no unit test. Its retry and give-up timings (3 tries, 120 s, then the candidate is let out) are exactly what audit N1 fixed. | Fake timers and a fake API. Test that a failed start retries and then stops when unavailable. Test that a failing auto-submit lets the candidate out after 120 s.                                               |
| T3  | Medium | Test | `main/interview/pending-submission.ts`               | A saved submission must survive a restart and be sent once. It has no test.                                                                                                                  | One round-trip test: save, load, send, cleared.                                                                                                                                                                 |

### Structure and code quality

| ID  | Sev    | Kind    | Where                                       | Finding                                                                                                                                                                                      | Fix                                                                                                                                                                                                                                                          |
| --- | ------ | ------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1  | Medium | Quality | `interview-controller.ts:97-540`            | One 440-line closure holds start and retry, heartbeat and network probe, draft saving, presence polling and auto-submit. That makes it hard to test (T2) and hard to change safely.          | Split it into `interview/start.ts`, `interview/heartbeat.ts`, `interview/auto-submit.ts` and `interview/draft-store.ts`, each a small factory. The controller then wires them together. No change in behaviour; T2 is written first, so it guards the split. |
| Q2  | Low    | Quality | `interview-flow.ts:92-403`                  | Same shape, about 310 lines: guards, the sentinel watchdog, uploads after submit, clipboard.                                                                                                 | Move `uploadAfterSubmit` and the sentinel watchdog into their own files. The rest can stay.                                                                                                                                                                  |
| Q3  | Low    | Quality | `profile.api.ts:87`, `scorecard.api.ts:175` | The URL protocol check is copied in both files.                                                                                                                                              | Part of S2.                                                                                                                                                                                                                                                  |
| Q4  | Low    | Quality | renderer                                    | Several fire-and-forget `invoke(...).catch(() => undefined)` calls in `useCameraVision`, `useRecorder` and `QuestionPanel`. Each one is fine on its own, but the pattern is copied 15 times. | Add an `invokeQuietly(channel, input)` helper in `lib/ipc-client.ts` that logs in dev builds. Swap the call sites.                                                                                                                                           |

### Accessibility

| ID  | Sev    | Kind      | Where                                          | Finding                                                                                                                                                        | Fix                                                                                                                                                                                                                           |
| --- | ------ | --------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Medium | A11y      | all routes                                     | The document title is always "LetsHyre Secure Interview", and focus stays where it was after a route change. A screen reader user isn't told the page changed. | Export a `meta` per route, e.g. "Score cards · LetsHyre". Add a small `useRouteFocus()` in the root that moves focus to the new page's `h1` (`tabIndex={-1}`) after navigation.                                               |
| A2  | Medium | A11y / UX | `auth/components/RemoveLocalData.tsx:28`       | A destructive action uses `window.confirm`: a native, unstyled dialog with OS-language buttons.                                                                | Use the app's `Dialog` as an `alertdialog` with a destructive "Remove data" button and Cancel focused first.                                                                                                                  |
| A3  | Low    | A11y      | `ScorecardsScreen.tsx:98`, `ScoreScale.tsx:65` | Text set at 11 px (`text-[0.6875rem]`).                                                                                                                        | Raise to `text-xs` (12 px), or hide it from assistive tech where it repeats a visible value. ScoreScale is already `aria-hidden`.                                                                                             |
| A4  | Medium | A11y      | every screen                                   | Audit U6 says "focus order was not audited screen by screen".                                                                                                  | Do a keyboard-only pass over all 17 routes. Check that Tab order follows the page, there are no traps outside dialogs, Escape closes dialogs, and the visible focus ring passes 3:1. Fix what fails, and list it in this doc. |
| A5  | Low    | A11y      | `root.tsx:19`                                  | `lang="en"` is hard-coded.                                                                                                                                     | Set it from the active i18n language. That's free now and needed once other languages come back.                                                                                                                              |

### UI and UX consistency

| ID  | Sev    | Kind | Where          | Finding                                                                                                     | Fix                                                                                                                                                                                              |
| --- | ------ | ---- | -------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| U1  | Medium | UX   | 17 `h1`s       | Four heading styles: `text-2xl` (11), `text-xl` (3), `text-[1.75rem]` with custom tracking (3).             | Add one `PageHeader` component (title, optional subtitle, optional back link) and two sizes: `page` for the account pages and `step` for the setup and interview steps. Replace the ad hoc ones. |
| U2  | Low    | UX   | 7 page widths  | `max-w-sm`, `md`, `xl`, `2xl`, `3xl`, `4xl` and `5xl` are all used for page bodies.                         | Settle on three: forms `max-w-md`, steps `max-w-2xl`, the account shell `max-w-5xl`. Keep `max-w-4xl` only for the interview.                                                                    |
| U3  | Low    | UX   | loading states | The account pages use skeleton blocks; the setup steps use inline spinners. Both are fine but undocumented. | Write the rule down: skeletons for content pages, an inline spinner for actions under 2 s. That goes in `.ux-profile.md`.                                                                        |
| U4  | Low    | UX   | repo root      | There's no `.ux-profile.md`, so UI work has no recorded standard. Setup was stopped part way.               | Write it: Stripe as the aesthetic, the default bans, WCAG 2.1 AA, a warm voice, Lucide. Viewports for this app are the 960×640 minimum window and 1280, not 375.                                 |

### Dependencies and tooling

| ID  | Sev | Kind | Where          | Finding                                                                                                                                   | Fix                                                                                                              |
| --- | --- | ---- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| D1  | Low | Deps | `package.json` | Never imported: `isbot` (listed twice, once with a `^5` range), `@react-router/node`, `sonner`, and 10 `@fontsource/noto-*` script fonts. | Remove them. Keep `intl-messageformat`, which `i18next-icu` needs as a peer. Run `pnpm audit --prod` afterwards. |
| D2  | Low | Deps | `package.json` | `isbot: "^5"` is the only range in a pinned manifest.                                                                                     | Goes with D1.                                                                                                    |

## Phases

Each phase is one commit. Each one:

- runs `pnpm typecheck` and `pnpm exec oxlint --deny-warnings`;
- runs only the unit tests it touches;
- runs the one e2e test that covers its screens (that takes over the PC, so it waits for your go-ahead).

### Phase 1: crash safety and security (about 1 day)

S1, S2, S3, S4, S5, plus Q3 as part of S2.

1. `main.ts`: process-level handlers that log and journal. During an interview they call the flow's fail-safe.
2. `main/api/media-fetch.ts`: `fetchMedia(url, { allowHttp, maxBytes, types, timeoutMs })`, using `readCapped` and `credentials: "omit"`. Photo and audio both use it.
3. `security/permissions.ts`: guard `will-frame-navigate` and `will-redirect`.
4. `root.tsx`: an error boundary with a way out.

Done when: a forced throw in main is journaled and shows no dialog, and a 30 MB photo response is cut off at the cap.

### Phase 2: tests that guard the critical paths (about 1 day)

T1, T2, T3. Three test files with about 10 cases in all. No snapshot or render tests.

### Phase 3: split the interview controller (about 1.5 days)

Q1, Q2. This one moves code only. T2 must pass before and after, then run the full interview e2e test.

### Phase 4: accessibility (about 1.5 days)

A1–A5.

1. Route titles and `useRouteFocus`.
2. Remove-data dialog.
3. The keyboard pass over every route, with results written here.
4. The small-text and `lang` fixes.

Done when: every route is usable with the keyboard alone, and each navigation announces the new title.

### Phase 5: UI consistency (about 1 day)

U1–U4.

1. `components/ui/page-header.tsx`, used by all 17 pages.
2. Three page widths.
3. `.ux-profile.md` written.
4. `ux-audit` run on the account pages and setup steps.

Done when: no `h1` outside `PageHeader`, and screenshots at 960×640 and 1280×800 show no overflow.

### Phase 6: dependencies and cleanup (about 2 hours)

D1, D2, Q4.

## Out of scope here

These are still open in `docs/audit-plan.md` and are not refactor work:

- The lab matrix on real Windows and Mac machines.
- The backend endpoints (heartbeat, events, idempotency keys).
- Signing and notarization (phase 13, which needs certificates).

## Effort

| Phase                        | Size         |
| ---------------------------- | ------------ |
| 1. Crash safety and security | 1 day        |
| 2. Critical tests            | 1 day        |
| 3. Controller split          | 1.5 days     |
| 4. Accessibility             | 1.5 days     |
| 5. UI consistency            | 1 day        |
| 6. Dependencies              | 2 hours      |
| Total                        | about 6 days |
