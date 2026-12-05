import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/_index.tsx"),
  route("login", "routes/login.tsx"),
  route("forgot-password", "routes/forgot-password.tsx"),
  layout("routes/_account.tsx", [
    route("dashboard", "routes/_account.dashboard.tsx"),
    route("profile", "routes/_account.profile.tsx"),
    route("scorecards", "routes/_account.scorecards._index.tsx"),
    route("scorecards/:scorecardId", "routes/_account.scorecards.$scorecardId.tsx"),
  ]),
  route("setup", "routes/setup.tsx", [
    route("language", "routes/setup.language.tsx"),
    route("security", "routes/setup.security.tsx"),
    route("permissions", "routes/setup.permissions.tsx"),
    route("identity", "routes/setup.identity.tsx"),
    route("role", "routes/setup.role.tsx"),
    route("rules", "routes/setup.rules.tsx"),
  ]),
  route("interview", "routes/interview.tsx"),
  route("recorder", "routes/recorder.tsx"),
] satisfies RouteConfig;
