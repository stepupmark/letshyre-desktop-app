# Threat model

Who the app defends against, what it does about each, and what it cannot stop. Penetration
testers and reviewers should start here. Update this file when a defence changes.

## Assets

| Asset                            | Why it matters                                                           |
| -------------------------------- | ------------------------------------------------------------------------ |
| Interview integrity              | The score must reflect the candidate's own work, unaided                 |
| Candidate credentials and tokens | Account takeover; someone else sits the interview                        |
| Recordings, face and voice data  | Biometric data, regulated in many jurisdictions                          |
| The proctoring record            | Evidence for or against a candidate; must not be editable                |
| The candidate's machine          | The app hides the taskbar and blocks keys; it must always give them back |

## Adversaries

| Level            | Who                         | Typical attempt                                                                                | Our answer                                                                                                             |
| ---------------- | --------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1. Opportunistic | Most candidates who cheat   | Second browser tab, phone on the desk, a friend in the room, copy and paste                    | Lockdown window, focus and clipboard watch, camera and vision checks, recording (Phases 3 to 5)                        |
| 2. Tool-assisted | Uses off-the-shelf software | AI overlay, screen sharing, remote desktop, virtual camera, second monitor                     | Sentinel process and window scans, physical display count, close app (built); content protection (Phase 4)             |
| 3. Technical     | Can modify software         | Edit the app's files, patch memory, run it under a debugger, fake API responses                | V8 bytecode and encrypted journal (built); fuses, asar integrity, signing, server-side decisions (Phase 6 and backend) |
| 4. Out of reach  | Physical or kernel access   | Second device out of camera view, HDMI capture hardware, kernel drivers, a VM we cannot detect | Not defended. Recording and human review are the backstop                                                              |

## Defences by surface

Each surface says whether its defence is built or planned, and in which phase.

**Renderer (built).** Sandboxed, context-isolated, no Node. Loaded only from `app://bundle`, with a CSP
that allows no inline script except React Router's own, which is allowed by hash. Navigation
away and new windows are refused.

**IPC (built).** One channel name, checked against a fixed list in the preload. Main checks that the
sender is our top-level frame on our origin, that its window role may call the channel, and that
the session is in a step that allows it. The input is parsed with zod before any handler runs.
The renderer cannot log out once the interview is locked, by construction.

**Credentials (built).** Tokens stay in main and are stored with the OS keystore. The renderer only ever
sees display fields. Logs are scrubbed of bearer tokens. Login errors return fixed codes, never
the server's text.

**Setup steps (built).** Main moves the session only on evidence it
collected itself: a fresh passing security check, OS camera and microphone access, a matched
face, a submitted voice sample, a recorded role. A candidate may step back one setup step at a time (not from the security
check, which goes back by leaving setup); main keeps that evidence and checks it again on every
forward move, so stepping back cannot skip a check. Between the security check and the interview a
guard re-scans every two seconds and blocks the page when something reappears; a scan that
cannot answer blocks too.

**The sentinel (built on Windows; macOS partial).** A separate utility process scans processes,
windows, devices and displays through koffi (decision 0004). Main restarts it if it exits or
goes quiet for 10 seconds, and treats every check as unverified meanwhile. Close accepts only
blocklisted names or PIDs from the latest scan, and never touches this app's own processes. An
app the candidate closed is closed again whenever it starts until the session ends (decision
0017); nothing on the machine is changed to stop it starting.

**Configuration (built).** The API address is compiled in. A packaged build refuses plain `http`.
The support and privacy links are compiled in and must be `https`.

**External links (built).** Main opens links only through `security/external-links.ts`, by a
named target with a URL fixed at build time, so nothing the renderer sends can be opened. Lint
blocks importing `shell` anywhere else.

**Evidence (journal built; server decisions planned, needs backend work).** The journal is
append-only, encrypted per line and authenticated, with the key in the OS keystore. The server,
not the client, is to have the final word on strikes and termination (plan section 12, item 9).

**The machine (built on Windows).** The sentinel releases every OS-level change if main stops
answering for 10 seconds; after a crash the next launch restores them from a restore file. An
emergency key chord always opens the exit dialog.

## Known gaps

- A candidate with administrator rights can stop the app; we do not try to prevent it. The
  client sends a heartbeat every 10 s and saves the open interview to submit at the next launch,
  but the server only notices the silence once it closes interviews whose heartbeat stopped
  (audit plan B1, backend work).
- Ctrl+Alt+Del, Win+L, UAC prompts and the power button cannot be blocked on Windows.
- Content protection on macOS 15 and later may not hide our window from other apps. It needs
  testing on a Mac (plan section 11).
- The deep scan does not yet check network connections, loaded modules or command-line flags,
  and on macOS it has no window, overlay or audio checks (decision 0004).
- Until signing is set up, builds are unsigned and some machines block parts of them (decision
  0001).
- HDMI splitters, capture cards and hardware KVM switches show up as one ordinary monitor, so
  no software check can see them. A second person watching a split signal is caught, if at
  all, by the camera checks and by a reviewer watching the recording.
- Wireless casting (Miracast, WiDi) is matched by the monitor's device id. The ids still need
  confirming on real hardware, so a cast that shows under another id is counted only as an
  extra display.

## Keeping it this way

Check these on every change that touches main, the preload, the window setup or the build.

- **New IPC channel.** Add it to `IPC_CHANNELS` and the contract with the narrowest `roles` and
  `states` that work, and a strict zod input. Channels that only report (like `app.reportError`)
  carry codes and names, never free text or personal data.
- **New window.** `sandbox`, `contextIsolation`, no `nodeIntegration`, DevTools off when packaged,
  new windows denied, navigation limited to `app://bundle`, and registered with a role.
- **External links.** `shell.openExternal` only with `https://` URLs fixed at build time, never
  a URL that came from the renderer or the server.
- **Development switches.** Anything driven by an environment variable (`PROCTOR_FAKE_SCAN`,
  `PROCTOR_DEV_ALLOW`, `PROCTOR_FAKE_VISION`) must be off in a packaged build;
  `fake-scan.test.ts` checks the scan switches. Main passes `PROCTOR_DEV_ALLOW` to the sentinel
  only in a development build, and the scan records it as a `devAllow` flag.
- **CSP.** No new script source; a new inline script is allowed only by its hash.
- **Fuses.** Leave the `electronFuses` block in `electron-builder.yml` as it is; turning one back
  on needs a decision record.
- **Dependencies.** CI runs `pnpm audit --prod --audit-level high`, and `minimumReleaseAge` keeps
  brand-new versions out for a day.

### Electron version policy

Stay on a supported Electron major (the latest three). Take each minor and patch release within
two weeks, sooner when it fixes a security bug. A major upgrade gets its own branch, a full e2e
run and a check of this file's renderer and IPC sections against the release notes.
