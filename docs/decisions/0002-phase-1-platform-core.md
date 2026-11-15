# 0002: Phase 1 platform core

Date: 2026-11-15. Verified on Windows 11 against `scripts/mock-backend.ts`, not the real API.

## Configuration is baked in at build time

v1 read a `.env` next to the installed executable. Anyone who could edit that file could point
the app at their own server and collect candidates' passwords. v2 reads
`MAIN_VITE_API_BASE_URL` at build time through electron-vite.

- A production build fails if the URL is missing.
- A packaged app refuses to start unless the URL is `https`.
- Development uses `.env.development`, which points at the mock backend.

## One message format for all strings: ICU

v1's strings use ICU plurals (14 of 424). The site's strings use i18next `{{var}}` (32 of 365).
Converting ICU plurals to i18next's plural keys across 19 languages would be error-prone, while
`{{var}}` to `{var}` is mechanical. So v2 uses `i18next-icu`. The merge parsed every string in
every language with `intl-messageformat`; none failed.

v1's strings live in their own `desktop` namespace, with the site's four namespaces beside it. As
features move over in later phases, their strings can move to a namespace per feature.

## Fixed along the way

- **Script fonts were never applied.** The site imported Noto fonts for Arabic, Hindi and the
  others but never named them in `font-family`, so Windows fell back to system fonts. v2 lists
  them after Inter.
- **`safeStorage`'s sync calls are deprecated in Electron 45.** The lint rule caught it. Tokens
  and the journal key use the async API, and data the OS asks to re-encrypt is re-encrypted.
- **`ensureQueryData` and React's `FormEvent` are deprecated.** Replaced with `queryClient.query`
  and `SubmitEvent`.

## How state flows

- Main owns the session step. A pure reducer (`shared/session/session-machine.ts`) refuses
  anything out of order: skipping a step, logging in twice, or logging out once locked.
- Each IPC channel declares the window roles and session steps that may call it. The router
  rejects anything else and writes the refusal to the journal.
- Every renderer route guards itself in its `clientLoader` by asking main for the step. When main
  moves the step, including a forced logout after a failed token refresh, the renderer
  revalidates and the guards redirect.
- Tokens never leave main. They are stored with `safeStorage` and survive a restart.

## The journal

One encrypted file per app run in `userData/journal`. Each line is a separate AES-256-GCM
record, so one damaged line cannot hide the rest, and an edited line fails to decrypt. The key
is held by the OS keystore. Reading and replaying the journal comes with Phase 4's proctoring
log.

## Not verified

- Login against the real API. The mock follows the response shapes v1 handles; the real
  backend may differ in details such as the refresh response.
- macOS keychain behaviour of `safeStorage`.
