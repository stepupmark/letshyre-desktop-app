import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GuardIssue } from "@shared/policy/guard-machine";
import { leaveMutation } from "@/features/setup";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { checkGuard } from "../api/preflight.api";
import { CHECK_COPY } from "../lib/check-copy";
import { useGuardStore } from "../stores/guard.store";
import { ThreatList } from "./ThreatList";

const keepOpen = (event: Event) => event.preventDefault();

function IssueRow({ issue, onClosed }: { issue: GuardIssue; onClosed: () => void }) {
  const { t } = useTranslation();
  const found = issue.apps.length > 0 || (issue.threats?.length ?? 0) > 0;
  // Close buttons say what to do; the manual hint is for what cannot be closed from here.
  const closable = issue.apps.length > 0 || Boolean(issue.threats?.some((threat) => threat.pid));
  const hint =
    issue.check === "hdmi"
      ? issue.displayCount
        ? t("securityGuard.hintDisplayCount", { count: issue.displayCount })
        : t("securityGuard.hintUnverified")
      : found
        ? t("securityGuard.hintManual")
        : t("securityGuard.hintUnverified");

  return (
    <li className="flex flex-col gap-1 rounded-lg border p-3">
      <p className="font-medium">{t(CHECK_COPY[issue.check].title)}</p>
      {!closable && <p className="text-sm text-muted-foreground">{hint}</p>}
      <ThreatList apps={issue.apps} threats={issue.threats} onClosed={onClosed} />
    </li>
  );
}

// Blocks the setup steps after the security check while main's guard is not clear.
export function GuardModal() {
  const { t } = useTranslation();
  const guard = useGuardStore((state) => state.guard);
  const [isLeaving, setIsLeaving] = useState(false);
  const check = useMutation({ mutationKey: ["guard", "check"], mutationFn: checkGuard });
  const leave = useMutation(leaveMutation());

  const isOpen = guard.status !== "clear";
  const hasApps = guard.issues.some(
    (issue) => issue.apps.length > 0 || (issue.threats?.length ?? 0) > 0,
  );
  const [title, description] =
    guard.status === "unverified"
      ? (["securityGuard.titleUnverified", "securityGuard.descUnverified"] as const)
      : hasApps
        ? (["securityGuard.titleClose", "securityGuard.descClose"] as const)
        : (["securityGuard.titleFix", "securityGuard.descFix"] as const);

  return (
    <Dialog open={isOpen}>
      <DialogContent
        onEscapeKeyDown={keepOpen}
        onPointerDownOutside={keepOpen}
        onInteractOutside={keepOpen}
      >
        {isLeaving ? (
          <>
            <DialogTitle>{t("securityGuard.leaveTitle")}</DialogTitle>
            <DialogDescription>{t("securityGuard.leaveBody")}</DialogDescription>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsLeaving(false)}>
                {t("securityGuard.stay")}
              </Button>
              <Button
                variant="destructive"
                disabled={leave.isPending}
                onClick={() => leave.mutate()}
              >
                {t("securityGuard.leave")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogTitle>{t(title)}</DialogTitle>
            <DialogDescription>{t(description)}</DialogDescription>
            <ul className="flex flex-col gap-2">
              {guard.issues.map((issue) => (
                <IssueRow key={issue.check} issue={issue} onClosed={() => check.mutate()} />
              ))}
            </ul>
            <div className="flex justify-between gap-3">
              <Button variant="ghost" onClick={() => setIsLeaving(true)}>
                {t("securityGuard.leave")}
              </Button>
              <Button disabled={check.isPending} onClick={() => check.mutate()}>
                {check.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
                {check.isPending ? t("securityGuard.checking") : t("securityGuard.checkAgain")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
