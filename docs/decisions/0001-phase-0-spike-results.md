# 0001: Phase 0 spike results

Date: 2026-11-15. Verified on Windows 11 x64 only. Nothing here has been run on macOS.

## Results

| Spike                                 | Result | What we do                                                                                                               |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| React Router 8 inside electron-vite 6 | Fails  | Fallback taken, see below                                                                                                |
| Bytecode + isolated entries           | Pass   | Main and both utility processes ship as V8 bytecode; the sandboxed preload is one plain inlined file                     |
| Frames of a content-protected window  | Pass   | `capturePage()` and a `getDisplayMedia` stream of our own frame both work while the window is hidden from screen capture |
| axios on `net.fetch` through a proxy  | Pass   | Keep the fetch adapter with `env: { fetch: net.fetch }`                                                                  |
| Toolchain on TypeScript 7             | Pass   | `tsc` 7.0.2, type-aware oxlint, Vitest 5 and both builds run                                                             |

## React Router and electron-vite

React Router 8 builds through Vite's `createBuilder().buildApp()`. electron-vite 6 calls
`build()` once per process, and its renderer preset requires an `index.html` entry and sets
its own `base`. The two do not fit.

- `vite.config.ts` owns the renderer. `react-router build` writes `out/renderer/client`.
- `electron.vite.config.ts` has no renderer entry. It builds main, the utility processes and
  the preload.
- `scripts/dev.ts` starts the Vite dev server, puts its URL in `ELECTRON_RENDERER_URL`, then
  starts electron-vite, which rebuilds main and preload on change and restarts Electron.

## Bytecode needs CommonJS

electron-vite's bytecode compiler rejects ES module output. `package.json` stays
`"type": "module"` because React Router needs it, so main, utility and preload are emitted
as `.cjs`. Source files are still written as ES modules.

## Things the spikes taught us

- **`new URL("app://bundle/").origin` is `"null"` in Node.** Custom schemes have no origin
  there. Sender checks compare protocol and host (`same-origin.ts`); comparing `.origin`
  rejected our own window.
- **React Router's SPA shell boots from inline scripts.** The `app://` handler hashes them at
  startup and lists the hashes in `script-src`, so the policy needs no `'unsafe-inline'`.
- **The window's own stream sends frames only when the page changes.** A still page produces
  none. The recorder has to redraw the last frame on its own clock.
- **Do not `await app.whenReady()` at the top level of an ES module entry.** Electron fires
  `ready` after the entry module finishes loading, so it never resolves.
- **`ensureQueryData` is deprecated in TanStack Query 5.107.** The lint rule caught it. Route
  loaders use `queryClient.query(options)`.

## Windows Application Control on the dev machine

This PC enforces a reputation-based code integrity policy.

- oxlint 1.93.0 (six days old, unsigned native binary) was blocked from loading. oxlint
  1.90.0 loads, so it is pinned. Expect the same after future oxlint upgrades; wait a few
  weeks before taking a new release. CI runners are not affected.
- The unsigned packaged build runs, but Windows blocked its `vk_swiftshader.dll` (the
  software Vulkan fallback). Signed release builds are not affected.

The policy was left as it is.

## Not covered

- macOS: content protection on macOS 15+, kiosk, bytecode and the packaged build.
- The capture spike used a normal window, not the kiosk interview window.
- The proxy spike used an unauthenticated HTTP proxy on loopback. Authenticated and PAC
  proxies are untested.
- The NSIS installer and auto-update. Only the unpacked build was produced and launched.
