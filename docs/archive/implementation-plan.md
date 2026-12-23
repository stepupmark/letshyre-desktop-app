# Proctor Desktop v2: implementation plan

Status: plan only, nothing scaffolded yet. Written 2026-11-15 from a read-only review of
`letshre-electron-app` (v1.4.6, Electron 43, vanilla JS, Python agent) and
`letshyre-interview` (React 19 SPA, Vite 8). Both stay untouched; everything below lands in
`proctor-desktop-v2/`.

## 1. Decisions

| Area            | Decision                                                                                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework       | Stay on Electron (45). Do not migrate to Tauri or native.                                                                                                                                     |
| Codebase        | One repo, one package, one renderer bundle. The interview is bundled in the app, not loaded from a deployed site.                                                                             |
| Build           | electron-vite 6 for main, preload and utility processes; electron-builder 26 for NSIS (Windows) and DMG + ZIP (macOS).                                                                        |
| UI              | React 19, React Router 8 framework mode with `ssr: false` and file-based routes, TypeScript strict, Tailwind 4, shadcn/ui, lucide-react.                                                      |
| State           | Main process owns the session state machine. Zustand mirrors it in the renderer and holds UI state. TanStack Query holds server state. zod validates every boundary.                          |
| Native layer    | Rust addon (napi-rs) loaded inside an Electron UtilityProcess ("sentinel"). Replaces `agent.py` and the `tasklist`/`ps` shell-outs.                                                           |
| Vision          | Same authority split as today: cloud `/detect` and `continuous-verify` decide, on-device MediaPipe only triggers. All capture, encoding and inference move into one worker with device tiers. |
| Voice           | Backend stays the authority (`voice_compare`). The device runs a small voice-activity detector only. No embeddings on the client.                                                             |
| Recording       | Content protection on. A hidden recorder window composites the screen capture with the interview window's own frames into one stream. Encryption and upload run in a second UtilityProcess.   |
| HTTP            | axios 1.x everywhere a request is made: main (API client, tokens), uploader utility (chunks), vision worker (AI service). TanStack Query v5 on top, current patterns only (section 7).        |
| Language        | TypeScript 7, strict. React Router's typegen accepts it. typescript-eslint does not (its peer range stops below 6.1), which is why the linter is oxlint.                                      |
| Tooling         | pnpm 10, oxlint with type-aware rules (tsgolint, built on TypeScript 7) + Prettier, Vitest 5, Playwright (Electron), `cargo test`.                                                            |
| Deprecated APIs | None, enforced in CI by oxlint's type-aware `typescript/no-deprecated` as an error, not by review (section 7).                                                                                |

### Why Electron stays

- **Tauri 2** renders with WebView2 on Windows and WKWebView on macOS. The proctoring stack depends on Chromium behaviour that differs between them: MediaRecorder codecs, screen capture, keyboard lock, WASM threads and GPU delegates for MediaPipe. Every one of those would need a per-OS path and a per-OS test matrix. WKWebView has no dependable screen-capture route at all, so recording would move to native code.
- **Native (Swift + WinUI, or Qt)** means two UI codebases, which is the problem this project exists to remove.
- **The lag is not Electron's.** In v1 the face watch, frame encoding, the React tree and network calls share the renderer's main thread, the process scan spawns `tasklist` every 2 to 5 seconds, and the Python agent is a PyInstaller binary that unpacks on every start. Fixing where work runs fixes the lag; changing the shell does not.
- **35 main-process modules port almost directly.** `lockdownGuard`, `flowGuard`, `processKiller`, `pendingUploads`, `backendOutbox` and the rest encode production lessons (see `docs/decisions/` in the old repo). A framework switch throws that away.

Cost accepted: roughly 110 MB installed and 250 to 350 MB of RAM at idle. Mitigated with one window at a time, lazy routes and models loaded only when the interview starts.

### Corrections to the brief

1. **`setContentProtection(true)` does not black out other apps' overlays.** It hides _our_ window from capture by others (remote helpers, screenshot-reading AI tools). Overlays are found by enumerating windows in the sentinel, which is a separate mechanism (section 5). On macOS 15 and later, ScreenCaptureKit-based capture is reported not to honour it, so treat it as defence in depth and verify on a real Mac.
2. **Kiosk mode alone does not hold Windows.** Win, Alt+Tab, Alt+Esc and Ctrl+Shift+Esc need a low-level keyboard hook; v1 already learned this. The hook moves from Python into the Rust addon.
3. **V8 bytecode covers main and utility code only.** electron-vite's bytecode loader needs Node `require`, which a sandboxed preload does not have. Keeping `sandbox: true` matters more than obscuring a 100-line typed bridge, so the preload ships as plain JS. Bytecode is obfuscation, not a security control: no secret may live in the client.
4. **Zustand does not hold tokens or voice embeddings.** Tokens stay in the main process (OS keystore), as in v1. With cloud voice matching there is no embedding on the client; the store holds enrollment status only.
5. **macOS auto-update needs a ZIP target.** v1 builds DMG only, which electron-updater cannot update from. v2 builds DMG + ZIP, arm64 and x64.

### What changes for the product

- **Enforcement moves from the site into the app.** v1's rule "the site owns enforcement" existed because the site could be redeployed without an app release. In v2 the policy code ships in the app, so thresholds become remote config fetched at interview start (same pattern as the existing blocklist-policy endpoint, built-in defaults when absent). Needs one small backend endpoint; without it, tuning a threshold needs an app release.
- **The cross-origin contract disappears.** `interview-contract.json`, the ack/redelivery protocol, `ipcScope`'s two trust zones, the sessionStorage injection and the user-agent version gate all existed to bridge two codebases. One origin (`app://`) replaces them.
- **The deployed site is not touched.** If candidates may still take interviews in a plain browser, it keeps running as is.

## 2. Process model

```
┌──────────────────────── MAIN (orchestrator, no heavy work) ───────────────────────┐
│ session + proctoring state · event journal · auth · typed IPC · windows · updater │
└───┬───────────────┬──────────────────┬──────────────────────┬─────────────────────┘
    │ preload        │ preload          │ MessagePort          │ MessagePort
┌───▼──────────┐ ┌───▼──────────────┐ ┌─▼──────────────────┐ ┌─▼───────────────────┐
│ RENDERER app │ │ RENDERER recorder│ │ UTILITY sentinel   │ │ UTILITY uploader    │
│ React routes │ │ hidden window    │ │ Rust addon:        │ │ AES-256-GCM spill   │
│ view of state│ │ capture+composite│ │ processes, windows,│ │ chunk upload, retry │
│  ├ vision    │ │ MediaRecorder    │ │ displays, kbd hook,│ │ resume on launch    │
│  │  worker   │ └────────┬─────────┘ │ focus, kill        │ └─────────▲───────────┘
│  └ VAD worker│          └───────────┴── chunks, zero-copy ───────────┘
└──────────────┘
```

| Work                               | v1                                                            | v2                                                  |
| ---------------------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| Process and window scans           | main, spawning `tasklist` / `ps` + Python                     | sentinel, native API calls                          |
| Keyboard hook, focus watch         | Python agent, 250 ms polling                                  | Rust thread with its own message loop, event-driven |
| Face and phone watch               | renderer main thread + one worker                             | one vision worker                                   |
| JPEG encoding of frames            | renderer main thread                                          | vision worker (`OffscreenCanvas`)                   |
| Recording encode                   | hidden window                                                 | hidden window (unchanged), plus compositing         |
| Chunk encryption and upload        | main                                                          | uploader utility, fed directly from the recorder    |
| Strike policy and proctoring state | renderer hooks (`useProctoringSystem`, `useViolationMonitor`) | pure reducer run by main (section 12)               |
| UI thread                          | everything above plus React                                   | React only                                          |

## 3. Project structure and conventions

### Layout

```
proctor-desktop-v2/
├── electron.vite.config.ts        # main, preload, utility builds (bytecode on main + utility)
├── vite.config.ts                 # renderer: React Router + Tailwind (dev server and build)
├── react-router.config.ts         # ssr: false, appDirectory: src/renderer/app
├── electron-builder.yml           # nsis, dmg + zip, fuses, publish
├── .oxlintrc.json · .prettierrc · tsconfig.base.json · tsconfig.json (node side) · src/renderer/tsconfig.json · vitest.config.ts · playwright.config.ts
├── docs/                          # this plan, decisions/ (one file per decision), where-is-it.md
├── native/                        # Rust crate "proctor-native" (napi-rs), snake_case files
│   └── src/{lib.rs, win/, mac/, common/}
├── resources/                     # app-icon.icns, entitlements.mac.plist, models/, wasm/
├── src/
│   ├── shared/                    # imported by every process; no Node or DOM APIs
│   │   ├── ipc/                   # contract.ts, events.ts, result.ts
│   │   ├── session/               # session-machine.ts (pure reducer), session-steps.ts
│   │   ├── policy/                # strike-policy.ts, violation-stabilizer.ts, incident-tracker.ts, violation-codes.ts
│   │   ├── blocklist/             # app-list.ts, blocklist-policy.ts
│   │   └── config/                # constants.ts, remote-config.schema.ts
│   ├── main/                      # one folder per domain, each with an index.ts
│   │   ├── main.ts · app-lifecycle.ts
│   │   ├── ipc/                   # ipc-router.ts, handlers/auth.handlers.ts, handlers/session.handlers.ts, ...
│   │   ├── session/               # session-store.ts, flow-guard.ts
│   │   ├── windows/               # setup-window.ts, interview-window.ts, lockdown-guard.ts, display-shields.ts
│   │   ├── lockdown/              # os-lockdown.ts, start-watchdog.ts, restore-journal.ts
│   │   ├── detection/             # detection-engine.ts (tick + sendViolation), preflight-verdict.ts
│   │   ├── auth/                  # auth-manager.ts, token-vault.ts
│   │   ├── api/                   # backend-client.ts (axios), backend-outbox.ts, interview.api.ts, ...
│   │   ├── recording/             # recorder-controller.ts, adaptive-bitrate.ts
│   │   ├── security/              # app-protocol.ts, csp.ts, permissions.ts
│   │   └── platform/              # updater.ts, logger.ts, locale.ts, power.ts
│   ├── preload/                   # app.preload.ts, recorder.preload.ts
│   ├── utility/
│   │   ├── sentinel/              # sentinel.ts, process-scanner.ts, window-scanner.ts, process-killer.ts, native-binding.ts
│   │   └── uploader/              # uploader.ts, spill-store.ts, upload-pipeline.ts
│   ├── recorder/                  # hidden window: index.html, recorder.ts, capture.ts, composite.ts
│   └── renderer/app/
│       ├── root.tsx · routes.ts · app.css
│       ├── routes/                # thin route modules; file names follow React Router's convention
│       ├── features/              # all product code, one folder per feature (anatomy below)
│       │   ├── auth/ · dashboard/ · session/ · preflight/ · permissions/ · identity/
│       │   └── role-selection/ · interview/ · proctoring/ · voice/ · support/ · updates/
│       ├── components/
│       │   ├── ui/                # shadcn, generated: button.tsx, dialog.tsx
│       │   └── layout/ · feedback/    # shared composites: AppHeader.tsx, ErrorBoundary.tsx
│       ├── providers/             # QueryProvider.tsx, I18nProvider.tsx, AppProviders.tsx
│       ├── hooks/                 # shared only: useIpcEvent.ts, useNow.ts, useOnlineStatus.ts
│       ├── lib/                   # ipc-client.ts, query-client.ts, media-hub.ts, cn.ts
│       ├── i18n/                  # i18n.ts, languages.ts, locales/<lang>/<namespace>.json
│       ├── assets/                # company-logo.svg, camera-off.svg
│       └── types/                 # global.d.ts (window.api), env.d.ts
└── tests/                         # e2e/ (Playwright), fixtures/ carried over from both repos
```

Routes (file-based): `login`, `dashboard`, `setup/language`, `setup/security`,
`setup/permissions`, `setup/identity`, `setup/role`, `setup/rules`, `interview`,
`interview/result`. A `setup` layout route shows the step indicator and the security-guard
modal; an `interview` layout route mounts the proctoring providers. A route module holds a
`clientLoader`, a guard and one screen component imported from a feature, nothing else.

### Anatomy of a feature

```
features/interview/
├── index.ts                          # public API: the only file other code may import
├── api/
│   └── interview.api.ts              # the calls (window.api or axios); returns zod-parsed types
├── queries/
│   └── interview.queries.ts          # key factory + queryOptions()
├── mutations/
│   └── interview.mutations.ts        # mutationOptions()
├── hooks/
│   ├── useInterviewSession.ts        # behaviour and state
│   └── useCountdown.ts
├── components/
│   ├── InterviewScreen.tsx           # what the route renders
│   ├── QuestionShell.tsx
│   └── questions/McqQuestion.tsx
├── stores/
│   └── interview.store.ts            # Zustand slice, only if the feature has client state
├── schemas/
│   └── interview.schema.ts           # zod schemas and the types inferred from them
├── lib/
│   └── answer-draft.ts               # pure functions, no React
├── workers/                          # only where needed, e.g. proctoring/workers/vision.worker.ts
├── constants.ts · types.ts
└── answer-draft.test.ts              # tests sit beside the file they test
```

A folder is created when the feature has something to put in it, not up front. Queries and
mutations are options factories, so the same definition serves a hook, a route loader and a
`queryClient` call:

```ts
// features/interview/queries/interview.queries.ts
export const interviewKeys = {
  all: ["interview"] as const,
  session: (id: string) => [...interviewKeys.all, "session", id] as const,
};

export const interviewSessionQuery = (id: string) =>
  queryOptions({
    queryKey: interviewKeys.session(id),
    queryFn: ({ signal }) => getInterviewSession(id, { signal }),
  });

// features/interview/mutations/interview.mutations.ts
export const submitAnswerMutation = () =>
  mutationOptions({
    mutationKey: [...interviewKeys.all, "submit-answer"],
    mutationFn: submitAnswer,
  });
```

### Dependency rules

```
routes → features → components · providers · hooks · lib → src/shared
```

- Imports only point right. `shared` never imports from a process; `lib` never imports a feature.
- A feature is imported only through its `index.ts` (`@/features/interview`), never by a deep path. That file is the one barrel per feature; there are no barrels inside it, which keeps cycles and slow hot reloads out.
- Two features that need the same code do not import each other's internals: the code moves down to `components`, `hooks`, `lib` or `src/shared`. Composition of features happens in routes.
- The renderer cannot import `src/main`, `src/utility` or Node modules. Separate TypeScript projects (`tsconfig.node.json`, `tsconfig.web.json`) make that a compile error, and oxlint's `no-restricted-imports` patterns enforce the feature rules.
- Aliases: `@/` is `src/renderer/app`, `@shared/` is `src/shared`, `@main/` is `src/main`.

### Naming

| What                            | Convention                                         | Example                                                                                                                                                   |
| ------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React component files           | PascalCase, same name as the component             | `UserProfile.tsx`                                                                                                                                         |
| Providers and context           | PascalCase                                         | `QueryProvider.tsx`                                                                                                                                       |
| Hooks                           | camelCase with `use` prefix, same name as the hook | `useCameraCheck.ts`                                                                                                                                       |
| Folders                         | kebab-case                                         | `role-selection/`                                                                                                                                         |
| Assets                          | kebab-case                                         | `company-logo.svg`                                                                                                                                        |
| Other TypeScript modules        | kebab-case                                         | `strike-policy.ts`, `media-hub.ts`                                                                                                                        |
| Modules with a role             | `name.role.ts`                                     | `interview.api.ts`, `interview.queries.ts`, `interview.mutations.ts`, `interview.schema.ts`, `interview.store.ts`, `vision.worker.ts`, `auth.handlers.ts` |
| Tests                           | subject name + `.test`                             | `strike-policy.test.ts`, `QuestionShell.test.tsx`                                                                                                         |
| shadcn files in `components/ui` | as the CLI generates them (kebab-case)             | `button.tsx`                                                                                                                                              |
| Route files                     | React Router's file convention                     | `setup.security.tsx`                                                                                                                                      |
| Rust files                      | snake_case                                         | `window_scan.rs`                                                                                                                                          |
| Components, types               | PascalCase                                         | `QuestionShell`, `SessionSnapshot`, `QuestionShellProps`                                                                                                  |
| Functions, variables            | camelCase                                          | `raiseViolation`                                                                                                                                          |
| zod schemas                     | camelCase + `Schema`; the type drops the suffix    | `loginInputSchema` → `LoginInput`                                                                                                                         |
| Constants                       | SCREAMING_SNAKE_CASE                               | `DETECTION_INTERVAL_MS`                                                                                                                                   |
| Booleans                        | `is`, `has`, `can`, `should` prefix                | `isLocked`                                                                                                                                                |
| Event props and handlers        | `onX` for the prop, `handleX` for the function     | `onSubmit`, `handleSubmit`                                                                                                                                |
| Stores                          | `useXStore`                                        | `useSessionStore`                                                                                                                                         |
| Query and mutation factories    | `xQuery`, `xMutation`, keys in `xKeys`             | `interviewSessionQuery`                                                                                                                                   |
| IPC channels                    | `domain.action`; events in the past tense          | `session.advance`, `session.changed`                                                                                                                      |
| i18n keys                       | namespace per feature, camelCase keys              | `interview:timer.expired`                                                                                                                                 |

Your list had component file names under both PascalCase and kebab-case. This plan uses
PascalCase for component files, matching your `UserProfile.tsx` example. The one exception
is `components/ui`, which keeps the kebab-case names the shadcn CLI generates so that
`shadcn add` and `shadcn diff` keep working.

### Working conventions

TypeScript

- Named exports only. Default exports only where a tool requires one (route modules, config files).
- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`. No `any`, no non-null `!`.
- No `as` casts on external data. Anything from the network, IPC, storage or a worker is parsed with zod at the boundary, and the type is inferred from the schema, never written twice.
- `as const` objects and union types instead of `enum`. Violation codes and termination reasons are stable codes, never free text, because they drive both copy and policy.

React

- Components render, hooks own behaviour, the `api` layer owns the network. No component calls axios or `window.api` directly. This is the old site's layering rule, kept.
- One component per file. Props typed as `XProps`. No prop drilling past two levels: lift to the feature's store or a context.
- `useEffect` only to synchronise with something outside React. Derived values are computed during render; server data lives in TanStack Query, not in `useState`.
- Camera, microphone and screen streams are owned outside React (`media-hub.ts`). Whatever opens a stream, worker, timer or listener is the thing that closes it, and each has a test for cleanup.

State

- Zustand selectors return the smallest value needed; `useShallow` for objects. Actions live in the store, not in components. Nothing subscribes to a whole store.
- One source of truth per fact: session step in main, server data in the query cache, UI state in stores. Nothing is copied between them.

IPC and errors

- Handlers return `{ ok: true, data } | { ok: false, error: { code } }` instead of throwing, because Electron flattens errors that cross IPC. `ipc-client.ts` turns a failure back into a typed `AppError` for TanStack Query.
- Configuration is read in one module per process and validated with zod at startup. Nothing else touches `process.env` or `import.meta.env`.

Styling, accessibility, i18n

- Design tokens in `@theme`; `cn()` for class merging; `cva` for variants; class order by `prettier-plugin-tailwindcss`.
- Logical utilities (`ms-`, `me-`, `ps-`, `text-start`) rather than left and right ones, because Arabic and Urdu are among the 19 locales.
- No user-facing string outside a locale file. Interactive elements come from Radix primitives, and every flow is usable from the keyboard.

Testing

- Unit tests beside the code, weighted (as today) toward logic that can end someone's interview: the session machine, auto-submit triggers, strike counting, stabilisation.
- Pure logic lives in `lib/` or `src/shared` so it tests without React or Electron. End-to-end tests drive the packaged app with Playwright.

Process

- Conventional Commits, checked by a commit hook; lint, typecheck and affected tests run before push (lefthook).
- A decision that reverses an obvious alternative gets a short file in `docs/decisions/`, as both existing repos already do. `docs/where-is-it.md` maps "I need to change X" to a file.
- Comments say why, not what.

## 4. IPC and state

**One contract, three consumers.** `src/shared/ipc/contract.ts` declares every channel once:

```ts
export const contract = {
  "auth.login": { input: loginInputSchema, output: loginResultSchema },
  "session.advance": { input: advanceInputSchema, output: sessionSnapshotSchema },
  "preflight.run": { input: z.void(), output: preflightVerdictSchema },
  "apps.close": { input: closeAppInputSchema, output: closeOutcomeSchema },
  "interview.answer": { input: answerInputSchema, output: nextQuestionSchema },
} as const;
export const events = {
  "session.changed": sessionSnapshotSchema,
  "violation.raised": violationSchema,
  "guard.state": guardStateSchema,
} as const;
```

- **Main** registers handlers through `ipc-router.ts`, which parses the input with zod, checks the sender frame is `app://` and the top frame, and rejects anything else. No handler is reachable without a schema.
- **Preload** builds `window.api` from the same object, so the renderer gets `api.auth.login(input): Promise<LoginResult>` with inferred types and never sees `ipcRenderer`.
- **Renderer** calls `window.api` from TanStack Query functions and subscribes to events through one `useIpcEvent` hook.
- **High-volume data never uses IPC channels.** Recording chunks go recorder → uploader over a `MessagePort` with transferred `ArrayBuffer`s. Sentinel findings go sentinel → main over the utility's parent port.

**State ownership**

| State                                                                                                                                | Owner                                                          | How the renderer sees it                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Session step (`idle → authenticated → security → permissions → identity → role → rules → locked → interviewing → submitting → done`) | main, pure reducer in `shared/session/session-machine.ts`      | `session.changed` event mirrored into a Zustand slice; route `clientLoader`s redirect on mismatch |
| Tokens                                                                                                                               | main, OS keystore                                              | never                                                                                             |
| Verified camera and microphone device IDs, baseline photo reference, voice enrollment status                                         | Zustand (`devices`, `identity`), persisted to `sessionStorage` | direct                                                                                            |
| Strikes, incidents, held violations                                                                                                  | main, pure reducer in `shared/policy/` (section 12)            | `proctoring.changed` event mirrored into a Zustand slice                                          |
| Profile, roles, questions, scores                                                                                                    | TanStack Query                                                 | direct                                                                                            |
| Proctoring log                                                                                                                       | main, derived from the event journal (section 12)              | read-only                                                                                         |

Every forward step is requested by the renderer and decided by main, which re-runs the door
check first. That keeps v1's rule that the page only shows state and main is the authority.
**HTTP with axios.** Three axios instances, one per place a request is made:

| Instance      | Process          | Notes                                                                                                                                                                                                                                       |
| ------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend`     | main             | Request interceptor attaches the bearer token and `Accept-Language`; response interceptor does the single-flight 401 refresh and replay, ported from the site's `clients/backend.js`. Responses are parsed with zod before they leave main. |
| `upload`      | uploader utility | Chunk uploads with `onUploadProgress` feeding the adaptive bitrate. Gets a short-lived access token from main over its port.                                                                                                                |
| `aiDetection` | vision worker    | No token (the AI service refuses the preflight a bearer header causes). Frames never cross IPC.                                                                                                                                             |

All three use axios's fetch adapter. In main and the uploader it is given Electron's
`net.fetch` as the custom fetch, so requests go through Chromium's network stack and pick up
the system proxy and OS certificate store, which Node's own HTTP stack ignores. That matters
on college and corporate networks. Cancellation uses `AbortSignal` only: TanStack Query's
`signal` is forwarded over IPC as a cancel message, and main aborts the axios request.

## 5. Lockdown and anti-cheat engine

Five layers. Each covers what the one before cannot.

**Layer 1: the interview window.** A dedicated `BrowserWindow` created already locked
(frameless, kiosk, fullscreen, always-on-top at `screen-saver` level, not minimizable,
movable or resizable; simple fullscreen and visible on all Spaces on macOS), with
`setContentProtection(true)`. Same renderer bundle as the setup window, different route.
`lockdownGuard` re-applies the lock on drift with a 1 s watchdog. This keeps v1's decision
to build the window locked rather than lock a normal one at runtime.

**Layer 2: displays.** Black always-on-top shields on every other display, rebuilt when
displays change. Physical monitor count comes from the addon (`QueryDisplayConfig` /
`CGGetOnlineDisplayList` + mirror set), which catches Duplicate mode.

**Layer 3: the sentinel (UtilityProcess + Rust addon).**

| Capability                                   | Windows                                                                                                        | macOS                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Process snapshot, 500 ms start watcher       | `CreateToolhelp32Snapshot`, snapshot diff                                                                      | `proc_listallpids`, `NSWorkspace` launch notifications                              |
| Renamed binaries                             | version-info `OriginalFilename` + Authenticode signer                                                          | bundle ID + code-signing team ID                                                    |
| Stealth overlays                             | `EnumWindows`: layered + transparent + topmost, and windows excluded from capture (`GetWindowDisplayAffinity`) | `CGWindowListCopyWindowInfo`: layer above normal, sharing state none                |
| System keys                                  | `WH_KEYBOARD_LL` on its own thread: Win, Alt+Tab, Alt+Esc, Ctrl+Esc, Ctrl+Shift+Esc                            | kiosk presentation options (process switching, force quit, Dock, menu bar disabled) |
| Focus loss                                   | `SetWinEventHook(EVENT_SYSTEM_FOREGROUND)`                                                                     | `NSWorkspace` activation notifications, `app.focus({ steal: true })`                |
| Virtual desktops, taskbar, touchpad gestures | `IVirtualDesktopManager`, taskbar hide, gesture registry values, each with a restore journal                   | Spaces handled by layer 1                                                           |
| Remote session, VM                           | `SM_REMOTESESSION`, CPUID hypervisor bit, SMBIOS strings                                                       | `CGSession` dictionary, `sysctl` hypervisor flag                                    |
| Virtual cameras and audio                    | device enumeration against the v1 keyword lists                                                                | `AVCaptureDevice` / CoreAudio device lists                                          |
| Closing blocked apps                         | PID-accurate `TerminateProcess`, children first, services through the SCM                                      | per-PID `kill`, admin dialog for elevation                                          |

The sentinel is supervised: main restarts it with backoff, and silence beyond the grace
period is itself a violation (`agent_unreachable`), exactly as v1 treats the Python agent.
Anything the sentinel changes on the machine (taskbar, touchpad, hook) is journalled before
the change and restored on release, on pipe close and on next launch.

**Layer 4: one detection engine in main.** Ported from `systemChecks.js` with its rules
intact: a single `runDetectionTick` (immediately at lock, then every 5 s, plus an immediate
tick on a process start or display change), a single `sendViolation` choke point with
cooldown and escalation, and fail-closed results (a check that errors or times out is
`indeterminate`, never clean; three in a row escalate).

**Layer 5: tamper resistance.** Electron fuses (`RunAsNode` off, `NODE_OPTIONS` and inspect
arguments off, ASAR integrity on, load only from ASAR), DevTools unavailable in production,
launch refused with remote-debugging switches, strict CSP on `app://`, navigation and
`window.open` denied, permission handler allowing media only.

**What no user-mode app can block:** Ctrl+Alt+Del, Win+L, UAC prompts, the power button, a
second device out of camera view, an HDMI capture card or splitter, and kernel-level tools.
The plan detects and records what these leave behind (focus loss, session lock, camera
evidence); it does not claim to prevent them.

## 6. Recording, vision and voice

### Screen recording

1. The hidden recorder window calls the standard `getDisplayMedia()` twice. Main's
   `setDisplayMediaRequestHandler` answers the first with the screen source and the second
   with the interview window's main frame; the microphone comes from `getUserMedia()`. The
   legacy `chromeMediaSource` constraints v1 relies on are not used.
2. Both are drawn side by side onto one 1920×540 canvas (960×540 each, about the same pixel
   count as 720p) at 4 to 8 fps depending on the device tier, and `canvas.captureStream()`
   feeds a single `MediaRecorder`. The recorder window is its own process with background
   throttling off, so compositing never touches the UI.
3. Codec is chosen per device: hardware H.264 when `mediaCapabilities` reports it as
   power-efficient, otherwise VP8. The container stays whatever the backend merges today.
4. One-second chunks are transferred to the uploader utility, which encrypts each
   (AES-256-GCM, key sealed by the OS keystore), writes it to disk, uploads two in parallel
   with retry, and deletes it only after the backend confirms. Disk is the queue, so memory
   stays flat for any interview length. Upload lag steps the bitrate down (1 Mbps → 750 →
   500 kbps), as in v1.
5. Recording failure never blocks the interview; it is logged and reported.

### Vision

- `media-hub.ts` owns one camera stream for the whole app, opened with the device ID verified
  at the permissions step. The preview, the identity capture and the worker all use it.
- The vision worker receives transferred `ImageBitmap`s and does everything else: BlazeFace
  face count, EfficientDet-Lite0 phone watch, JPEG encoding, and the calls to `/detect` and
  `continuous-verify`. It posts back compact verdicts.
- The policy modules (`strikePolicy`, `violationStabilizer`, `incidentTracker`,
  `baselineTracker`) are ported unchanged with their tests, so every threshold and the
  regression fixture from the old site still apply. They run in main, fed by the worker's
  verdicts over a `MessagePort`; the renderer's UI thread does no proctoring work. The old
  hook-level tests (`useProctoringSystem`, `useViolationMonitor`) are rewritten against the
  engine, since those hooks no longer exist.
- **Device tiers.** The security check runs a two-second benchmark (inference time, core
  count, memory, GPU or software adapter) and picks a tier:

  | Tier | Face watch | Phone watch      | Recording | Delegate   |
  | ---- | ---------- | ---------------- | --------- | ---------- |
  | A    | 300 ms     | 1 s              | 8 fps     | GPU        |
  | B    | 500 ms     | 2 s              | 5 fps     | GPU or CPU |
  | C    | 1 s        | off (cloud only) | 4 fps     | CPU        |

  A runtime governor steps down a tier when inference or event-loop lag exceeds budget. The
  5 s cloud loop is never slowed by tiering, so low-end devices lose trigger speed, not
  coverage.

- Detected conditions are the ones the backend already returns: no person, several people,
  a different person, phone, laptop, and TV or monitor (shadowed by default, as today).

### Voice

- Enrollment at the identity step, answers during voice questions, both recorded with
  `MediaRecorder` (Opus) as today and sent to the backend, which stays the authority.
- A Silero VAD model (about 2 MB, ONNX Runtime Web, single-threaded WASM) runs in a worker
  fed by an `AudioWorklet`. It rejects empty answers before upload, marks speech bounds, and
  drives the live level meter.
- v1 calls two enrollment endpoints (`voice_sample` from the app, `voice_enroll` from the
  site). v2 calls them from one step; which one is authoritative is a question for the
  backend team.

## 7. API standards: nothing deprecated

**Enforcement.** oxlint's `typescript/no-deprecated` runs type-aware over every process and
fails CI on any symbol marked `@deprecated` by its library, so the rule covers Electron,
React, axios, zod and the DOM typings without a hand-kept list. oxlint's built-in React
rules (`rules-of-hooks`, `exhaustive-deps`) run beside it. Peer-dependency and runtime
deprecation warnings fail the build as well (`pnpm install --strict-peer-dependencies`,
Electron started with `--throw-deprecation` in e2e).

The cost of TypeScript 7: it has no JavaScript compiler API, so ESLint plugins that need
`@typescript-eslint/parser` cannot run. The one this project would have used is
`@tanstack/eslint-plugin-query`. Phase 0 checks whether it loads through oxlint's
ESLint-plugin compatibility; if it does not, the Query conventions below are held by the
options-factory structure and review rather than by lint.

**TanStack Query v5**

| Use                                                                                                            | Not                                                                       |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `queryOptions()` / `mutationOptions()` factories per feature, shared by hooks, loaders and `queryClient` calls | thin `useXxxQuery` wrapper files (what the site's `mutations/` folder is) |
| Single object argument everywhere                                                                              | positional `useQuery(key, fn, options)`                                   |
| `isPending` / `status === "pending"`; `isLoading` only for "first fetch in flight"                             | `isInitialLoading`                                                        |
| `gcTime`                                                                                                       | `cacheTime`                                                               |
| `placeholderData: keepPreviousData`                                                                            | `keepPreviousData: true`                                                  |
| `throwOnError`                                                                                                 | `useErrorBoundary`                                                        |
| `useSuspenseQuery`                                                                                             | `suspense: true`                                                          |
| Effects from data in components or `mutate` callbacks; global handling on `QueryCache` / `MutationCache`       | `onSuccess` / `onError` / `onSettled` on `useQuery`                       |
| `skipToken` for conditional queries                                                                            | `enabled: !!x` with a non-null assertion inside `queryFn`                 |
| `useMutationState` to read in-flight mutations elsewhere                                                       | prop-drilled mutation objects                                             |
| `queryClient.query(options)` in route `clientLoader`s (`ensureQueryData` is deprecated since 5.107)            | fetching in `useEffect`                                                   |
| `signal` from the query function passed through to axios                                                       | uncancellable requests                                                    |
| One `QueryClient` created at module scope with explicit `staleTime`, `retry`, `networkMode`                    | a client created inside a component                                       |

**Everything else**

| Library             | Use                                                                                                                                                                                                                               | Not                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Electron            | `protocol.handle`, `setWindowOpenHandler`, `render-process-gone` / `child-process-gone`, `webContents.navigationHistory`, `utilityProcess`, `webUtils.getPathForFile`, `@electron/fuses`, `contextBridge` with explicit functions | `registerFileProtocol`, `new-window`, `crashed` events, `webContents.goBack()`, `child_process.fork`, `File.path`, `remote`, `sendSync`, `BrowserView` |
| Web platform        | `mediaDevices.getUserMedia` / `getDisplayMedia`, `AudioWorklet`, `event.key` / `event.code`, `pagehide`, Clipboard API                                                                                                            | `chromeMediaSource` constraints, `ScriptProcessorNode`, `keyCode`, `unload`, `document.execCommand`                                                    |
| Node                | `node:` imports, `fs/promises`, `new URL()`, `createCipheriv`, `Buffer.from`                                                                                                                                                      | `url.parse`, `fs.exists`, `createCipher`, `new Buffer()`                                                                                               |
| React 19            | `ref` as a prop, `<Context value>`, `use()`, `useActionState`, `createRoot`                                                                                                                                                       | `forwardRef`, `<Context.Provider>`, `defaultProps`, `propTypes`                                                                                        |
| React Router 8      | `react-router` package, generated `Route.*` types, `clientLoader` / `clientAction`, `data()`                                                                                                                                      | `react-router-dom`, `json()` / `defer()`, hand-written loader types                                                                                    |
| axios               | `AbortSignal`, `axios.isAxiosError`, `AxiosHeaders`, fetch adapter                                                                                                                                                                | `CancelToken`, `axios.all` / `spread`                                                                                                                  |
| zod 4               | `z.email()` / `z.url()` / `z.uuid()`, `error` option, `z.strictObject`, `.extend()`, `z.treeifyError`                                                                                                                             | `z.string().email()`, `message` / `errorMap`, `.strict()`, `.merge()`, `.format()` / `.flatten()`                                                      |
| Zustand 5           | named `create`, `useShallow`, `persist` + `createJSONStorage`                                                                                                                                                                     | default import, equality function as second hook argument                                                                                              |
| Tailwind 4 / shadcn | CSS-first `@theme`, `@tailwindcss/vite`, `bg-black/50`, `tw-animate-css`, unified `radix-ui` package, sonner                                                                                                                      | `tailwind.config.js`, `@tailwind` directives, `bg-opacity-*`, `tailwindcss-animate`, the toast component                                               |
| electron-builder 26 | built-in `mac.notarize`, `win.signtoolOptions` or `azureSignOptions`                                                                                                                                                              | `electron-notarize` in an `afterSign` hook, top-level `certificateFile`                                                                                |

React Router 8 is newer than the two existing codebases (the site is on 7). Its changelog is
read during scaffolding and the lint rule is the backstop for anything this table misses.

## 8. Add-ons

Included in the plan, because each closes a gap the core requirements leave open:

| Add-on                       | What it does                                                                                                                                                                                                                                                      | Phase |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Sleep and lock awareness     | `powerSaveBlocker` keeps the display awake for the interview. `powerMonitor` reports `lock-screen`, `suspend` and `resume`, which is the only evidence available for Win+L and lid-close, neither of which can be blocked.                                        | 3     |
| Readiness checks             | The security check also verifies upload bandwidth, free disk space for the recording spill, and power state (on battery below 20% is a warning). Catches the failures that otherwise surface mid-interview.                                                       | 2     |
| Tamper-proof timer           | The countdown runs on server time (offset taken at start) plus the monotonic clock, so changing the system clock cannot extend an interview.                                                                                                                      | 4     |
| Hash-chained proctoring log  | Each log entry carries the hash of the one before it, keyed with a per-session secret from the backend, so a removed or edited entry is detectable server-side.                                                                                                   | 4     |
| Clipboard hygiene            | Clipboard cleared when the lockdown starts and again on release, so nothing prepared beforehand can be pasted in and no question text leaves afterwards.                                                                                                          | 3     |
| Mid-interview device changes | `devicechange` events: a camera or microphone swapped or added after verification is logged and re-verified against the stored device IDs.                                                                                                                        | 5     |
| Background-speech watch      | The VAD is already running, so speech detected while no voice answer is being recorded is logged. Shadow mode only until measured, per v1's rule on false strikes.                                                                                                | 5     |
| Forced-update gate           | The backend's minimum version is checked before an interview can start; updates never install during one. Replaces the user-agent version gate.                                                                                                                   | 6     |
| Biometric consent            | An explicit, timestamped consent screen for face, voice and screen recording before the identity step, stored with the session. Biometric data is regulated in many jurisdictions (GDPR, India's DPDP Act, several US states), so the wording needs your counsel. | 2     |
| Dev mock mode                | MSW handlers for the API plus a fake sentinel, so UI work runs without a backend, a lockdown or a compiled addon. Replaces the site's `fakeDesktop` and `dev:mock`.                                                                                               | 1     |
| Diagnostics export           | One button on the help screen bundles redacted logs, tier benchmark results and versions for support.                                                                                                                                                             | 6     |
| CI matrix                    | GitHub Actions on Windows x64, macOS arm64 and macOS x64: lint, typecheck, unit, Rust tests, addon prebuilds, e2e, draft release.                                                                                                                                 | 0     |

Offered, not included, because each needs a decision from you:

| Add-on                                                                         | Why it is your call                                                                                                                            |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Crash reporting (Sentry for Electron, including native crashes from the addon) | Sends diagnostics to a third party; needs an account and a privacy review. Strongly recommended for a native addon in the field.               |
| Certificate pinning for the API host                                           | Stops proxy-based tampering with questions and answers, but breaks candidates behind TLS-inspecting networks.                                  |
| Evidence snapshots                                                             | Saving a camera frame with each confirmed violation makes reviews faster, but it is more biometric data to store and needs a backend endpoint. |
| React Compiler                                                                 | Removes most manual memoization. Depends on it running cleanly under the React Router plugin; worth a spike, not a commitment.                 |
| Windows ARM64 build                                                            | The x64 build runs under emulation on ARM laptops today; a native build is one more CI target and addon binary.                                |

## 9. Migration map

| v1 source                                                                                    | v2 destination                                                 | Kind                                                                      |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `assets/*.html`, `src/renderer/*.js` (9 pages, about 250 KB of controllers)                  | `renderer/app/routes/*`, `features/*`                          | rewrite in React, logic from `preflightModel` and `role-selection` ported |
| `src/main/{windowManager,lockdownGuard,displayShields,startWatchdog}.js`                     | `main/windows/`, `main/lockdown/`                              | port to TypeScript                                                        |
| `src/detector/*`, `src/main/flowGuard.js`                                                    | `main/detection/`, `main/session/flow-guard.ts`                | port, agent calls become sentinel calls                                   |
| `agent.py`, `processKiller.js`, `processTable.js`, `mirrorDetector.js`                       | `native/` + `utility/sentinel/`                                | rewrite in Rust, Python agent used as the parity reference                |
| `screenRecorder.js`, `pendingUploads.js`, `spillKey.js`, `adaptiveBitrate.js`, `recorder.js` | `recorder/`, `utility/uploader/`, `main/recording/`            | port, add compositing                                                     |
| `authManager.js`, `backendOutbox.js`, `updater.js`, `logger.js`, `localeManager.js`          | `main/auth/`, `main/api/`, `main/*`                            | port                                                                      |
| `ipcHandlers.js`, `ipcScope.js`, `preload*.js`, `constants.js` IPC names                     | `shared/ipc/contract.ts`, `main/ipc/`, `preload/`              | replace                                                                   |
| site `pages/`, `components/interview/`, `hooks/interview/`                                   | `routes/interview*`, `features/interview/`                     | port JSX to TSX                                                           |
| site `hooks/proctoring/*`, `lib/*` policy modules, and their tests                           | `features/proctoring/` (with its `workers/`), `shared/policy/` | port, renamed to kebab-case, capture split from policy                    |
| site `hooks/electron/*`, `lib/electron*.js`, `contract/`                                     | removed                                                        | no longer needed                                                          |
| both locale trees (19 languages each)                                                        | `renderer/app/i18n/`                                           | merge into one namespace set                                              |

## 10. Phases

Work found after phase 6 by the code audit is planned in [audit-plan.md](../audit-plan.md).

| Phase                  | Scope                                                                                                                                                                                                                                                                                          | Done when                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 0. Scaffold and spikes | Toolchain, configs, empty processes, CI skeleton. Four spikes: React Router 8 framework build inside electron-vite 6; bytecode + isolated entries; frame capture of a content-protected window; axios on `net.fetch` through a proxy. Also confirmed here: the whole toolchain on TypeScript 7 | `pnpm dev` opens a typed hello route; each spike has a pass or a chosen fallback                  |
| 1. Platform core       | Typed IPC, session machine, `app://` protocol and CSP, auth, API client, logger, i18n merge, shadcn theme from the v1 design tokens                                                                                                                                                            | Login to dashboard works against the real API with tokens only in main                            |
| 2. Setup flow          | Language, security check, permissions, identity (photo + voice), role, rules, security-guard modal                                                                                                                                                                                             | Full setup flow passes on Windows using the Node-only scanners                                    |
| 3. Sentinel            | Rust addon for Windows, sentinel utility, process killer, lockdown window, shields, restore journals; then macOS                                                                                                                                                                               | Parity test against `agent.py` output on the same machine; lockdown test matrix passes            |
| 4. Interview           | Question types, session hook, auto-submit, termination, score pages, policy modules with their tests                                                                                                                                                                                           | Ported test suites green; a mock interview completes end to end                                   |
| 5. Media               | Recorder with compositing, uploader utility, vision worker with tiers, VAD                                                                                                                                                                                                                     | 60-minute soak on a 4 GB dual-core laptop: no long tasks over 50 ms on the UI thread, flat memory |
| 6. Release             | Fuses, signing, notarization, auto-update from 1.4.x, Playwright e2e, shadow-mode rollout                                                                                                                                                                                                      | Signed builds update in place from 1.4.6 on both platforms                                        |

Fallbacks already chosen for the spikes: if the React Router plugin will not run inside
electron-vite's renderer build, the renderer is built by `react-router build` on its own and
electron-vite builds only main, preload and utility. If frame capture of the protected
window fails on a platform, that platform records the screen only and relies on the
proctoring log for context. If axios's fetch adapter misbehaves on `net.fetch`, main keeps
axios with its Node adapter and takes proxy settings from `session.resolveProxy`. If a
required tool turns out not to run on TypeScript 7, the fallback is 6.0 with ESLint and
typescript-eslint, which provides the same deprecation rule.

Phase 0 is done. Results, including the two fallbacks taken, are in
[decisions/0001-phase-0-spike-results.md](../decisions/0001-phase-0-spike-results.md).

Phase 1 is done against a local mock of the API; see
[decisions/0002-phase-1-platform-core.md](../decisions/0002-phase-1-platform-core.md) and
[threat-model.md](../threat-model.md).

Phase 2 is done with the Node-only scanners; see
[decisions/0003-phase-2-setup-flow.md](../decisions/0003-phase-2-setup-flow.md).

Phase 3 is done on Windows with koffi in place of the Rust addon, and the lockdown pieces moved
to Phase 4; see [decisions/0004-phase-3-sentinel.md](../decisions/0004-phase-3-sentinel.md).

Phase 4 is done on Windows: the interview runs in main behind a locked window, with the
keyboard hook, taskbar and dead man's switch in the sentinel; see
[decisions/0005-phase-4-interview.md](../decisions/0005-phase-4-interview.md).

Phase 5 is done on Windows; the soak on this PC is in
[decisions/0011-phase-5-soak.md](../decisions/0011-phase-5-soak.md), and the 4 GB laptop run is
still owed. Its first slice, face verification during the interview, is in
[decisions/0006-phase-5-face-verification.md](../decisions/0006-phase-5-face-verification.md). The second,
camera checks for an empty seat, other people and phones, is in
[decisions/0007-phase-5-camera-checks.md](../decisions/0007-phase-5-camera-checks.md). Screen
recording and upload are in [decisions/0008-phase-5-recording.md](../decisions/0008-phase-5-recording.md). Voice
activity detection is in
[decisions/0009-phase-5-voice-activity.md](../decisions/0009-phase-5-voice-activity.md). The
vision worker and device tiers are in
[decisions/0010-phase-5-vision-worker.md](../decisions/0010-phase-5-vision-worker.md).

Phase 6 has everything but the credentials; see
[decisions/0012-phase-6-release.md](../decisions/0012-phase-6-release.md). Its done-when, an
update in place from 1.4.6 on both platforms, needs signed builds and a clean test machine.

## 11. Risks and open items

- **macOS cannot be built or tested from this Windows machine.** The Rust addon's macOS half, kiosk behaviour, content protection on macOS 15+, and notarization need a macOS CI runner and a real Mac. v1's docs say the same about its macOS process killer.
- **Rust toolchain.** Not installed here. `rustup` installs to the user profile, outside the project folder; CI needs Windows x64, macOS arm64 and macOS x64 builds of the addon.
- **Rewriting 12 tuned agent checks carries false-positive risk.** v1's rule is that a false strike is worse than a miss. New native checks ship in shadow mode (logged, not enforced) until their output matches the Python agent's.
- **Needs from the backend:** a thresholds endpoint (optional but recommended), confirmation of the recording container, which voice enrollment endpoint is authoritative, and for the add-ons a per-session log secret, a minimum-version field and a place to store consent. Section 12 lists four more that depend on backend work.

## 12. Architecture improvements

A review of sections 1 to 11 for weak points. Group A is adopted and already reflected in
the sections above. Group B is adopted on the client but only pays off with backend work.
Group C is two stronger lockdown mechanisms that need a spike before any commitment.

### A. Adopted

**1. Main owns proctoring state, not just the session step.** Sections 2 and 4 originally
left the strike policy in the renderer. That gave two authorities (main for the step,
renderer for strikes) and meant a renderer crash or reload reset the strike count. The
policy reducer is pure and already lives in `src/shared/policy`, so main runs it. The vision
worker posts verdicts straight to main over a `MessagePort`; renderer-origin signals (focus,
paste, online state) arrive as typed IPC calls. The renderer becomes a projection of state:
it renders what main emits and requests transitions, nothing more.

**2. One event journal.** Every process emits typed events (`session.*`, `violation.*`,
`vision.verdict`, `recording.*`, `sentinel.*`) to a single append-only, encrypted journal
owned by main. The proctoring log, the diagnostics export, telemetry and crash recovery are
all read from it, instead of four separate loggers that can disagree. Because state is
`reduce(events)`, an exported journal replays deterministically in development: a field bug
report becomes a reproducible test. This generalises the old site's
`detectionLog.regression.test.js`.

**3. Crash recovery is specified, not incidental.**

| Failure                                 | Behaviour                                                                                                                                                                                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Renderer crashes or hangs               | Lockdown stays. Main reloads the interview route and it rehydrates from main's state; strikes, timer and drafts are intact. Logged as an event.                                                                                                      |
| Sentinel crashes                        | Main restarts it with backoff; silence beyond the grace period is a violation. OS changes are re-applied from the restore journal.                                                                                                                   |
| Recorder or uploader crashes            | Restarted; chunks already on disk resume uploading. The gap is logged. Never blocks the interview.                                                                                                                                                   |
| Main crashes or the machine loses power | Sentinel sees its parent port close and restores the taskbar, touchpad and keyboard. On relaunch the app replays the journal and, if the backend says the session is still open and the server-time timer has not expired, offers to resume, locked. |

**4. A dead man's switch for the candidate's machine.** A hung main process does not close
its port, so "restore on port close" is not enough: the candidate would be left with a
hidden taskbar and blocked keys. Main sends the sentinel a heartbeat; after 10 s of silence
the sentinel releases every OS-level change on its own. A held emergency chord opens the
exit dialog at any time and is logged as a violation. A proctoring app must never be able to
brick the session it is proctoring.

**5. IPC gated by window role and session state, declared in the contract.** Every window
loads `app://`, so origin checks no longer separate callers the way `ipcScope.js` did. Each
contract entry declares who may call it and when:

```ts
"apps.close":       { input: closeAppInputSchema, output: closeOutcomeSchema,
                      roles: ["setup"], states: ["security", "permissions", "identity", "role", "rules"] },
"interview.answer": { input: answerInputSchema, output: nextQuestionSchema,
                      roles: ["interview"], states: ["interviewing"] },
```

`ipc-router.ts` maps the sender's `webContents` to a role and rejects anything outside the
declaration. Killing a process during an interview, or logging out while locked, becomes
impossible by construction rather than by a check someone has to remember.

**6. One resource governor.** Section 6 had the vision tiers and the recording bitrate
adapting independently, which lets them fight (the recorder drops quality while the vision
loop is the one causing the load). A single governor in main takes event-loop lag from each
process, upload backlog, the Compute Pressure API and `powerMonitor` thermal and battery
events, and sets one tier for everything. Order of sacrifice is fixed: local trigger cadence
first, recording frame rate second, recording bitrate third. The cloud detection loop and
the audio track are never degraded.

**7. A process and memory budget.** v1 hides the setup window during the interview; v2
destroys it and recreates it afterwards, freeing a whole renderer. Models load during the
role-selection step, when the machine is idle, not at interview start. The uploader stays a
separate utility only if the Phase 5 soak shows main's event loop suffers without it;
otherwise it folds into main and saves a process. Target on a 4 GB machine: under 900 MB
across all processes during an interview.

**8. The native crate is three layers with a command-line harness.** `common/` holds pure
logic (blocklist matching, overlay heuristics, verdict building) that tests on any OS;
`win/` and `mac/` are thin API bindings. Scans run as async tasks on Rust's thread pool, so
the sentinel's event loop never blocks; the keyboard hook has its own thread. The same crate
builds a small CLI (`proctor-native scan --json`) used for the parity tests against
`agent.py`, and by support staff to diagnose a candidate's machine without a debugger.

### B. Adopted, and dependent on the backend

**9. The client detects; the server decides and keeps the record.** Bundling the policy in
the app means a patched client could suppress its own strikes. No desktop app can fully
prevent that, but the server can stop trusting silence: it counts strikes itself from the
hash-chained log, and treats a missing heartbeat, a gap in recording chunk sequence numbers
or a broken hash chain as evidence in its own right. v1 planned a heartbeat endpoint that
the backend never built; this is the case for building it.

**10. Signed remote config.** Thresholds and blocklist policy arrive signed (Ed25519, public
key compiled into the app). A proxy on the candidate's machine can then not loosen them.
This gets the benefit of certificate pinning without breaking candidates behind
TLS-inspecting networks.

**11. Idempotent writes through a durable outbox.** Answers, auto-submit and chunk uploads
carry an idempotency key and go through main's outbox (v1's `backendOutbox`, extended), so a
retry after a network drop or a crash can never double-submit or lose an answer.

**12. Accommodations as policy, not a fork.** A lockdown blocks screen readers and other
assistive tools along with everything else. Per-candidate flags from the backend relax named
controls (allow-listed assistive apps, extended time, keyboard-hook exceptions) through the
same policy channel as the company blocklist.

### C. Stronger lockdown, spike first

**13. Windows: run the interview on its own desktop.** `CreateDesktop` + `SwitchDesktop`
puts the interview window on a separate Win32 desktop, the approach Safe Exam Browser takes.
Overlay tools, screen-sharing apps and hook-based utilities started on the default desktop
cannot draw on, capture or read input from the new one, which removes whole classes of
cheating instead of detecting them one by one. Unverified with Electron: the interview
process has to be started on the new desktop, and GPU, camera, input methods and our own
screen capture all need to be proven there. Two-day spike in Phase 3; the keyboard hook and
window enumeration remain the baseline either way.

**14. macOS: Apple's assessment mode.** `AEAssessmentSession` (Automatic Assessment
Configuration) is the OS-supported lockdown for exam apps: the system itself restricts other
apps, screen capture and several system features for the session. It is a better foundation
than kiosk presentation options, and it addresses the content-protection weakness on recent
macOS. It needs an entitlement that Apple grants on request, so the request should go in at
the start of Phase 0. Open question for the spike: whether our own screen recording is
permitted during an assessment session.

### Effect on the phases

| Item                                           | Lands in                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| 1, 2, 5 (main-owned state, journal, gated IPC) | Phase 1, as part of the platform core                              |
| 3, 4 (crash recovery, dead man's switch)       | Phase 3 with the sentinel; resume flow in Phase 4                  |
| 6, 7 (governor, budget)                        | Phase 5                                                            |
| 8 (crate layout, CLI)                          | Phase 3                                                            |
| 9 to 12                                        | Client side in Phases 1 and 4; switched on as the backend delivers |
| 13, 14                                         | Spikes in Phase 3; Apple entitlement requested in Phase 0          |

- **Needs from you:** a Windows code-signing certificate, an Apple Developer ID, and whether 2.0 keeps the `com.letshyre.secure` app ID so 1.4.x installs update in place (recommended, with a staged rollout).
- **Antivirus.** A keyboard hook plus process termination in a signed addon is far less likely to be flagged than a PyInstaller binary, but the release checklist should still include Defender and two third-party scanners.

## 13. Release scope and readiness

Sections 8 and 12 added 31 items to the core migration. Built all at once, they put the
release at risk, so this section draws the line and adds what a release needs beyond code.

### What ships when

2.0 means: nothing that works in 1.4.6 is lost, the two codebases are one, and the lag is
gone. 2.1 means: stronger than v1.

| Release | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **2.0** | Unified app and typed IPC · main-owned session and proctoring state, event journal, gated IPC · crash recovery and dead man's switch · Rust sentinel on Windows at parity with `agent.py` (new checks in shadow mode) · macOS at v1 parity (kiosk) · composite recording with its fallback · vision worker, tiers and resource governor · VAD gating of empty answers · sleep and lock awareness · readiness checks · tamper-proof timer · clipboard hygiene · device-change watch · forced-update gate · consent screen · dev mock mode · diagnostics export · CI matrix |
| **2.1** | Server-side strike count, heartbeat and hash-chained log · signed remote config · idempotency keys · accommodations · background-speech watch out of shadow mode · Windows separate desktop · macOS assessment mode · evidence snapshots, certificate pinning, Windows ARM64 and React Compiler if chosen                                                                                                                                                                                                                                                                 |

Anything in the 2.1 row may move up only if it does not move the 2.0 date.

### Threat model

Written as `docs/threat-model.md` in Phase 1 and kept current. It names who the app defends
against and, just as importantly, who it does not:

| Attacker      | Example                                                              | Position                                                                                         |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Opportunistic | second monitor, browser tab, phone on the desk, a friend in the room | Prevented or detected; the core of the product                                                   |
| Tool-assisted | screen-share to a helper, AI overlay, virtual camera, remote desktop | Detected by the sentinel, hidden by content protection; closed off further in 2.1                |
| Technical     | patched client, proxy tampering, VM, debugger                        | Raised cost on the client (fuses, signed config); real answer is server-side verification in 2.1 |
| Out of reach  | second device out of view, HDMI capture hardware, kernel tools       | Not prevented. Camera and audio evidence only. Stated to customers, not hidden.                  |

The threat model is the brief for an external penetration test before general release.

### Rollout and rollback

- **Pilot first:** internal staff, then one consenting customer cohort, then staged percentages through electron-updater (5%, 25%, 100%), each stage held for a week of interviews.
- **Kill switch:** the backend's allowed-version list decides which app versions may start an interview. Pulling 2.0 from that list sends candidates back to 1.4.x, whose installer stays published until 2.0 has met its numbers for a month. electron-updater does not downgrade on its own, so this server-side gate is the rollback.
- **Numbers that gate each stage,** compared with 1.4.6 over the same period: crash-free interviews at or above 99.5%; interview completion rate not lower; false-strike rate not higher (from the shadow-mode comparison); recordings fully uploaded at or above 99%; no UI long task over 50 ms at the 95th percentile on tier C machines.

### Supply chain

- Exact versions in `package.json`, frozen lockfile in CI, pnpm's `minimumReleaseAge` (set to one day in `pnpm-workspace.yaml`) so a package published hours ago cannot enter a build, and the `onlyBuiltDependencies` allow-list v1 already uses for install scripts.
- `pnpm audit` and `cargo audit` in CI, secret scanning on every push, and a software bill of materials attached to each release.
- Release builds only from CI, never from a laptop; signing keys live in the CI provider's secret store or a cloud signing service.

### Gates before general release

| Gate                    | Why                                                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Antivirus pre-clearance | A keyboard hook plus process termination looks like malware to heuristics. Submit signed builds to Microsoft and the major vendors before release, not after the first false positive.               |
| Windows reputation      | A new signing certificate starts with no SmartScreen reputation; candidates see a warning until it builds. Reuse v1's certificate if there is one.                                                   |
| Accessibility audit     | WCAG 2.2 AA on the setup and interview flows, keyboard-only and with a screen reader, in both a left-to-right and a right-to-left locale.                                                            |
| Locale review           | v1 marks only English as reviewed and ships only reviewed locales in packaged builds. That rule carries over; each new string needs review per language before that language ships.                  |
| Data retention          | Local journal, spill store and logs are deleted once the backend confirms receipt (v1's 7-day purge stays as the backstop). Server-side retention for recordings and biometrics is a policy you set. |
| Budgets in CI           | Renderer bundle size, cold-start time and the long-task assertion run on every pull request, so performance cannot regress silently.                                                                 |
| Support runbook         | v1's `troubleshooting.md` ported and extended for the new failure modes (sentinel restart, resume after crash, recovery of OS settings).                                                             |

### One product add-on

**Full rehearsal.** v1's dashboard has "Check my computer", which runs the security check
only. v2 extends it to a five-minute mock interview: lockdown, camera, a voice answer and
recording, with nothing scored or uploaded. Candidates find a blocked microphone or an
unsupported laptop days before the real interview instead of during it. The flows already
exist; the rehearsal is a mode flag on the session machine, and it belongs in 2.0.
