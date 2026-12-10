# Memory and security audit

Audit of the main process, preload, sentinel and renderer at `4e4e251`, looking for memory
leaks and security gaps. It adds to `audit-plan.md` and `threat-model.md` and does not repeat
them.

Each finding is marked by how it was established:

- **Read**: the behaviour follows from the code cited.
- **Lab**: the code allows it; a packaged build on a real machine has to confirm it.

## What was checked and holds

These were read and found sound. They need no work.

- **Windows:** sandbox, context isolation, no Node, DevTools off when packaged, new windows,
  webviews, navigation, redirects and downloads refused in every frame
  (`security/permissions.ts`, `windows/*`).
- **`app://` protocol:** path traversal refused, encoded and backslash forms included
  (`asset-path.ts`, tested). The CSP is hash-based with `object-src`, `base-uri`, `form-action`
  and `frame-ancestors` closed.
- **IPC:** every call checks the sender frame, origin, window role and session step, and parses
  the input with zod. Byte payloads are capped (`vision.frame` 2 MB, `recording.chunk` 32 MB).
  Unknown channels and events are refused in the preload.
- **Credentials and storage:** tokens stay in main and are stored in `session.enc` through
  `safeStorage`. Evidence, review and pending-submission files go through `protectedFile`, and
  recording chunks are sealed with AES-GCM. Logs redact bearer and access or refresh tokens.
  Media fetches send no cookies, allow only listed origins, cap their size and refuse
  credentials in the URL.
- **Fuses and launch:** `runAsNode`, `NODE_OPTIONS` and inspect are off, asar integrity is on,
  the app loads only from the asar, and debugger switches end a packaged launch. `letshyre://`
  links only bring the app forward.
- **No HTML injection:** there is no `innerHTML`, `dangerouslySetInnerHTML` or `eval` anywhere
  in the renderer.
- **Timers and listeners in main:** every per-interview interval, `screen` listener and window
  listener is cleared on stop (`interview-flow.ts`, `interview-controller.ts`,
  `lockdown-guard.ts`, `detection-engine.ts`). Long-lived listeners are registered once at
  start-up.
- **Native handles in the sentinel:** every `OpenProcess`, `CreateToolhelp32Snapshot`,
  `RegOpenKeyExW` and `SetupDiGetClassDevsW` is closed in a `finally`. The keyboard hook
  callback is unregistered. The image-path cache is pruned to live processes on every scan.
- **Renderer media:** every `getUserMedia` stream is stopped on unmount or failure. Every object
  URL is revoked. Every `AudioContext` and vision worker is closed. Every `ImageBitmap` sent to
  the vision worker is closed there. Pending worker replies time out.

## Status

Done on the desktop side: S3, S1 step 1, S4 (as a reviewer flag, since a new threat type would
block candidates on a check never run on real installs), L1, L2 and L3, and the threat model.
Left: S1 steps 2 to 4 and S2, which need the backend, the signing certificate or the
repository owner, and the phase 4 checks on a packaged build.

## Findings

| #   | Area     | Severity | How  | Finding                                                      |
| --- | -------- | -------- | ---- | ------------------------------------------------------------ |
| S1  | Security | High     | Read | The candidate can intercept and rewrite API traffic          |
| S2  | Security | High     | Read | Updates are not checked against a publisher                  |
| S3  | Security | Medium   | Lab  | Chromium network switches are honoured in packaged builds    |
| S4  | Security | Medium   | Read | Unpacked native code is outside asar integrity               |
| L1  | Memory   | Medium   | Read | The recorder reloads the voice model every minute            |
| L2  | Memory   | Low      | Read | The logger blocks main's event loop on every line            |
| L3  | Memory   | Low      | Read | Replaced capture streams and finished upload queues are kept |

### S1. The candidate can intercept and rewrite API traffic

Main calls the API through `net.fetch`, which trusts the OS certificate store and the system
proxy (`main.ts:77`). A candidate can add a root certificate to their own user store, which
needs no administrator rights, and point the system proxy at a tool such as mitmproxy. From
there they can rewrite every response:

- the interview rules from `rules-source.ts`: strikes, violation modes, duration and the time
  multiplier;
- the questions and the session data;
- the violation events and heartbeats sent to the server (`server-events.ts`) can be dropped.

This takes less effort than patching the app, so it is the cheapest bypass there is. The
threat model doesn't list it.

**Fix, in order:**

1. **Detect and flag (client only):**
   - At the security check and at lock, resolve the API's proxy with
     `session.defaultSession.resolveProxy(apiBaseUrl)` and record anything other than `DIRECT`.
   - Install `setCertificateVerifyProc` on the default session for the API host only. It
     records when the chain's issuer is not one of the CA intermediates the API actually uses,
     and still lets the connection through.
   - Both go into the journal and the scan flags, so a reviewer sees them, and corporate TLS
     inspection keeps working.
2. **Signed rules (needs backend):** the backend signs the rules payload with Ed25519 and main
   verifies it with a public key compiled in. A rewritten payload is refused and the defaults
   apply.
3. **Server authority:** this is `audit-plan.md` B1 and the threat-model plan, item 9. The
   server counts strikes and keeps time from the events it received, so dropped events and a
   stretched duration show up on the server.
4. **Optional pinning:** refuse connections whose chain doesn't match the pinned issuers.
   Candidates behind corporate TLS inspection could then not sit the interview, so this needs
   a decision record before anyone turns it on.

### S2. Updates are not checked against a publisher

`electron-builder.yml` publishes to a personal GitHub repository and sets no `publisherName`.
`electron-updater` checks the SHA-512 in `latest.yml`, but that file comes from the same
release. Anyone who can publish a release there can ship code to every installed copy. On
Windows, an update's signature is verified only when `publisherName` is set.

**Fix:**

1. Sign Windows builds (decision 0001 already plans this) and set `win.signtoolOptions.publisherName`.
   `electron-updater` then refuses an update signed by anyone else.
2. Move the feed to an organisation-owned repository. Require two-factor authentication, keep
   release rights to a small group, and protect the release workflow.
3. Until signing is in place, list this in the threat model's known gaps.

### S3. Chromium network switches are honoured in packaged builds

`main.ts:301` ends a packaged launch only for four debugger switches. Chromium also reads these
from the command line:

- `--proxy-server`, `--proxy-pac-url` and `--host-resolver-rules`, which redirect the API
  without touching system settings;
- `--ignore-certificate-errors`;
- `--js-flags`;
- `--remote-debugging-address`;
- `--log-net-log`.

**Fix:** turn the deny list into an allow list. In a packaged build, end the launch on any
switch that is not one Electron, the updater or Windows passes. Keep the list in a pure
function with one test.

**Lab:** confirm which switches a packaged build really honours, and what the NSIS updater
passes on relaunch.

### S4. Unpacked native code is outside asar integrity

The app installs per user (`nsis.perMachine: false`), so the candidate can write to the install
folder. Asar integrity covers `app.asar` only. The koffi binary in `app.asar.unpacked` is the
native code the sentinel loads to scan the machine, and replacing it could fake a clean scan.
Signing does not stop a user from editing their own files, so this is about evidence, not
prevention.

**Fix:**

1. At build time, write SHA-256 hashes of the unpacked files into the asar, where integrity
   protects them.
2. The sentinel hashes those files before it loads koffi. A mismatch is a scan threat.
3. Record the app's version and hash at lock, so the server can compare it with the released
   build.

### L1. The recorder reloads the voice model every minute

`watchSpeech` in `use-recorder.ts` calls `listenForSpeech` once a minute for the whole
interview. Each call does four things:

- creates a new `AudioContext`;
- starts a new module worker, `vad.worker.ts`;
- compiles the ONNX runtime's WebAssembly again;
- loads the Silero model again with `InferenceSession.create`.

A 60-minute interview does this 60 times in the recorder process, next to the video encoder.
The memory is freed when each worker ends, but every load spikes CPU and memory. Chromium also
allows only a few live audio contexts, and a slow `close` can briefly leave two open.

**Fix:**

1. Open one listener per microphone stream for the whole interview.
2. Add a `summary-and-reset` message to `vad.worker.ts`. It returns the speech total for the
   window just ended and starts the next one without reloading anything.
3. `watchSpeech` asks for a summary every 60 seconds and calls `finish` only when the stream
   ends or recording stops.

**Check:** a 30-minute soak with `app.getAppMetrics()` logged per process, before and after. The
recorder's memory should stay flat and the once-a-minute CPU spikes should be gone.

### L2. The logger blocks main's event loop on every line

`logger.ts` calls `statSync` and `appendFileSync` for every line. During an interview, upload
retries, parks and vision warnings can log in bursts on the same thread that runs IPC, the
lockdown watchdog and the clock.

**Fix:**

1. Write through one `fs.createWriteStream` in append mode.
2. Count the bytes written instead of calling `statSync` each time, and rotate when the count
   passes 5 MB.
3. Flush the stream in `flushJournal`'s quit path, so the last lines survive a quit.

### L3. Replaced capture streams and finished upload queues are kept

Each of these holds a little memory and none grows quickly. They're tidy-ups that remove the
cases where something only grows.

- **`compositor.ts`:** `sources` keeps every stream ever opened, including ended captures and
  replaced microphones. The replaced `<video>` elements still hold their `srcObject`.
  - **Fix:** stop the old stream, take it out of `sources`, and set the old video's `srcObject`
    to `null` when it is replaced.
- **`screen-recorder.ts`:** `sending` drops a finished queue only when `progress()` runs for that
  queue's own candidate, so after a sign-out the queues of the earlier candidate stay.
  `spill-store.ts`'s `saving` map keeps one settled promise per recording.
  - **Fix:** remove the entry when a queue completes or fails, and when its manifest is
    removed.

## Implementation plan

The phases are ordered by risk removed for the effort spent. Each step is its own commit and
runs only the tests it touches.

### Phase 1: client-only fixes (about two days)

| Step | Change                                                         | Files                                                         | Test                                           |
| ---- | -------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| 1.1  | Allow-list launch switches (S3)                                | `main.ts`, new `security/launch-switches.ts`                  | One unit test of the pure check                |
| 1.2  | Flag a proxied or re-signed API connection (S1, step 1)        | `security/network-trust.ts`, `setup/preflight.ts`, scan flags | One unit test of the issuer and proxy decision |
| 1.3  | One speech listener per stream, summary-and-reset (L1)         | `voice-activity.ts`, `vad.worker.ts`, `use-recorder.ts`       | None; checked by the soak in phase 4           |
| 1.4  | Buffered logger (L2)                                           | `logger.ts`, `main.ts`                                        | None; the code has no branches worth testing   |
| 1.5  | Release replaced streams and finished queues (L3)              | `compositor.ts`, `screen-recorder.ts`, `spill-store.ts`       | None                                           |
| 1.6  | Threat model: add S1, S2 and S4 to the known gaps and defences | `docs/threat-model.md`                                        | None                                           |

### Phase 2: release integrity (needs the signing certificate)

| Step | Change                                                                     | Owner        |
| ---- | -------------------------------------------------------------------------- | ------------ |
| 2.1  | Sign Windows builds and set `publisherName` (S2)                           | Build and CI |
| 2.2  | Move the update feed to an organisation repository with protected releases | Owner        |
| 2.3  | Hash the unpacked files at build time and check them in the sentinel (S4)  | Desktop      |
| 2.4  | Record the app version and hash at lock (S4)                               | Desktop      |

### Phase 3: server authority (needs backend work)

| Step | Change                                                                         | Owner            |
| ---- | ------------------------------------------------------------------------------ | ---------------- |
| 3.1  | Sign the rules payload; main verifies it with a compiled-in public key (S1)    | Backend, desktop |
| 3.2  | Server counts strikes and keeps time from received events (`audit-plan.md` B1) | Backend          |
| 3.3  | Decide on certificate pinning versus corporate TLS inspection; record it       | Owner            |

### Phase 4: verification on a packaged build

| Check                                                                                | Confirms |
| ------------------------------------------------------------------------------------ | -------- |
| Launch with each refused switch; the app exits, and an update relaunch still works   | 1.1      |
| Sit an interview through mitmproxy with a user-store CA; the scan flags it           | 1.2      |
| 30-minute recorded interview with `app.getAppMetrics()` logged; recorder memory flat | 1.3, 1.5 |
| An update signed with another certificate is refused                                 | 2.1      |
| Replace a file in `app.asar.unpacked`; the security check fails                      | 2.3      |
