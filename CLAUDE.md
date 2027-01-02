# CLAUDE.md

Working notes for this repository. Read this before changing anything. Main-process rules live in
`src/main/CLAUDE.md`. UI work also follows `.ux-profile.md`. The reasons behind most rules are in
the decision records (docs/decisions/README.md); security is in docs/threat-model.md.

## What this is

LetsHyre Secure Interview: the Electron app a candidate installs to sit a proctored interview for
letshyre.ai. It signs the candidate in, walks them through setup (language, security scan,
permissions, identity, role, rules), locks the machine down for the interview, records it and
shows the score afterwards. The web apps live in `../letshyre-frontends`; this app shares their
brand, typeface and conventions, not their code.

Candidates use this under pressure. Build what the task asks for. Don't invent features, screens or
backend fields.

## Stack

Electron 45 · React 19.3 · React Router 8 (SPA served from `app://bundle`) · TypeScript 7 · Vite 8 +
electron-vite · TanStack Query 5 · zod 4 · zustand · Tailwind 4 (CSS-first) · shadcn/ui (base-nova on Base UI) · motion ·
i18next + ICU · koffi (native calls in the sentinel) · Vitest · Playwright + axe · oxlint ·
Prettier · pnpm 10 · Node 24.

Versions are pinned exactly. Installs skip versions published in the last 24 hours
(`minimumReleaseAge`).

## Layout

```
src/main              main process: windows, IPC handlers, auth, session, interview, recording
src/preload           the one preload: exposes `api.invoke` and `api.on`, nothing else
src/renderer/app      React Router app: routes, features, components/ui, lib, i18n
src/shared            zod schemas, state machines and IPC contract used by main and renderer
src/utility/sentinel  utility process that scans processes, windows, devices and displays
scripts               dev runner, mock backend, locale check
spikes                Phase 0 experiments, kept for the record
tests/e2e             Playwright against the built app and the mock backend
docs                  decisions, threat model, plans and audits
```

Aliases: `@/` is `src/renderer/app`, `@shared/` is `src/shared`, `@main/` is `src/main`.

## Process boundaries

- The renderer is sandboxed and context-isolated. It never imports `@main/`, `electron` or `node:`
  (lint).
- All renderer-to-main traffic goes through one invoke channel. A new call means an entry in
  `src/shared/ipc/channels.ts` and `contract.ts` (input schema, allowed window roles, allowed
  session steps) and a handler in `src/main/ipc/handlers/`.
- Tokens, recording URLs and server error text never reach the renderer. It sees display fields
  and fixed error codes.
- Main decides; the renderer asks. Session steps move only on evidence main collected itself.

## Renderer

```
src/renderer/app/
  components/ui/          shadcn components, CLI-owned, never edited by hand
  components/             the app's own blocks (notice, page-title, radio-card, motion/, scorecard/, …)
  features/<name>/
    components/                    React components
    loaders/                       route-loader helpers (session only)
    hooks/                         use* hooks that are not query or mutation options
    stores/                        zustand, only for state that is not server data
    queries/<name>.queries.ts      the key factory and queryOptions
    mutations/<name>.mutations.ts  mutationOptions, keyed from the factory
    services/<name>.service.ts     plain IPC calls, one function per channel
    lib/                           pure helpers, with their *.test.ts next to them
    index.ts                       the feature's public surface
  lib/                    app-wide helpers (ipc-client, query-client, motion, …)
  routes/                 thin route files; loaders guard the step and prefetch
```

- A feature uses only the folders it needs. Files are kebab-case (`interview-screen.tsx`,
  `use-answer-draft.ts`).
- Inside a feature, layers import downwards only, in the order listed above (lint): a service never
  imports a query, a hook never imports a component.
- Import a feature only through its `index.ts` (lint). Features never import each other's
  internals; a shared part goes in `components` or `lib`. `import/no-cycle` catches cycles.
- Named exports only, except where React Router needs a default (routes, `root.tsx`).

## Data

- Every key comes from the feature's factory (`featureKeys.all`, then functions built on it).
  No inline keys; invalidate only what changed.
- `queryOptions` live in `queries/`, `mutationOptions` in `mutations/`. Components spread them and
  add only local behaviour, such as moving to the next step in `onSuccess`.
- Queries and mutations run with `networkMode: "always"`: main answers over IPC even offline.
- Data main pushes (`interview.changed`, `update.changed`) uses `staleTime: "static"` and lands in
  the cache through `setQueryData`.
- Business refusals come back as results (`{ ok: false, error }`) and the screen handles them.
  Failures throw `AppError`; the query client sends unexpected ones to main's journal.
- Don't copy server data into zustand or context, and don't build fetching from `useEffect`.
- Every async surface handles loading, error and retry on purpose: `Skeleton` inside `Loading`
  for content pages, `Spinner` inside the button for actions (or in place of its icon).

## Styling

Tailwind 4, CSS-first. Tokens are in `src/renderer/app/app.css`.

- Semantic tokens only (`bg-muted`, `text-muted-foreground`, `text-success`, `bg-band-strong-muted`).
  No palette classes or arbitrary colours (lint); camera overlays use `on-media` and `scrim`.
- Brand: `primary` (`#2266F5`) for anything carrying text; `brand` (`#266FFF`) only for fills,
  rings and progress with no text on them; `brand-text` and `brand-muted` for tinted text and
  backgrounds. Same values as the web apps (decision 0013).
- Schibsted Grotesk is the only typeface. Its lightest weight is 400.
- Logical properties only (`ms-4`, `pe-2`, `text-start`, `start-0`); Arabic and Urdu are among the
  locales (lint). Directional icons flip with `rtl:-scale-x-100`.
- Classes stay inline on the element, or in `cn()` / `cva()`. Never collect them into a constant
  or object (lint).
- Depth comes from a 1px border; shadows are for dialogs and menus only. One card level, radius
  up to `rounded-xl`, no accent stripes. Grey `background` canvas with white cards.
- Widths: sign-in `max-w-sm`, notices `max-w-md`, interview `max-w-interview`, signed-in pages `max-w-account` (decision 0018), setup
  `max-w-setup`. A bar's content lines up with the column under it (decision 0024). Running text stops at `max-w-prose`, short notes
  at `max-w-note`.
- Type (decision 0023): `text-display`, `text-page`, `text-step`, `text-heading`, `text-section`,
  `text-reading`, `text-label`, `text-note` (13px, a line under a label) and `text-mono`, then `text-base` by default, `text-sm` for supporting
  text and `text-xs` for times and axis numbers only. No other size and nothing over `font-semibold`
  (lint). Changing or aligned numbers use `font-figures`, never `tabular-nums` (lint).
  Page titles use `PageTitle` (`step` for a page or setup step, `heading` inside a panel, `notice`, and `page` on sign-in); every heading under it uses `SectionTitle` (`section`
  for a page section or panel, `label` for a card or group).
- Content sits in `Panel` with a `PanelHeader`; buttons that act on the page are `h-10`, small ones in a panel `h-8.5`.
  Say a thing once: no bar, dash or drawing repeats a number the text gives, except on the profile and
  scorecards, which follow the web app (decision 0030). Dialogs that ask first use `ConfirmDialog`.
- Setup steps use `SetupStep`, and their lists use `FactRow` (decision 0034). Its footer stays at the bottom of the window; a refusal of the
  footer's action goes in its `error`, beside the buttons, and Continue is `SetupContinue`. It holds only Back and Continue; every other button sits on the page. Changing status text sits in `role="status"`; other
  errors use `Alert`; warnings and confirmations use `Notice`; times use `formatClock`.
- Only sign-in and forgot password use `StageLayout` with a `Stage` (`surface-tint`); the setup and interview pages own `<main>`; account pages sit in `PageBody` unless they fill the width.
  Light only, code included.
- `lib/cn-tables.ts` is generated from `app.css` by the Vite plugin. Never edit it; commit it when a
  theme change rewrites it.
- Icons are lucide, `aria-hidden` next to text; icon-only buttons need an `aria-label`.
- Check layouts at 960×640 (the minimum window) and 1280×800.

## shadcn/ui

`src/renderer/app/components/ui` is owned by the shadcn CLI (base-nova, neutral, lucide, RTL on;
see `components.json`), as in the web apps. Never edit a file in it by hand, including to fix a
bug or a style: `pnpm ui:drift` fails CI when one no longer matches the registry. Use one before
writing a control: a bare `<button>`, `<input>`, `<select>`, `<textarea>` or `<table>` fails lint. Change a
component by composing it in `components/`, or by passing classes where it is used.

```bash
pnpm exec shadcn add <name>              # a new component
pnpm exec shadcn add <name> --overwrite  # pick up a registry change, then review the diff
```

Prettier and the app's own lint rules skip `components/ui`, so the files stay byte-identical to
the registry. Base UI composes with `render={<Button />}`, not `asChild`; open state is
`data-open`, and a controlled dialog without `onOpenChange` cannot be dismissed.

## Accessibility

WCAG 2.1 AA plus 2.2's 24px target size. Text 4.5:1, large text, borders and focus ring 3:1, no
text under 12px. Visible `focus-visible` rings. Destructive dialogs open with Cancel focused. A page
change names the window after its `h1` and moves focus there when the old focus went away.

## Motion

Motion explains a change; it doesn't decorate.

- `motion/react` for things that enter, leave, resize or count; CSS transitions for hover, press and
  colour; React's `<ViewTransition>` for page changes.
- Page changes take one of three motions from `usePageMotion`: `page-fade` between peer pages,
  `page-forward` / `page-back` (8px, following the direction) deeper into a section or through
  setup. The navbar, step bar and setup footer never move; the interview window has none.
- Use `m.*`, never `motion.*` (`LazyMotion strict` throws). Reach for `components/motion` first:
  `Swap`, `CheckDraw`, `Fill`, `Spinner`.
- Values come from `lib/motion.ts` or the matching `--duration-*` / `--ease-*` in `app.css`:
  `fast` 100, `base` 180, `slow` 240, `page` 300 ms, named as on the web.
  Interface motion stays under 300 ms, except two moments: `photosMeet` and `moment` (the score ring).
- Animate `transform`, `opacity` and `clip-path` only. Travel at most 12px, scale no lower than
  0.96, no bounce except `successSpring` on a success.
- Something seen many times plays once or not at all. Nothing loops unless it shows a live state.
- An element on its way out takes `useLeavingProps()`.
- Windows' animation setting and the candidate's "Reduce motion" both apply. Fades stay; movement
  goes. In the interview window only a violation or time running out may draw the eye, and the line
  that shows an answer being sent (decision 0033).

## i18n

- No literal strings in JSX text or in `aria-label`, `title`, `placeholder` and `alt` (lint);
  product names are allowed. Copy lives in `src/renderer/app/i18n/locales/<lang>/<namespace>.json`.
  English is the source and the only language shipped.
- `pnpm check:locales` lists what each other language is missing.
- Voice: warm, sentence case, say what happened and what to do next, never blame the candidate.

## Security

Read docs/threat-model.md before touching anything in it, and update it when a defence changes.

- The CSP is hash-based. Don't add inline scripts.
- Windows deny new windows, navigation off `app://bundle`, webviews and downloads. Keep it so.
- Links open only through `openExternal(target)` in `src/main/security/external-links.ts`; a new
  link is a new named target with a build-time URL, never a URL from the renderer (lint).
- The API address is compiled in and validated in `src/main/config/app-config.ts`; packaged builds
  refuse plain `http`. A new `MAIN_VITE_*` variable means updating that schema, `.env.example` and
  the `env` block in `.github/workflows/ci.yml`.
- Secrets go through `safeStorage`; logs are scrubbed of tokens. Nothing sensitive in `localStorage`.
- Every way into lockdown has a way out. The machine is always given back.

## Components and functions

Keep modules small and split on responsibility; renderer files stay under 300 lines (lint). Compose instead
of adding props; use variants for real visual variation. A custom hook must hold real behaviour.
Before `useEffect`, check you are syncing with something outside React. Don't add `useMemo`,
`useCallback` or `memo` without a measured reason.

## Comments

The default is no comment. Add one only when the reason can't be read from the code: a non-obvious
constraint, where a number comes from, a workaround and what it dodges. One short, plain sentence.

No comments that restate the code, narrate steps, decorate sections or hedge. When you touch a file,
delete existing comments that fail this bar.

## Testing

Test what a candidate depends on: session steps, lockdown release, IPC checks, the journal,
scoring, upload and recovery, and logic that is easy to get wrong (time, parsing). No tests to raise
a count, no duplicates. Unit tests sit next to the code as `*.test.ts(x)`.

E2E drives the built app against the mock backend (`scripts/mock-backend.ts`); the interview spec
locks the machine while it runs. Run only what you changed:

```bash
pnpm vitest run src/main/ipc/ipc-router.test.ts
pnpm test:e2e tests/e2e/screens.spec.ts
```

## Commands

| Command              | Does                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `pnpm mock:backend`  | Local API stand-in; test accounts are in the script                                          |
| `pnpm dev`           | Vite dev server + Electron with reload                                                       |
| `pnpm build`         | Renderer, main and preload into `out/`; fails if the renderer's first load passes its budget |
| `pnpm package:dir`   | Unpacked app in `dist/`                                                                      |
| `pnpm typecheck`     | Route types, then main and renderer                                                          |
| `pnpm lint`          | oxlint plus `scripts/lint/local-plugin.js`                                                   |
| `pnpm knip`          | Unused files, exports and dependencies                                                       |
| `pnpm ui:drift`      | Fails if a `components/ui` file differs from the registry                                    |
| `pnpm test`          | Vitest                                                                                       |
| `pnpm test:e2e`      | Build, then Playwright                                                                       |
| `pnpm format`        | Prettier, which also sorts Tailwind classes                                                  |
| `pnpm check:locales` | Missing keys per language                                                                    |

`PROCTOR_FAKE_SCAN=clean pnpm dev` skips the process scan in development. `pnpm dev` also leaves
Chrome, ChatGPT and Claude out of the real scan (`PROCTOR_DEV_ALLOW`, a comma-separated list of
image names; `none` scans them again), and lets the interview window be screenshotted
(`PROCTOR_ALLOW_CAPTURE`; `0` blocks capture again). Don't claim a check passes without running it.

## Commits and CI

- Never commit or push unless asked.
- Conventional Commits with a lowercase subject and one of these scopes: `main`, `preload`,
  `renderer`, `shared`, `sentinel`, `ui`, `i18n`, `build`, `ci`, `docs`, `deps`. Body lines of 100
  characters or fewer.
- No mention of AI tools in commits or PRs, and no `Co-Authored-By` trailers for them.
- lefthook formats staged files before a commit, runs commitlint on the message, and runs
  `typecheck` and `lint` before a push.
- CI (`.github/workflows/ci.yml`) runs format, typecheck, lint, knip, `ui:drift`, unit tests and the build on
  Windows and macOS, `pnpm audit` and gitleaks, then e2e on Windows. Tags `v*` build a draft release.
- Record a significant decision in `docs/decisions/` and add it to the index.

## Anti-patterns

- the renderer importing `electron`, `node:` or `@main/`
- an IPC channel without a schema, roles and allowed steps in the contract
- a token, recording URL or server message handed to the renderer
- palette colours, hex in components, physical classes (`ml-*`, `left-*`, `text-left`)
- Tailwind classes collected into a variable
- importing a feature's internals instead of its `index.ts`
- inline query keys, or server data copied into a store
- `motion.*` instead of `m.*`, or animating layout properties
- editing anything in `components/ui` by hand
- glassmorphism, gradients, pastel pill badges (except scorecard results), `window.confirm` or `alert`
- literal strings in JSX
- tests written for coverage numbers, or running the whole suite to check one change
- comments that restate the code
