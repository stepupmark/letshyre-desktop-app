# 0003: Phase 2 setup flow

Date: 2026-11-15. Verified on Windows 11 with the production build, Chromium's fake camera and
microphone, and `scripts/mock-backend.ts`. Not run against the real API or on macOS.

## Main decides every step change

The renderer asks with `session.advance`; main answers from evidence it collected itself:

| Moving to      | Main requires                                                    |
| -------------- | ---------------------------------------------------------------- |
| Security check | Attempts remaining is not zero (when the profile says)           |
| Permissions    | A passing security check less than 60 seconds old                |
| Identity       | Guard clear; the OS reports camera and microphone access granted |
| Role           | Guard clear; voice sample accepted; face matched                 |
| Rules          | Guard clear; a role choice recorded                              |
| Locked         | Refused until Phase 4                                            |

Out-of-order requests are refused before any check runs. The rule table is a pure function
(`shared/setup/door-check.ts`) with its own tests.

## Scanners in Phase 2

The security check and the guard use v1's Node-side scanners: the `tasklist` / `ps` process
list against v1's blocklist, and Electron's display count. The Python agent's deep checks
(overlays, renamed apps, remote sessions, VMs, virtual cameras, mirrored displays) return in
Phase 3 as the Rust sentinel. Until then v2 is weaker than 1.4.6 here, and must not ship.

## Choices that differ from v1

- **No Close button yet.** v1 could end a blocked app. Doing that safely needs the exact process
  ID and its companions, which the sentinel provides in Phase 3. Until then candidates close
  apps themselves and press Rescan.
- **The interview rules are built into main** with the site's own defaults (3 strikes, 2 face
  mismatches in a row, 3 in total, 3 disconnects, 30 seconds). v1 fetched them from the
  interview site, which v2 no longer loads. They move to the backend's thresholds endpoint when
  it exists.
- **Start Interview stays disabled.** Locking the session and opening the interview window is
  Phase 4.
- **The language step has no session step of its own.** It sits between the dashboard and the
  security check, and only changes the stored language.

## Bugs found while testing

- **Uploads were sent as JSON.** A default `Content-Type: application/json` on the shared axios
  client made axios turn `FormData` into JSON, so the voice sample arrived as 142 bytes. The
  default is gone (axios sets JSON for plain objects on its own) and uploads use `postForm`.
- **zod 4 treats `z.unknown()` fields as required.** The photo result, profile and role parsers
  would have failed on any response missing a field. They now mark those fields optional, and the
  profile and photo parsers have tests for missing fields.
- **Asking to skip a step ran a guard check first.** That could open the guard modal on the
  security step, where the guard does not run. Order is now checked first.

## For developers

`PROCTOR_FAKE_SCAN=clean` makes the process scan report a clean machine, because most
development machines run a browser or chat app. A packaged build ignores it. To test camera and
microphone without hardware, start Electron with `--use-fake-device-for-media-stream
--use-fake-ui-for-media-stream`.

## Not verified

- The real API: field names for the voice, photo and role endpoints follow what v1 sends and
  reads.
- macOS: the OS media prompts (`askForMediaAccess`) and `ps` parsing were not run on a Mac.
- A real camera and microphone on this machine; only Chromium's fake devices were used.
