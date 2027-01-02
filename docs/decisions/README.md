# Decisions

One file per decision: what we chose, why, and what it costs. A decision that changes gets a new
record that supersedes the old one; old records stay as written.

| #                                                | Decision                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| [0001](./0001-phase-0-spike-results.md)          | Phase 0 spikes: React Router in Electron, bytecode, capture          |
| [0002](./0002-phase-1-platform-core.md)          | Phase 1: config baked in, ICU strings, state flow, journal           |
| [0003](./0003-phase-2-setup-flow.md)             | Phase 2: setup steps move only on evidence main collected            |
| [0004](./0004-phase-3-sentinel.md)               | Phase 3: the sentinel utility process and koffi                      |
| [0005](./0005-phase-4-interview.md)              | Phase 4: main runs the interview; violations and lockdown            |
| [0006](./0006-phase-5-face-verification.md)      | Phase 5: face verification                                           |
| [0007](./0007-phase-5-camera-checks.md)          | Phase 5: camera checks                                               |
| [0008](./0008-phase-5-recording.md)              | Phase 5: screen recording and upload                                 |
| [0009](./0009-phase-5-voice-activity.md)         | Phase 5: voice activity detection                                    |
| [0010](./0010-phase-5-vision-worker.md)          | Phase 5: vision worker and device tiers                              |
| [0011](./0011-phase-5-soak.md)                   | Phase 5: 60-minute soak                                              |
| [0012](./0012-phase-6-release.md)                | Phase 6: fuses, signing and updating from 1.4.x                      |
| [0013](./0013-web-brand-and-typeface.md)         | The web apps' brand colours and typeface; the grey canvas stays      |
| [0014](./0014-conventional-commits.md)           | Conventional Commits with process scopes                             |
| [0015](./0015-feature-layer-folders.md)          | Feature layer folders and kebab-case files, as on the web            |
| [0016](./0016-shadcn-defaults.md)                | shadcn's base-nova defaults on Base UI, CLI-owned                    |
| [0017](./0017-freeze-and-sweep-close.md)         | Freeze and sweep when closing apps, and keep them closed             |
| [0018](./0018-type-and-width-tokens.md)          | Type scale, width tokens and one loading pattern                     |
| [0019](./0019-update-publisher-pinning.md)       | Windows updates pinned to the signing publisher                      |
| [0020](./0020-interview-and-scorecard-layout.md) | Interview rail, dark code editor and one scorecard model             |
| [0021](./0021-setup-header-and-flow.md)          | No setup header: a step counter and one footer per step              |
| [0022](./0022-no-bytecode.md)                    | No V8 bytecode, which stops the app opening on Electron 45.7         |
| [0023](./0023-stage-and-type-scale.md)           | The stage, the room plan and one type scale                          |
| [0024](./0024-panels-and-setup-bar.md)           | Panels instead of the stage, and a setup bar                         |
| [0025](./0025-no-unfair-strikes.md)              | No strikes for outages, camera drops, Windows prompts or TVs         |
| [0026](./0026-no-lost-answers.md)                | Refusals, expired sign-ins and dead headsets cost nothing            |
| [0027](./0027-reconnect-inside-the-interview.md) | Losing the internet pauses, and Wi-Fi can be joined in the window    |
| [0028](./0028-close-apps-in-the-interview.md)    | Apps found during the interview are closed, and count if they stay   |
| [0029](./0029-one-absence-one-strike.md)         | A sleep is one strike, and a window slip counts on its repeat        |
| [0030](./0030-web-design-for-account-pages.md)   | The web design for the profile and scorecards                        |
| [0031](./0031-recording-starts-and-reports.md)   | A recording that fails restarts, is logged, and is kept until joined |
| [0032](./0032-unsent-take-in-auto-submit.md)     | An unsent voice answer goes inside the auto-submit                   |
| [0033](./0033-waiting-on-the-same-page.md)       | The wait for the next question stays on the same page                |
| [0034](./0034-setup-rows-and-rules.md)           | One row for setup, and rules by consequence                          |
