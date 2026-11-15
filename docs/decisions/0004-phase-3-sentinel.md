# 0004: Phase 3 sentinel

Date: 2026-11-15. Verified on Windows 11 with the built app, the mock backend and staged test
threats. Not run on macOS, and not run from a packaged build.

## The native layer is koffi, not a Rust addon

The plan chose a Rust addon (napi-rs). This development PC runs Smart App Control, which
refuses any binary built on it: a minimal exe and DLL compiled here with MSVC were both
blocked. Cargo's build scripts and the addon itself would be refused the same way, and the
Windows SDK is not installed either.

The sentinel instead calls the same Win32 APIs from TypeScript through
[koffi](https://koffi.dev), a prebuilt FFI library. koffi 3.3.3 loads under Smart App Control
in Node, Electron's main process and a utility process; newer releases were not needed. Its
install script is not run (`ignoredBuiltDependencies`); the binary comes from its per-platform
package and is unpacked from the asar archive at packaging time.

What this costs:

- FFI calls are synchronous. They run in the sentinel utility process, so main and the
  renderer never wait on them. A full scan takes 20 to 50 ms on this machine.
- A bad binding can crash the process instead of throwing. The crash takes down only the
  sentinel, which main restarts; checks read as unverified meanwhile (tested by killing it).
- No `proctor-native scan --json` command-line tool yet (plan section 12, item 8).

Shipped builds sign koffi's binary along with the app, so candidates' machines are not
affected the way this one is.

## What the sentinel does

| Check                  | Windows                                                          | macOS (unverified)       |
| ---------------------- | ---------------------------------------------------------------- | ------------------------ |
| Process list           | Toolhelp snapshot + image paths                                  | `ps`                     |
| Process starts         | Snapshot diff every 500 ms; a blocked name triggers a guard tick | same                     |
| AI tools, automation   | Name and install path keywords from `agent.py`                   | same                     |
| Overlays               | Click-through topmost layered windows, up for 5 s                | not yet                  |
| Hidden windows         | Windows excluded from screen capture, up for 5 s (new in v2)     | not yet                  |
| Window titles, classes | `agent.py` keyword lists                                         | not yet                  |
| Renamed blocked apps   | `OriginalFilename` from the version resource                     | not applicable           |
| Remote session         | `SM_REMOTESESSION`, `SM_REMOTECONTROL`                           | process blocklist only   |
| Virtual machine        | BIOS strings and guest tools, never the hypervisor bit           | `kern.hv_vmm_present`    |
| Virtual cameras        | DirectShow registry + PnP camera devices, OBS shared memory      | `system_profiler`        |
| Virtual audio          | PnP audio endpoints                                              | not yet                  |
| Physical monitors      | `EnumDisplayDevices`, which counts Duplicate mode as two         | Electron's display count |
| Close app              | `TerminateProcess` per PID, children first                       | `kill` per PID           |

The rules are pure functions in `shared/sentinel/` with tests; the platform files only collect
facts. Main supervises the sentinel: a ping every 2 s, a restart after 10 s of silence or on
exit, with backoff from 1 s to 30 s. While it is down every check is unverified.

## Closing apps

The security check and the guard modal offer Close for each blocked app and for each deep-scan
finding that has a process. Main accepts a blocklisted image name, or a PID only if the latest
deep scan reported it; anything else is refused. The sentinel never touches this app's own
processes, their ancestors or their children, and only touches Squirrel's shared `Update.exe`
inside the blocked app's own folder. It then watches for 2.5 s and reports `closed`,
`alreadyGone`, `respawned`, `accessDenied` or `stillRunning`.

## Moved to Phase 4

The lockdown pieces only make sense with the interview window, so they move to Phase 4: the
keyboard hook, taskbar and touchpad changes with their restore journals, display shields, the
sentinel releasing those changes when main goes quiet, and the emergency chord.

## Still behind `agent.py`

- Network connections to AI services, loaded-module names and command-line flags are not
  checked. The first two were the slowest checks in v1; renamed-app and path checks cover much
  of the same ground.
- No "Close with admin rights" and no stopping of vendor services (AnyDesk, TeamViewer), so an
  app relaunched by its service reports `respawned` and the candidate is told what to do.
- Windows system binaries keep their version strings in `.mui` files, which the
  renamed-app check does not read. No blocked app ships that way.
- On macOS, window, overlay and audio checks wait for bindings that can be tested on a Mac.

## Found while testing

- Children started by main itself were not protected from Close, only the sentinel's own. The
  close-plan test caught it.
- The deep-scan card showed its raw ICU message because one value was not passed.
- One process with an overlay and a hidden window got two Close buttons.

## Verified here

- Real scan of this PC: Teams found, deep scan clean, whole security check in 74 ms.
- Staged threats: a copy of Windows' `ping.exe` in a folder named `cluely` was flagged as an AI
  tool; a Node script drawing a click-through overlay and a capture-excluded window was flagged
  for both after 5 s. Close from the security screen and from the guard modal ended them.
- Close refused an arbitrary PID (explorer) and a name not on the blocklist.
- Killing the sentinel: the next scan was unverified everywhere, then normal a second later.
- `package:dir` puts `koffi.node` in `app.asar.unpacked`. The packaged exe was not run.

## Strings

New screens use English only for now (one new key, `threatHiddenWindow`). Other languages fall
back to English until the remaining translations are done.
