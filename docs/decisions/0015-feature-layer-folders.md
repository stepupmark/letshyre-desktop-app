# 0015: Feature layer folders

Date: 2026-12-04.

## Context

Features kept IPC calls in `api/<name>.api.ts` and keys, queries and mutations together in
`api/<name>.queries.ts`, with PascalCase component files. The web apps split features into layer
folders with kebab-case files (their ADR 0016), so the same feature looked different in each repo.

## Decision

- `services/<name>.service.ts` holds the IPC calls, `queries/<name>.queries.ts` the key factory and
  `queryOptions`, `mutations/<name>.mutations.ts` the `mutationOptions`.
- Component, provider and hook files are kebab-case.
- Layers import downwards only: components and loaders, hooks, stores, queries and mutations,
  services, lib. Lint enforces it per folder.
- `loaders/` exists for the session's route guard, which reads a service and writes a store and so
  is not a pure `lib` helper.
- Response schemas stay in `src/shared`, since main parses them too.

## Consequences

- The move was mechanical: no behaviour changed, and `git log --follow` traces the renamed files.
- The desktop keeps `mutationOptions` spread in components rather than the web's one `useMutation`
  hook per action.
