# LetsHyre Secure Interview (v2)

Desktop interview and proctoring app. Electron 45, React 19, React Router 8, TypeScript 7.

## Run it

Needs Node 24 or later and pnpm 10.

```
pnpm install
pnpm mock:backend  # local API stand-in, test accounts in scripts/mock-backend.ts
pnpm dev           # in a second terminal: Vite dev server + Electron with reload
```

- `pnpm dev` talks to the mock backend. For a real one, copy `.env.example` to
  `.env.development.local`, set the addresses and restart.
- A real interview locks the screen in development too. Practice does not.
- `pnpm dev` leaves Chrome, ChatGPT and Claude out of the app scan and lets the interview window be
  screenshotted. Set `PROCTOR_DEV_ALLOW=none` and `PROCTOR_ALLOW_CAPTURE=0` to test those checks.
- `PROCTOR_FAKE_SCAN=clean` skips the process scan. Set these `PROCTOR_` switches in the terminal, not in
  an env file; `.env.example` lists the rest.

## Check it

```
pnpm typecheck
pnpm lint
pnpm test           # unit tests; one file: pnpm vitest run <path>
pnpm test:e2e       # builds, then drives the app against the mock, with the lockdown off
pnpm format         # Prettier
pnpm knip           # unused files, exports and dependencies
pnpm ui:drift       # components/ui still matches the shadcn registry
pnpm check:locales  # missing translations
```

## Build and release

```
pnpm build        # renderer, main, preload into out/
pnpm package:dir  # unpacked app in dist/
pnpm package      # installers in dist/
```

Pushing a `v*` tag builds and signs the installers and uploads them to a draft release, which a
person publishes. For unsigned test installers, see
[Testing unsigned builds](docs/testing-unsigned-builds.md).

## Documents

- [Working rules and project layout](CLAUDE.md)
- [Decisions](docs/decisions/README.md)
- [Threat model](docs/threat-model.md)
- [Platform audit](docs/platform-audit.md): what can go wrong for a candidate, and what is still open
- [Backend follow-ups](docs/backend-follow-ups.md): findings waiting on the server
- [Release readiness](docs/production-readiness-audit.md)
- [Recovery checks](docs/recovery-checks.md) and [device lab results](docs/lab-results.md)
- [Finished plans and audits](docs/archive)
- `spikes/` holds the Phase 0 experiments. Run one with `pnpm exec electron spikes/<file>`.
