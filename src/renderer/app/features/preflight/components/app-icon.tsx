import { useQuery } from "@tanstack/react-query";
import { AppWindow } from "lucide-react";
import type { AppIssue } from "../lib/build-issues";
import { appIconQuery } from "../queries/preflight.queries";

export function AppIcon({ app }: { app: AppIssue }) {
  const [target] = app.targets;
  const icon = useQuery({
    ...appIconQuery(target ?? { kind: "pid", pid: 0 }),
    enabled: target !== undefined,
  });
  if (!icon.data) return <AppWindow aria-hidden strokeWidth={1.75} />;
  return <img src={icon.data} alt="" className="size-6 shrink-0 object-contain" />;
}
