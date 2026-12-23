# LetsHyre Secure Interview (v2)

Desktop interview and proctoring app. Electron 45, React 19, React Router 8, TypeScript 7.

```
pnpm install
pnpm mock:backend  # local API stand-in, test accounts in scripts/mock-backend.ts
pnpm dev           # Vite dev server + Electron with reload
                   # PROCTOR_FAKE_SCAN=clean skips the process scan (dev only)
pnpm build         # renderer, main, preload into out/
pnpm package:dir   # unpacked app in dist/
pnpm typecheck
pnpm lint
pnpm test
```

Run one test file with `pnpm vitest run <path>`.

- [Release readiness](docs/production-readiness-audit.md)
- [Device lab results](docs/lab-results.md)
- [Decisions](docs/decisions)
- [Threat model](docs/threat-model.md)
- [Finished plans and audits](docs/archive)
- `spikes/` holds the Phase 0 experiments. Run one with `pnpm exec electron spikes/<file>`.
