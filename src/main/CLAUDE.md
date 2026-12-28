# src/main

The main process. The root CLAUDE.md applies here too; this file adds what is specific to main.
docs/threat-model.md says what each part defends against.

## IPC

A new channel needs all four, or the router refuses it:

1. The name in `src/shared/ipc/channels.ts`.
2. An entry in `src/shared/ipc/contract.ts`: input schema, output schema, the window roles that may
   call it and the session steps it is allowed in. Start narrow.
3. A handler in `ipc/handlers/<area>.handlers.ts`, registered in `main.ts`.
4. A test when the handler guards anything a candidate depends on.

The router has already checked the sender frame, the role, the step and the input by the time a
handler runs. Handlers throw `IpcError` with a fixed code for expected refusals; anything else is
logged and returned as `INTERNAL`. Never put a server's message or a token in a result.

Events to the renderer go through `broadcast()` in `windows/window-registry.ts`, with the event in
the contract.

## Backend calls

HTTP lives in `api/`, through `backend-client.ts`. Parse every response with zod, map failures to
the codes in `api-error.ts`, and keep tokens inside `auth/auth-manager.ts`.

## State and evidence

- The session step lives in `session/session-store.ts` and moves only on evidence main collected
  itself (a fresh scan, OS media access, a matched face, a recorded role).
- `record()` writes to the journal, which is append-only, encrypted per line and keyed from the OS
  keystore. Record what a reviewer would need; never record tokens or answers.
- Files that must survive a crash are written with `writeFileAtomic`; secrets go through
  `protectedFile` (`safeStorage`).
- `logger` scrubs bearer tokens. Use it, not `console` (lint).

## Lockdown and the sentinel

- The sentinel (`src/utility/sentinel`) is the only place that calls native APIs through koffi.
  Main restarts it if it exits or goes quiet for 10 seconds (30 while it starts) and treats every check as unverified
  meanwhile.
- Every OS change made for the interview (taskbar, keys, displays) must be released on normal exit,
  on crash (the restore file is read at next launch) and when main stops answering.
- Close only blocklisted names or PIDs from the latest scan. Never touch this app's own processes.

## Windows

Each window is created in `windows/`, registered with its role, sandboxed, context-isolated, and
denies new windows and navigation. Screen capture is allowed only in the recorder window. Don't
relax a `webPreferences` flag or a permission without updating the threat model.

External links go through `openExternal(target)` in `security/external-links.ts`. Importing
`shell` anywhere else fails lint.
