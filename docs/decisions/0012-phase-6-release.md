# 0012: Phase 6, release

Date: 2026-11-16. Everything a signed release needs is in place except the credentials, which
only you can provide. Verified on Windows: the unpacked package builds with its fuses set, and
the end-to-end test passes in the built app. Not verified: a signed build, notarization, the
installer, and an update in place from 1.4.6 (Smart App Control blocks unsigned executables on
this PC, so the packaged app cannot run here).

## Tamper resistance

- Fuses, set by electron-builder and read back from the packaged exe: RunAsNode,
  `NODE_OPTIONS` and the Node inspect flags off; embedded ASAR integrity and ASAR-only
  loading on; cookie encryption on; file-protocol privileges and the browser V8 snapshot off.
- Packaged builds: DevTools are off in every window, and the app exits at once if started
  with `--remote-debugging-port`, `--remote-debugging-pipe` or `--inspect`.

## Updating in place from 1.4.x

- Same `appId` (`com.letshyre.secure`), `productName` and per-user one-click NSIS, and the
  package name written into the build is v1's (`letshyre-secure-interview`), so the installer,
  install folder, user data and updater cache all line up with 1.4.6.
- Same feed: draft releases on `ShivajiVS/letshre-electron-app`, which 1.4.x already checks.
- The installer still stops v1's `agent.exe` first, as v1's own installer did, so a locked
  agent cannot fail the upgrade.
- The `letshyre://` scheme stays registered, so website links still open the app.
- 2.0 checks for updates at sign-in and every six hours, downloads only on the sign-in screen
  or the dashboard, never once setup has started, and installs on quit or from the dashboard's
  "Update now", relaunching itself.
- Pre-release versions (the current `2.0.0-alpha.0`) are never offered to 1.4.x installs,
  whose updater ignores pre-releases. The pilot uses direct installs; 1.4.x sees 2.0.0 only.

## Signing and notarization

`.github/workflows/release.yml` runs on a `v*` tag on Windows and macOS, tests, builds,
signs, notarizes and uploads a draft. It needs:

| Secret or variable                                         | For                                                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `RELEASE_TOKEN`                                            | contents:write on the feed repository                                               |
| `WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`                     | Windows code signing (v1's certificate if there is one, for SmartScreen reputation) |
| `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`                     | Developer ID Application certificate                                                |
| `APPLE_API_KEY_P8`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER` | notarization (App Store Connect API key)                                            |
| variables `API_BASE_URL`, `AI_DETECTION_URL`               | the production endpoints                                                            |

v1 shipped no `.icns`, so macOS builds use Electron's icon until one is added to `resources/`.

## Package size

Renderer libraries moved to dev dependencies: Vite bundles them, and electron-builder was
packing their whole folders. The archive went from 249 MB to 58 MB; main ships only axios,
zod, koffi and electron-updater.

## End-to-end test

`pnpm test:e2e` (and a Windows CI job) launches the built app with fake devices and a
recorded voice against the mock, and walks the real UI: sign in, language, security check,
permissions, voice and photo identity, role, rules, the locked interview with all four
question types, the score page and back to the dashboard. It passed twice in a row here.

## Release runbook

1. Tag `vX.Y.Z` on the commit to ship; the workflow uploads a draft.
2. Install the draft's builds on a clean machine with 1.4.6 installed, and check the update.
3. Publish the draft. For a staged rollout, add `stagingPercentage: 5` to `latest.yml` and
   `latest-mac.yml` in the release, then raise it to 25 and 100 a week apart.
4. Rollback is the backend's allowed-version list; electron-updater never downgrades.

## Not done in this phase

- The forced-update gate needs the backend's allowed-version endpoint.
- SBOM, `pnpm audit` and secret scanning in CI; antivirus pre-clearance; the accessibility
  audit and the support runbook are release gates from section 13 still open.
