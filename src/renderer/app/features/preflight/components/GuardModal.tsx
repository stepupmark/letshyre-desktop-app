import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GuardState } from "@shared/policy/guard-machine";
import type { Verdict } from "@shared/policy/scan.schema";
import { leaveMutation } from "@/features/setup";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { checkGuard } from "../api/preflight.api";
import { useCloseApps } from "../hooks/useCloseApps";
import { buildIssues } from "../lib/build-issues";
import { useGuardStore } from "../stores/guard.store";
import { IssuePanel } from "./IssuePanel";

const keepOpen = (event: Event) => event.preventDefault();

// The guard's issues read like a scan, so the same rows can show them.
const asVerdicts = (guard: GuardState): Verdict[] =>
  guard.issues.map((issue) => ({
    id: issue.check,
    status: guard.status === "unverified" ? "unverified" : "fail",
    apps: issue.apps,
    ...(issue.displayCount === undefined ? {} : { displayCount: issue.displayCount }),
    ...(issue.threats ? { threats: issue.threats } : {}),
  }));

// Blocks the setup steps after the security check while main's guard is not clear.
export function GuardModal() {
  const { t } = useTranslation();
  const guard = useGuardStore((state) => state.guard);
  const [isLeaving, setIsLeaving] = useState(false);
  const check = useMutation({ mutationKey: ["guard", "check"], mutationFn: checkGuard });
  const leave = useMutation(leaveMutation());
  const closer = useCloseApps(guard, () => check.mutate());
  const issues = useMemo(() => buildIssues(asVerdicts(guard)), [guard]);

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
        className="max-w-lg"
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
            <IssuePanel
              apps={issues.apps}
              manual={issues.manual}
              unverified={issues.unverified}
              rows={closer.rows}
              isClosing={closer.isClosing}
              onClose={closer.close}
              className="max-h-72 overflow-y-auto"
            />
            <div className="flex justify-between gap-3">
              <Button variant="ghost" onClick={() => setIsLeaving(true)}>
                {t("securityGuard.leave")}
              </Button>
              <Button disabled={check.isPending || closer.isClosing} onClick={() => check.mutate()}>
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
