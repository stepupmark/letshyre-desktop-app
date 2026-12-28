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

| Level            | Who                         | Typical attempt                                                                                | Our answer                                                                                                 |
| ---------------- | --------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1. Opportunistic | Most candidates who cheat   | Second browser tab, phone on the desk, a friend in the room, copy and paste                    | Lockdown window, focus and clipboard watch, camera and vision checks, recording (Phases 3 to 5)            |
| 2. Tool-assisted | Uses off-the-shelf software | AI overlay, screen sharing, remote desktop, virtual camera, second monitor                     | Sentinel process and window scans, physical display count, close app (built); content protection (Phase 4) |
| 3. Technical     | Can modify software         | Edit the app's files, patch memory, run it under a debugger, fake API responses                | Encrypted journal (built); fuses, asar integrity, signing, server-side decisions (Phase 6 and backend)     |
| 4. Out of reach  | Physical or kernel access   | Second device out of camera view, HDMI capture hardware, kernel drivers, a VM we cannot detect | Not defended. Recording and human review are the backstop                                                  |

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
cannot answer blocks too. The real interview also needs the profile API to have said
`is_profile: true` this session; anything else, including no answer, keeps it shut, and practice
stays open.

**The sentinel (built on Windows; macOS partial).** A separate utility process scans processes,
windows, devices and displays through koffi (decision 0004). Main restarts it if it exits or
goes quiet for 10 seconds (30 while it starts), and treats every check as unverified meanwhile. Close accepts only
blocklisted names or PIDs from the latest scan, and never touches this app's own processes. An
app the candidate closed is closed again whenever it starts until the session ends (decision
0017); nothing on the machine is changed to stop it starting.

**Apps found during the interview (built, limited).** Main closes them itself (decision 0028). One closed in
time is a warning, one that stays or comes back is a strike every 30 seconds, and three strikes end the
interview, so a tool that can't be closed gets about a minute instead of 3 seconds. One running as
administrator can't be closed and counts once, unless it is a remote control app. The page's
`interview.closeApps` names nothing: main closes only what its own scans found. Every attempt is recorded.

**Configuration (built).** The API address is compiled in. A packaged build refuses plain `http`.
The support and privacy links are compiled in and must be `https`. A packaged build refuses to
start with any command-line switch except the updater's `--updated`, so `--proxy-server`,
`--host-resolver-rules`, `--ignore-certificate-errors` and the debugging switches cannot be
passed in (`security/launch-switches.ts`).

**Network trust (flagged, not enforced).** The API is reached through Chromium's network stack,
which trusts the system proxy and the OS certificate store, the user's own store included. Each
scan flags a proxied route to the API (`apiProxy:<kind>`), and the journal records the root
certificate that vouched for the API whenever it changes (`network.apiCertificate`). Both are
evidence for a reviewer; corporate TLS inspection still works.

**Unpacked native code (flagged).** koffi ships outside `app.asar`, so asar integrity does not
cover it. Its files are hashed at build time into the main bundle, checked at launch before the
sentinel starts, and any mismatch is a `tampered:<file>` scan flag and an `app.integrity` record.

**External links (built).** Main opens links only through `security/external-links.ts`, by a
named target with a URL fixed at build time, so nothing the renderer sends can be opened. Lint
blocks importing `shell` anywhere else.

**App icons (built).** The security check shows each open app with its own icon. The renderer asks
by the same targets it may close, main reads the icon only for a program its latest scan found, and
only the picture leaves main, never the path.

**Live person at the photo check (flagged when skipped).** Turning the head shows that the camera sees a
person and not a held-up photo. The renderer judges it, so it is a help and not proof. A candidate can say
they cannot do it, and it is also skipped when the face model does not run. The face match, done by the server, is always
required. Main records a skip as `identity.headTurnSkipped` once the interview starts, for a reviewer (decision 0026).

**Signing in again (built).** If the server ends the sign-in during an interview, the interview window
asks for the password (`interview.signIn`). Main adds the email itself, accepts only the account that is
taking the interview, and only once a refresh has been refused. The new tokens stay in main, and the
password is never shown in plain text, because that window is recorded (decision 0026).

**Stopping the clock (limited).** The clock waits while an answer is sent, but only 30 seconds per question plus the
time to upload a voice answer, and up to 3 minutes for a new sign-in. A candidate who blocks the
server gains that much at most, and `interview.longSend` shows it. The real fix is a deadline kept
by the server.

**Losing the internet (limited, recorded).** It never ends the interview (decision 0027). The clock waits up to
5 minutes in all when the computer is offline, and up to 15 when only our server can't be reached, which a
candidate can cause by blocking our address. `interview.outage`, `interview.offline` and
`interview.pauseUsedUp` show it. The question is hidden meanwhile, but a candidate who remembers it can use
the pause to think or to ask someone, and phones in view are only recorded then. Recording goes on.

**Joining Wi-Fi (built on Windows).** Three channels (`wifi.status`, `wifi.join`, `wifi.turnOn`) work only in the
interview window and only while main itself finds the interview offline. They reach nothing else in
Windows. A network must be on the list main last read. Names are stripped of control and
text-reordering characters and escaped before Windows gets them. The password is never logged,
recorded, returned or shown. A browser that Windows opens for a network's login page is closed.

**Camera checks (flagged when they stop).** The checks run on their own host, so a candidate can block
it while answers still flow. That looks the same as our own outage, so it never counts (decision 0025):
after 60 seconds the on-device checks take over for faces and phones, but not identity, and the outage
is recorded. The record reaches a reviewer only once the server takes the log. A camera that is off sends no frames and is a strike after 20 seconds. Televisions and
monitors in view are recorded, never counted.

**Evidence (journal built; server decisions planned, needs backend work).** The journal is
append-only, encrypted per line and authenticated, with the key in the OS keystore. The server,
not the client, is to have the final word on strikes and termination (`archive/implementation-plan.md` section 12, item 9).

**The machine (built on Windows).** The sentinel releases every OS-level change if main stops
answering for 10 seconds and takes the interview window out of always-on-top. If main is still
silent after 40 seconds in a packaged build, the sentinel ends it; the interview is already
saved and goes at the next sign-in. Both sides restart their silence count when their own timer
fires late, so sleep and resume or a stall on our side never reads as the other going quiet, and
main pins its window again after any stall of its own. A sleep or lock costs one strike: until 30
seconds after unlocking, lost focus and a silent camera are recorded, not counted. One lock right after a counted one
is recorded too; the next counts. The window may leave full screen or be minimised twice in an interview, not twice
in a minute, before it counts (decision 0029). Killing main also kills the sentinel, so at lock main starts
a detached copy of the app (`--restore-guard`) that waits for main to exit and restores the
taskbar from the restore file; the next launch does the same. The guard knows main by PID and
start time and holds a handle to it, so a reused PID never keeps it waiting or sets it off. A page that leaves a click or
key press unanswered is reloaded after about 25 seconds. An emergency key chord always opens the exit dialog, and neither that
dialog nor anything else our own process shows counts as lost focus; "our own" is matched by PID,
not image name, and moving from that dialog to another app still counts. On Windows, focus that nobody
holds yet is noted, not counted, and asked about again every second until it returns or an owner is
known. Windows' own prompts (UAC, sign-in, Windows Update, Windows Security, SmartScreen, crash reports) are
noted too, matched by name and by running from the Windows folder or as the system. A loss that lasts a second also counts when the sentinel gives no answer, so stopping it hides
nothing, and on macOS, where the owner is never named. Three failures that can leave the
lock or session half done (a throw escaping a handler, a failing session listener) within a minute
while locked open the exit dialog too, once per lock; unawaited rejections don't count.

## Known gaps

- A candidate who trusts their own root certificate and routes the API through an interception
  proxy can read and rewrite its traffic: the interview rules, the questions, and the violation
  events sent to the server. The client flags it (see network trust) but does not refuse it.
  Signed rules and server-side strike counting and timing close it (backend work).
- Windows updates are checked against the signing publisher (decision 0019), but only on
  installs that already have a signed, pinned build. 1.4.x and unsigned test installs take any
  update the feed serves, and the feed is still a personal repository.
- The app installs per user, so its files are writable by the candidate. Integrity checks give
  evidence of tampering, not prevention.

- A candidate with administrator rights can stop the app; we do not try to prevent it. The
  client sends a heartbeat every 10 s and saves the open interview to submit at the next launch,
  but the server only notices the silence once it closes interviews whose heartbeat stopped
  (audit plan B1, backend work).
- Ctrl+Alt+Del, Win+L, UAC prompts and the power button cannot be blocked on Windows.
- Content protection on macOS 15 and later may not hide our window from other apps. It needs
  testing on a Mac (`archive/implementation-plan.md` section 11).
- On macOS a native call that fails leaves the window, overlay or display check unverified, which
  stops setup; it used to pass as nothing found. None of those calls has run on a Mac yet.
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
  `PROCTOR_DEV_ALLOW`, `PROCTOR_FAKE_VISION`, `PROCTOR_ALLOW_CAPTURE`) must be off in a packaged build;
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
