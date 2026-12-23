# Recovery checks on a packaged build

Checks for the fixes from the crash, leak and security audit (December 2026) that only a
packaged build on a real machine can prove. Install a **Test build** as described in
`testing-unsigned-builds.md`, point it at staging, and start a real interview, not practice:
practice never locks the machine. Read the journal afterwards with **Copy diagnostics**.

Mark each check pass or fail, with the Windows version and what you saw when it fails.

To hang a page in a developer build, run `setTimeout(() => { for (;;); }, 5000)` in DevTools and close
DevTools before it fires. Windows reports no hang while DevTools is open, and none until the frozen
page is clicked or typed into.

## Windows

| #   | Do this                                                                                                                                                               | Pass when                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | In a developer build, hang the interview page as described above, and press Ctrl+Alt+Shift+E within 5 s, then choose **Stay**                                         | The native dialog appears and stays usable, and the journal has `interview.nativeExitShown` but no `focus_lost` violation                       |
| 2   | Run the security check with a flagged app open, close that app yourself, open a few other programs so its PID may be reused, then press **Close** on the flagged item | No other program is closed; the outcome is `alreadyGone`                                                                                        |
| 3   | During the interview, hang the page as described above, then click an answer or press a key                                                                           | The journal has `window.unresponsive` about 15 s later, then `window.hungReload` 10 s after that; the page reloads and the interview carries on |
| 4   | While locked, suspend the main process with Sysinternals `pssuspend <pid>` (the `LetsHyre Secure Interview.exe` without a `--type` switch)                            | The taskbar and Windows key come back at about 10 s, other windows can come above the interview window, and the app ends at about 40 s          |
| 5   | Repeat 4 but run `pssuspend -r <pid>` at 20 s                                                                                                                         | The lockdown and always-on-top come back and the interview carries on                                                                           |
| 6   | End **LetsHyre Secure Interview** from Task Manager while locked                                                                                                      | The taskbar comes back within a few seconds without opening the app. Sign in again: the interview is sent                                       |
| 7   | Close the interview normally and wait a minute                                                                                                                        | No `LetsHyre Secure Interview.exe` with `--restore-guard` is left in Task Manager's details                                                     |
| 8   | Crash the setup page three times within a minute                                                                                                                      | A dialog offers **Restart the app**; it restarts signed in                                                                                      |
| 9   | Unplug the camera, then start and stop a recording with a display change                                                                                              | Recording reports a problem but no screen, camera or microphone capture stays on after the interview (the camera light goes off)                |
| 10  | Sign out of Windows mid-interview                                                                                                                                     | The app closes within about 10 s and the interview is sent at the next sign-in                                                                  |
| 11  | Offline for a day on the dashboard                                                                                                                                    | `main.log` shows one update retry every 15 minutes, not more                                                                                    |
| 12  | While locked, put the laptop to sleep for two minutes, then wake it                                                                                                   | The lockdown holds, the app is still running, and the journal has no `sentinel.exited`                                                          |
| 13  | Open the exit dialog with Ctrl+Alt+Shift+E, then Alt+Tab or click to another app                                                                                      | One `focus_lost` violation, and focus comes back to the dialog                                                                                  |

## Release (needs the certificate)

| #   | Do this                                                              | Pass when                                                                   |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 14  | Read `resources/app-update.yml` in the installed signed build        | It has `publisherName` set to the certificate's subject CN                  |
| 15  | Serve an update signed with a different certificate from a test feed | The app refuses it, and the journal or log says the publisher did not match |
| 16  | Update a signed 2.0 install to the next signed release               | It installs and relaunches                                                  |

## Soak

| #   | Do this                                                                       | Pass when                                                                               |
| --- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 17  | A 30-minute recorded interview with `app.getAppMetrics()` logged every minute | Memory of the recorder and interview processes stays flat, with no once-a-minute spikes |
