# 0022: Ship the main process without V8 bytecode

Date: 2026-12-23. Follows the production readiness audit (finding 1). Replaces the bytecode part of
decision 0001.

## What we chose

`bytecode` is off for the main and sentinel builds. They ship as plain bundles inside
`app.asar`, like the preload.

## Why

electron-vite compiles the code to a V8 cache and loads it with a blank placeholder as its source.
From Electron 45.7.0, V8 refuses a cache whose source differs, so the packaged app opened no window
and showed no error. Electron 45.6.0 still accepts it, and electron-vite 6.0.0, the latest release,
has no fix. Holding Electron back would mean going without Chromium's security updates.

## What it costs

Anyone who unpacks the app can read the main process. Bytecode only slowed that down. What stops a
changed app from running is still there: asar integrity, the fuses and code signing. No secret is
compiled in.

## If it comes back

Turn it on only when `scripts/check-launch.ts` passes with it on the pinned Electron.
