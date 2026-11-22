# Renderer conventions

How the renderer is laid out and how data moves through it. Lint enforces the parts marked
(lint); the rest is agreed practice.

## Folders

```
src/renderer/app/
  components/ui/   shared, app-wide building blocks (button, dialog, notice, face-oval, …)
  features/<name>/
    api/<name>.api.ts       plain IPC calls: one function per channel, nothing else
    api/<name>.queries.ts   query keys, queryOptions and mutationOptions for the feature
    components/             React components, PascalCase file names
    hooks/                  use* hooks that are not query or mutation options
    lib/                    pure helpers, with their *.test.ts next to them
    stores/                 zustand stores, only for state that is not server data
    index.ts                the feature's public surface (lint: import features through it)
  lib/             app-wide helpers (ipc-client, query-client, format-clock, …)
  routes/          React Router routes; loaders guard the step and prefetch data
```

A feature that needs another feature imports its `index.ts` (lint). Two features that need
each other is a sign the shared part belongs in `components/ui` or `lib`; `import/no-cycle`
catches the cycle (lint).

## Data (TanStack Query v5)

- Every key comes from the feature's factory: `featureKeys.all`, then functions that build on it,
  so `invalidateQueries({ queryKey: featureKeys.all })` reaches the whole feature.
- `queryOptions` and `mutationOptions` live in `<name>.queries.ts`. Components spread them and add
  only what is local, such as `onSuccess` that moves to the next stage.
- A mutation whose function needs component values (a recorded blob, a chosen device) keeps its
  function inline but still takes its key from the factory.
- All queries and mutations run with `networkMode: "always"`: they go to main over IPC, which
  answers offline too.
- Data main pushes (`interview.changed`, `update.changed`) uses `staleTime: "static"` and writes
  the push into the cache with `setQueryData`.
- Business refusals come back as results (`{ ok: false, error }`) and are handled in the screen.
  Failures throw `AppError`; the query client sends the unexpected ones to main's journal.

## Components and styles

- Colours come from the tokens in `app.css` (`success`, `warning`, `destructive`, `band-*`, …),
  never from Tailwind's palette directly.
- Depth comes from a 1px border; shadows are for dialogs only.
- Each setup step uses `SetupStep`, so the title and the sticky footer behave the same everywhere.
- Status text that changes goes in a `role="status"` element; errors use `Alert`.
- Times on screen use `formatClock`; warnings and confirmations use `Notice`.

## Translations

English is the only language shipped. `pnpm check:locales` lists what each other language is
missing; run it with `--strict` in CI once a language is meant to ship.
