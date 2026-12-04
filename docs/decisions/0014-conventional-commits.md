# 0014: Conventional Commits

Date: 2026-12-04.

## Decision

Commits follow Conventional Commits with a lowercase subject and a scope naming the process or
area: `main`, `preload`, `renderer`, `shared`, `sentinel`, `ui`, `i18n`, `build`, `ci`, `docs`,
`deps`. The web repo does the same with its own scopes.

## Consequences

- Release notes for a tag can be grouped by type and scope.
- Earlier history uses plain sentences and stays as it is.
- commitlint and lefthook enforce it once the tooling phase lands; until then it is by review.
