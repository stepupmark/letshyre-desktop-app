# 0011: Phase 5 soak

Date: 2026-11-16. A 60-minute interview on this Windows PC with the built app, the mock
backend and Chromium's fake camera and microphone, with every Phase 5 piece running:
recording and upload, the vision worker (tier B), face and detection checks every 5 seconds.
`PROCTOR_INTERVIEW_MINUTES` (ignored when packaged) stretched the interview to 65 minutes.

## Results

| Measure                                        | Result                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| Long tasks (> 50 ms) on the interview page     | none in 60 minutes                                                        |
| Long tasks on the recorder page                | one, 111 ms                                                               |
| Working set, all app processes, minute 1 → 60  | 1086 MB → 776 MB, never rising                                            |
| Largest single process at minute 60            | 156 MB                                                                    |
| JS heap at the end (interview / recorder page) | 8 MB / 10 MB                                                              |
| Chunks waiting on disk at any sampled minute   | 0                                                                         |
| Recording at the end                           | 239 chunks uploaded and completed                                         |
| Cloud checks                                   | about 22 a minute (12 scheduled, the rest from local triggers and bursts) |

The drop at about minute 35 is Windows trimming working sets; no process grew over the hour.

## Against the plan's bar

The bar is a 4 GB dual-core laptop with under 900 MB across all processes. This PC is
stronger, so this run shows no leak and a quiet UI thread, not the low-end budget. The first
half sat above 900 MB; whether a 4 GB machine trims to fit needs that machine.

## Decision

The uploader stays in main (section 12, item 7): main's queue kept the spill folder empty
the whole hour with no sign of strain.
