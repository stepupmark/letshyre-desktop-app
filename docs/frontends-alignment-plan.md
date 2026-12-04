# Aligning the desktop app with letshyre-frontends

Plan for bringing the web monorepo's theme, type, structure, rules and security habits into this
app, and for writing this repo's `CLAUDE.md`. The web repo (`../letshyre-frontends`) is read-only
for this work: nothing there is edited, moved or deleted.

Status (2026-12-04): Phases 0 to 6 are done; Phase 6 took shadcn's defaults as they are (decision 0016). Phase 3 uses `queries/` and `mutations/` files of
options rather than one hook per mutation; see decision 0015. Phase 4 dropped the CSP check: main
hashes the inline scripts of the built `index.html` when it serves it, so the policy cannot drift
from the build. Phase 5 took the web's duration names (`fast` 100, `base` 180, `slow` 240 ms) but
kept the desktop's values, since the web's 320 ms `slow` is over this app's 300 ms limit.

## Starting point

This app is not a blank slate. A survey of both repos at `79a01b6` (desktop) and `9c9a4797` (web):

| Area            | Desktop today                                            | Web today                                                     | Verdict                    |
| --------------- | -------------------------------------------------------- | ------------------------------------------------------------- | -------------------------- |
| Brand colour    | `--primary #0055ff`, hover `#0044cc`                     | `--brand #266FFF` (fills), `--primary #2266F5` (text-bearing) | Adopt web                  |
| Typeface        | Inter Variable                                           | Schibsted Grotesk in every app (ADR 0023)                     | Adopt web                  |
| Canvas, radius  | `#f7f8fa` page, white cards, `0.75rem`                   | white page, `0.625rem`                                        | Decide (see D3)            |
| Status tokens   | `success/warning/destructive` + `-soft`, `band-*`        | `success/warning/info/danger` + `-muted`                      | Adopt web names, keep band |
| Components      | Hand-written on `radix-ui` in `components/ui`            | shadcn base-nova on Base UI, CLI-owned, never edited          | Later phase (D4)           |
| Feature folders | `api/x.api.ts`, `api/x.queries.ts`, PascalCase           | `services/ queries/ mutations/ schemas/`, kebab-case          | Adopt web (D5)             |
| Lint            | oxlint, type-aware, already strict                       | ESLint 10 + local rules                                       | Keep oxlint, port rules    |
| Palette / RTL   | 0 palette classes, 0 physical classes (by habit)         | Blocked by lint                                               | Add the lint guard         |
| Motion          | `m.*` + LazyMotion, 100/180/240/300 ms                   | `m.*` + LazyMotion, 120/200/320 ms                            | Keep; align names only     |
| Commits         | Plain sentences, no hooks                                | Conventional Commits, lefthook, commitlint                    | Adopt web                  |
| Dead code       | none                                                     | knip in CI                                                    | Adopt                      |
| Supply chain    | `minimumReleaseAge`, pinned action SHAs, audit, gitleaks | `minimumReleaseAge`, dependabot                               | Add dependabot             |
| Env             | zod-validated, https enforced when packaged              | zod `env.schema.ts`, fail fast                                | Already equal              |
| Token storage   | Main process, OS keystore, never in the renderer         | Refresh cookie + memory access token                          | Desktop is stronger; keep  |
| CSP             | Hash-based on `app://bundle`                             | Hash-based + postbuild check                                  | Add postbuild check        |
| Agent notes     | `.ux-profile.md`, `docs/conventions.md`, no CLAUDE.md    | Root + per-app `CLAUDE.md`, ADR index                         | Write CLAUDE.md            |

What not to bring over: Turborepo and `@workspace/*` packages (one app, one package), dark mode
(web is light-only too), the JS budget numbers (written for web first paint), cookie sessions
(the keystore is the better model for a desktop client), and ESLint itself.

## Decisions to take before Phase 1

- **D1 Brand.** Move to the web pair: `brand #266FFF` for fills, rings and progress with no text on
  them; `primary #2266F5` for anything carrying white text; `brand-text`/`brand-muted` for tinted
  text and backgrounds. Recommended: yes, it is the same product and the candidate moves between
  the site, the web app and this one.
- **D2 Typeface.** Schibsted Grotesk replaces Inter. Recommended: yes (ADR 0023 says "every app").
  Cost: Latin only (already true of Inter's subset here; `i18n/fonts.ts` loads script fonts), and
  no weight below 400.
- **D3 Canvas and radius.** Keep `#f7f8fa` + white cards + `0.75rem`, or go white + `0.625rem`.
  Recommended: keep the grey canvas. Long setup and interview screens read better with cards
  lifted off the page, and `.ux-profile.md` records it as deliberate. Adopt the radius scale's
  multipliers only if D4 happens.
- **D4 Component base.** Re-base `components/ui` on shadcn base-nova (Base UI) so components match
  the web's markup and slots. Recommended: not now. It touches every screen for no user-visible
  gain; schedule it as Phase 6 and do it only if the two codebases start sharing components.
- **D5 Feature layout.** Rename to the web's layer folders (ADR 0016) and kebab-case files.
  Recommended: yes, in one mechanical change per feature group, so a developer moving between repos
  finds the same shape. `api/x.api.ts` becomes `services/x.service.ts` (the IPC calls), the queries
  file splits into `queries/` and `mutations/`.
- **D6 Commit style.** Conventional Commits with scopes `main`, `preload`, `renderer`, `shared`,
  `sentinel`, `ui`, `i18n`, `build`, `ci`, `docs`, `deps`. Recommended: yes, it feeds release
  notes for `electron-builder` releases.

## Phases

Each phase is one PR, green on `pnpm format:check typecheck lint test build` before merge. Phases
1 and 2 can run in parallel; the rest go in order.

### Phase 0 — CLAUDE.md and docs (no code change)

1. Write `CLAUDE.md` at the root, modelled on the web file's sections but with this app's facts
   (outline below). Fold `docs/conventions.md` into it and delete it. Keep `.ux-profile.md`, which
   the UX skills read, and point to it.
2. Add `src/main/CLAUDE.md` for main-process rules (IPC handler checklist, keystore, sentinel,
   journal, "always give the machine back").
3. Add an index, `docs/decisions/README.md`, in the same format as the web's
   `docs/adr/README.md`; the existing 12 files keep their names. Record D1–D6 as ADRs 0013–0018 as they are decided.
4. Add `.editorconfig` and `.nvmrc` (`24`) copied from the web repo.

### Phase 1 — Theme and type (D1, D2, D3)

1. `src/renderer/app/app.css`: replace the `--primary*` block with `brand`, `primary`,
   `primary-foreground`, `ring: var(--brand)`, `brand-text`, `brand-muted`; replace
   `--primary-hover` with the web's `color-mix(in oklab, var(--primary), black 12%)` rule so hover
   keeps AA.
2. Rename status tokens to the web set: `success`, `warning`, `info`, `danger` with `-muted`
   backgrounds. Keep `destructive` as an alias of `danger` for button variants, and keep `band-*`
   (desktop-only, already AA-checked). Find-and-replace the class names; there are no palette
   classes to chase.
3. Swap `@fontsource-variable/inter` for `@fontsource-variable/schibsted-grotesk`, set
   `--font-sans: "Schibsted Grotesk Variable", "Segoe UI", system-ui, sans-serif`, add the
   `::marker { font-variant-numeric: normal }` reset.
4. Check: re-run the e2e screenshot test (`tests/e2e/screens.spec.ts`) and update the snapshots on
   purpose; run `tests/e2e/accessibility.spec.ts`; check contrast of every changed pair at 960×640
   and 1280×800.
5. Update `.ux-profile.md` (colour, font notes) in the same PR.

### Phase 2 — Tooling and guards

1. **Lint.** Keep oxlint. Add, through oxlint's JS plugin support or a small `scripts/lint-classes.ts`
   run by `pnpm lint`:
   - palette classes (`bg-blue-500`, hex in `className`) are an error;
   - physical classes (`ml-*`, `pr-*`, `left-*`, `text-left`) are an error (Urdu and Arabic are
     in `locales/`);
   - `local/no-class-constants`: port the web rule from
     `packages/eslint-config/src/rules/no-class-constants.js` (copy, not import);
   - `max-lines` 300 as a warning on components;
   - `i18next/no-literal-string` equivalent for JSX text in `src/renderer`.
   - `motion` / `framer-motion` imports outside `components/ui/motion` and `lib/motion.ts`.
2. **Commits.** Add `lefthook.yml` (Prettier on staged files, commitlint on the message,
   `typecheck lint` on pre-push) and `commitlint.config.js` with the D6 scopes.
3. **knip** with entries for `src/main/main.ts`, `src/utility/sentinel/sentinel.ts`,
   `src/preload/app.preload.ts`, the renderer routes, `scripts/*` and `spikes/*`; add to CI.
4. **dependabot.yml** for npm (weekly, grouped) and GitHub Actions (pinned SHAs stay pinned);
   `minimumReleaseAge` already holds new versions back a day.
5. Prettier: keep `printWidth 100` and semicolons. Matching the web's 80/no-semi would rewrite
   every line for no gain; the two repos already differ and nothing reads code across them.

### Phase 3 — Feature folder layout (D5)

1. Per feature: `api/x.api.ts` → `services/x.service.ts`; `api/x.queries.ts` → `queries/x.queries.ts`
   and `mutations/use-*.ts` (one hook per action); local zod form schemas → `schemas/`.
   IPC response schemas stay in `src/shared/*` because main parses them too.
2. Components and hooks to kebab-case file names (`InterviewScreen.tsx` → `interview-screen.tsx`).
   Use `git mv` so history follows.
3. Enforce the layer order with `no-restricted-imports` patterns:
   components → hooks → queries/mutations → services → schemas/lib/types.
4. Do it in three PRs: account/auth/dashboard/profile, setup chain, interview/recording/vision/voice.
   No behaviour change; tests and e2e must pass untouched.

### Phase 4 — Security hardening carried over from web

Most web practices are already here or stronger. The gaps worth closing:

1. **CSP postbuild check.** A `scripts/postbuild.ts` like the web's: recompute the inline script
   hashes in the built `index.html` and fail if `app-protocol.ts`'s CSP does not match. Today a
   React Router upgrade that changes the boot script fails only at runtime.
2. **External links.** `support.ts` checks `https://`; `media-access.ts` opens an OS settings URL.
   Route both through one `openExternalSafe(url)` in main with an allowlist (scheme + host),
   the desktop equivalent of the web's `safeUrl`.
3. **Startup budget.** Instead of a gzip JS budget, fail the build if the renderer's initial chunk
   grows more than a set size (measure today, add 10%). Lazy-load vision, voice and the code editor
   if they are not already.
4. **Dependabot + `pnpm audit`** already in CI; add an `overrides` block with a comment per entry,
   as the web does, whenever an advisory needs a transitive pin.
5. Keep and link, don't re-explain: `docs/threat-model.md` is the security source of truth; the
   CLAUDE.md security section lists the rules and points there.

### Phase 5 — Motion and copy alignment (small)

1. Rename duration tokens to the web's names (`fast`, `base`, `slow`) where values are close; keep
   `page` for the 300 ms view transition. No visual change intended.
2. Adopt the web's comment rule in review: delete comments that restate code when a file is touched.

### Phase 6 (optional, later) — shadcn on Base UI (D4)

Only if the two codebases start sharing components. Add `components.json` (base-nova, lucide,
neutral), re-add each primitive with the shadcn CLI into `components/ui`, compose the desktop
variants on top, and treat `components/ui` as CLI-owned with a drift check like `pnpm ui:drift`.

## CLAUDE.md outline (Phase 0)

Sections in this order, each with desktop facts, not copied web text:

1. **What this is** — Electron interview and proctoring app; candidates use it under pressure.
2. **Stack** — Electron 45, React 19.3, React Router 8 (SPA via `app://bundle`), TS 7, Vite 8,
   electron-vite, TanStack Query, zod 4, zustand, Tailwind 4, radix-ui, motion, i18next-icu,
   Vitest, Playwright + axe, oxlint, pnpm 10, Node 24.
3. **Layout** — `src/main`, `src/preload`, `src/renderer/app`, `src/shared`, `src/utility/sentinel`,
   `scripts`, `spikes`, `tests`, `docs`.
4. **Process boundaries** — renderer never imports `@main/`, `electron` or `node:` (lint); one IPC
   channel; every handler checks sender, window role, session step, zod input; tokens and
   recording URLs never reach the renderer.
5. **Renderer boundaries and data** — features through `index.ts`, no feature-to-feature imports,
   layer order, key factories, `networkMode: "always"`, business refusals as results.
6. **Styling** — tokens only, logical properties only, no class constants, borders not shadows,
   widths per page type, `PageTitle` sizes, the banned list from `.ux-profile.md`.
7. **i18n**, **Motion**, **Accessibility** (WCAG 2.1 AA + 24px targets, focus on page change).
8. **Security** — the rules, then a link to `docs/threat-model.md`.
9. **Components and functions**, **Comments** — the web's rules verbatim in spirit.
10. **Testing** — what to test (session, lockdown release, scoring, journal), run one file only.
11. **Commands** table, **Commits and CI**, **Anti-patterns**.

## Order and size

| Phase | Size     | Depends on    |
| ----- | -------- | ------------- |
| 0     | ½ day    | —             |
| 1     | 1 day    | D1–D3         |
| 2     | 1–2 days | —             |
| 3     | 2 days   | D5, Phase 2.1 |
| 4     | 1–2 days | —             |
| 5     | ½ day    | Phase 1       |
| 6     | 3–5 days | D4, optional  |
