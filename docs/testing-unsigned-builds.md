# Testing unsigned builds

Until the signing certificates exist, testers use the unsigned installers from the **Test
build** workflow. This covers getting them installed, the soak and update tests, and what to
send back. The checks themselves are the lab matrix in `audit-plan.md` section 3, and the recovery
checks in `recovery-checks.md`.

Unsigned builds are for test machines only. Never give one to a candidate.

## Getting a build

1. On GitHub, open Actions → **Test build** → **Run workflow** on the branch to test.
2. When it finishes, download `test-build-Windows` or `test-build-macOS` from the run.
3. Set the repository variables `TEST_API_BASE_URL` and `TEST_AI_DETECTION_URL` to a
   staging backend first, so test interviews stay out of real results. Without them the
   build uses the production URLs.

The Windows installer holds both x64 and ARM builds and installs the one that matches the
machine. macOS has separate `arm64` and `x64` disk images.

If profile photos or scorecard audio come from a separate host, set `TEST_MEDIA_ORIGINS`
for staging and `MEDIA_ORIGINS` for releases. Use a comma-separated list of HTTPS origins.
The API's own origin is already trusted.

## Installing on Windows

1. **Smart App Control** blocks unsigned apps, and its blocks cannot be overridden per app. Use a
   test PC where it is off (Windows Security → App & browser control → Smart App Control).
   On some Windows versions it cannot be turned back on without resetting Windows, so only
   turn it off on a dedicated test machine.
2. Run the installer. When SmartScreen says "Windows protected your PC", choose **More info**
   → **Run anyway**.

## Installing on macOS

1. Open the disk image and drag the app to Applications.
2. Open it once. macOS refuses because it is not notarized. Go to System Settings → Privacy &
   Security, find the message about LetsHyre Secure Interview, and choose **Open Anyway**.
3. Grant camera, microphone and screen recording when asked. Each new test build counts as a
   different app to macOS, so it asks again. Remove the old entries under Privacy & Security
   if the list gets confusing.

Auto-update does not work on macOS without signing; install each build by hand.

## Soak test (60 minutes)

Run once on a low-end Windows laptop (4 cores or fewer, 8 GB) and once on a Mac.

1. Use a staging account with a 60-minute interview, plugged in, with nothing else open.
2. Note the start time, then answer questions at a normal pace for the whole hour.
3. Every 15 minutes, note the app's memory and CPU from Task Manager or Activity Monitor.
4. Pass: the interview runs to the end without being ended by the app, the window never
   freezes, memory does not keep climbing, and the score page reports the recording uploaded.

## In-place update test (Windows)

1. On a clean test PC, install 1.4.6 and sign in once.
2. Without uninstalling, run the new test build's installer.
3. Pass: one copy of the app in Start and in Apps & features, it opens on the sign-in page or
   the dashboard, and an interview runs through to the score page.

## Candidate recovery before release

For the Windows native scan smoke test, set `PROCTOR_NATIVE_SMOKE=1` and run
`pnpm test:e2e --grep "native sentinel"`. The smoke test stops at preflight.

Use signed staging builds on Windows and macOS. Check that disconnecting and reconnecting
the camera or mic, sleeping and waking the device, and changing displays leaves a clear
recovery action. Verify emergency exit restores the OS controls during a stalled submission.
Complete setup and an interview at 200% zoom with keyboard only. Repeat with Narrator or
NVDA on Windows and VoiceOver on macOS. Enable a screen reader during the interview and
confirm it does not add a strike. Verify approved extra time against the staging clock.
Measure a cold native preflight and a recheck, then interrupt the sentinel during a real
staging interview. Verify the warning clears on recovery and shows no strike. On Windows,
confirm the taskbar and keyboard are usable after normal exit, emergency exit, and app
restart following a crash. On macOS, check denied screen permission, System Settings,
restart, and successful capture.
With two staging candidates on the same device, start a pending upload, switch accounts,
and check that the original candidate resumes it after signing back in.

## What to send back

For any failure, send:

- The steps, the time it happened, and the machine (Windows or macOS version, CPU, memory).
- **Copy diagnostics for support** from the dashboard, pasted into your report. It has the
  versions, crash count, and recent HTTP outcomes with request IDs.
- A screenshot or a short screen recording of what you saw, when you can.
