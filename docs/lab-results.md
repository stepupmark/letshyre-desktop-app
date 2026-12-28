# Device lab results

The results sheet for Phase L of `project-audit-plan.md`. The cases and what each should do are
the lab matrix in `audit-plan.md` section 3 and the steps in `recovery-checks.md`. How to get,
install and report a test build is in `testing-unsigned-builds.md`.

## How to fill it in

1. Install the **Test build** for the branch under test, pointed at staging.
2. Run the cases marked `·` for your machine, in a real interview unless the case says
   practice. `—` means the case does not apply to that machine.
3. Replace `·` with `P` or `F`. For every `F`, add a line under Findings with the steps, the
   time, and **Copy diagnostics for support** from the dashboard.

Machines, in the order to run them:

| Key   | Machine                                                         | Focus                                              |
| ----- | --------------------------------------------------------------- | -------------------------------------------------- |
| W10   | Windows 10 22H2 x64, 4 GB, 2 cores, 1366×768, USB headset + cam | The floor: window fit, slow vision, battery, disk  |
| W11   | Windows 11 24H2 x64, 1920×1080 at 150%, two monitors            | Scaling, display rules, mirroring                  |
| CORP  | Corporate laptop with third-party antivirus                     | SmartScreen, keyboard hook, process scan           |
| MAC   | macOS 14 and 15 on Apple silicon                                | First run on a Mac; also makes the macOS baselines |
| ARM   | Windows 11 ARM64 (Snapdragon)                                   | koffi, the sentinel, ONNX/WebGPU                   |
| NONEN | Windows in a non-English display language                       | Process and window names, device labels            |
| INTEL | macOS on an Intel Mac                                           | The x64 disk image                                 |

## Displays and capture

| Case                                         | W10 | W11 | CORP | MAC | ARM | NONEN | INTEL |
| -------------------------------------------- | --- | --- | ---- | --- | --- | ----- | ----- |
| Second monitor plugged in before the check   | —   | ·   | —    | ·   | —   | —     | ·     |
| HDMI plugged in mid-interview                | ·   | ·   | —    | ·   | —   | —     | —     |
| Duplicate / mirror mode                      | —   | ·   | —    | ·   | —   | —     | —     |
| AirPlay or Sidecar mirroring                 | —   | —   | —    | ·   | —   | —     | ·     |
| Miracast "Project" active                    | —   | ·   | —    | —   | —   | —     | —     |
| Virtual display driver                       | —   | ·   | —    | —   | —   | —     | —     |
| Interview's display unplugged                | —   | ·   | —    | ·   | —   | —     | —     |
| Display scale or rotation changed mid-way    | ·   | ·   | —    | ·   | —   | —     | —     |
| OBS capture of the interview window is black | ·   | ·   | —    | ·   | ·   | —     | ·     |
| Screen Recording permission denied           | —   | —   | —    | ·   | —   | —     | ·     |

## Deep scan

| Case                                        | W10 | W11 | CORP | MAC | ARM | NONEN | INTEL |
| ------------------------------------------- | --- | --- | ---- | --- | --- | ----- | ----- |
| Teams, Zoom or a browser open with a window | ·   | ·   | ·    | ·   | ·   | ·     | ·     |
| Edge, Teams or Slack in the background only | ·   | ·   | ·    | ·   | ·   | ·     | —     |
| Brave, new Teams, Parsec on a Mac           | —   | —   | —    | ·   | —   | —     | ·     |
| ChatGPT, Claude or Copilot desktop app      | ·   | ·   | ·    | ·   | ·   | ·     | —     |
| RustDesk, Quick Assist, a VNC server        | ·   | —   | ·    | ·   | ·   | —     | —     |
| NVIDIA App or AMD overlay running           | ·   | ·   | —    | —   | —   | —     | —     |
| Everyday menu bar apps on a Mac             | —   | —   | —    | ·   | —   | —     | ·     |
| Overlay renamed `widgets.exe`               | ·   | —   | ·    | —   | ·   | —     | —     |
| Program run from a folder named `selenium`  | ·   | —   | —    | ·   | —   | —     | —     |
| Document titled "Gemini notes"              | ·   | —   | —    | ·   | —   | ·     | —     |
| VB-Cable installed but unused               | ·   | —   | —    | ·   | —   | —     | —     |
| OBS Virtual Camera selected                 | ·   | —   | —    | ·   | ·   | —     | —     |
| Phone as a webcam (DroidCam, Camo)          | ·   | —   | —    | ·   | —   | —     | —     |
| Screen reader attaches mid-interview        | ·   | —   | —    | ·   | ·   | —     | —     |
| AutoHotkey types an answer                  | ·   | —   | ·    | —   | ·   | —     | —     |
| NVDA, JAWS, Narrator, Magnifier, VoiceOver  | ·   | ·   | —    | ·   | —   | —     | —     |
| Second keyboard or Bluetooth headset        | ·   | —   | —    | ·   | —   | ·     | —     |
| Sentinel killed once                        | ·   | —   | ·    | ·   | ·   | —     | ·     |
| Sentinel killed three times                 | ·   | —   | ·    | ·   | ·   | —     | —     |
| Three- or four-finger touchpad swipe        | ·   | ·   | —    | —   | ·   | —     | —     |

## Camera and audio

| Case                                        | W10 | W11 | CORP | MAC | ARM | NONEN | INTEL |
| ------------------------------------------- | --- | --- | ---- | --- | --- | ----- | ----- |
| Camera unplugged mid-interview              | ·   | —   | —    | ·   | ·   | ·     | —     |
| Camera taken by another app                 | ·   | —   | ·    | ·   | ·   | —     | —     |
| Lens covered                                | ·   | —   | —    | ·   | ·   | —     | —     |
| Photo or frozen video shown to the camera   | ·   | —   | —    | ·   | —   | —     | —     |
| Vision host blocked in the hosts file       | ·   | —   | ·    | ·   | —   | —     | —     |
| Vision service down for everyone            | ·   | —   | —    | ·   | ·   | —     | —     |
| Phone held up while leaning out of frame    | ·   | —   | —    | ·   | ·   | —     | —     |
| Book or notes held in view                  | ·   | —   | —    | ·   | —   | —     | —     |
| Looking at a second screen for a minute     | —   | ·   | —    | ·   | —   | —     | —     |
| Answers read aloud during a text question   | ·   | —   | —    | ·   | —   | —     | —     |
| Badly framed or dark camera before start    | ·   | —   | —    | ·   | ·   | —     | —     |
| Any camera strike has its frame in evidence | ·   | —   | —    | ·   | ·   | —     | —     |

## System and session

| Case                                       | W10 | W11 | CORP | MAC | ARM | NONEN | INTEL |
| ------------------------------------------ | --- | --- | ---- | --- | --- | ----- | ----- |
| Lid closed or sleep for 2 min              | ·   | —   | ·    | ·   | ·   | —     | ·     |
| Screen lock (Win+L, Ctrl+Cmd+Q)            | ·   | —   | ·    | ·   | ·   | —     | —     |
| Lock for 2 min: one strike, camera or not  | ·   | ·   | ·    | ·   | ·   | —     | —     |
| Wake, stay on the sign-in screen for 1 min | ·   | ·   | ·    | ·   | —   | —     | —     |
| UAC prompt or system toast                 | ·   | —   | ·    | ·   | —   | ·     | —     |
| UAC prompt, answered within a few seconds  | ·   | ·   | ·    | —   | ·   | ·     | —     |
| Power cut while recording, then sign in    | ·   | —   | —    | ·   | —   | —     | —     |
| "Update now" with an upload pending        | ·   | —   | —    | —   | —   | —     | —     |
| Strike dialog read by NVDA                 | ·   | —   | —    | —   | —   | —     | —     |
| Ctrl+Alt+Del, then Task Manager kill       | ·   | —   | ·    | —   | ·   | —     | —     |
| Cmd+Tab, Mission Control, Cmd+Opt+Esc      | —   | —   | —    | ·   | —   | —     | ·     |
| Wi-Fi off for 30 s                         | ·   | —   | ·    | ·   | —   | —     | —     |
| Shutdown mid-interview                     | ·   | —   | —    | ·   | ·   | —     | —     |
| Renderer crash four times in a minute      | ·   | —   | —    | ·   | ·   | —     | —     |
| Graphics driver reset (Win+Ctrl+Shift+B)   | ·   | ·   | —    | —   | ·   | —     | —     |
| Recorder page crash                        | ·   | —   | —    | ·   | ·   | —     | —     |
| Quit on the score screen while uploading   | ·   | —   | —    | ·   | —   | —     | —     |

## Interview page, recording, identity and role

Every case in this table of `audit-plan.md` runs on W10 and MAC. On W11, ARM and INTEL, run
these four: Ctrl+R / F11 / Ctrl+W (Cmd+Q / Cmd+H on a Mac), display resolution changed while
recording, microphone unplugged while recording, and 4K webcam on the identity step.

| Machine | Result |
| ------- | ------ |
| W10     | ·      |
| MAC     | ·      |
| W11     | ·      |
| ARM     | ·      |
| INTEL   | ·      |

## Recovery checks

`recovery-checks.md` 1–13 on W10 and CORP; 4–7, 10 and 12 on ARM. The release checks 14–16 wait
for the certificate. The soak (17) runs once on W10 and once on MAC.

| Machine | Checks that failed |
| ------- | ------------------ |
| W10     | ·                  |
| CORP    | ·                  |
| ARM     | ·                  |

## Development laptop (2026-12-22)

Windows 11 Home build 26200, x64, Ryzen 5 5500U (6 cores), 14 GB, one display at 1536×864,
built-in camera, en-IN. A development build against the mock backend, not a test build, so
this does not stand in for any machine above.

| Case                                       | Result | Seen                                                   |
| ------------------------------------------ | ------ | ------------------------------------------------------ |
| Browser and AI apps open with a window     | P      | Chrome, ChatGPT and Claude listed, each with Close     |
| Program run from a folder named `selenium` | P      | `selenium\PING.EXE` running, not flagged               |
| Document titled "Gemini notes"             | P      | Notepad with `Gemini notes.txt` open, not flagged      |
| VS Code open                               | P      | Not flagged                                            |
| Cold scan and rescan time                  | —      | 0.97 s to the first result, 0.14 s for a rescan        |
| Footer and rules page at 2× text, 960×640  | P      | Fixed in `f711a24`; checked in `screens.spec.ts`       |
| Low-disk notice on the security step       | P      | Shown with 0.6 GB free (faked), text fits at 1× and 2× |
| Packaged build (`package:dir`) launches    | P      | x64 and arm64 built; x64 opens sign-in, sentinel runs  |

## Development laptop (2026-12-23)

The same laptop on `fix/production-readiness`. The e2e build against the mock backend with a fake
camera and the lockdown off, so this does not stand in for any machine above either.

| Case                                      | Result | Seen                                                                                |
| ----------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| App killed while recording, then reopened | P      | Draft submitted once and the recording completed; the chunk being recorded was lost |
| Quit while an answer is being sent        | P      | Answer sent once, submitted once with no draft; the app closed in 1.6 s             |
| Server unreachable for 30 s               | P      | "Reconnecting" shown, no strike, the answer typed offline was accepted once         |
| Recorder page crash                       | P      | Recording resumed and completed with every chunk                                    |
| Interview page crash, repeated            | P      | Back on the dashboard (`interview.spec.ts`)                                         |
| Page hang                                 | P      | Sign-in page: reported 16 s after a key or click, reloaded 10 s later               |
| Native scan without a fake                | P      | Finished with a result                                                              |
| Packaged x64 build opens sign-in          | P      | Unsigned, `--dir`, isolated profile                                                 |

## Findings

None yet. Add each failure as `L1`, `L2`, … with the machine key, the case, what happened, and
the diagnostics, then file it in `audit-plan.md` with a **Lab** mark.
