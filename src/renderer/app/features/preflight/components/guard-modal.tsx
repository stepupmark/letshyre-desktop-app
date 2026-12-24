import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import type { GuardState } from "@shared/policy/guard-machine";
import type { Verdict } from "@shared/policy/scan.schema";
import { useSessionResync } from "@/features/session";
import { leaveMutation, useShownStep } from "@/features/setup";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { guardCheckMutation } from "../mutations/preflight.mutations";
import { useCloseApps } from "../hooks/use-close-apps";
import { buildIssues, type AppIssue } from "../lib/build-issues";
import { useGuardStore } from "../stores/guard.store";
import { ConfirmClose } from "./confirm-close";
import { IssueList } from "./issue-list";

// The guard's issues read like a scan, so the same rows can show them.
const asVerdicts = (guard: GuardState): Verdict[] =>
  guard.issues.map((issue) => ({
    id: issue.check,
    status: guard.status === "unverified" ? "unverified" : "fail",
    apps: issue.apps,
    ...(issue.displayCount === undefined ? {} : { displayCount: issue.displayCount }),
    ...(issue.threats ? { threats: issue.threats } : {}),
  }));

export function GuardModal() {
  const { t } = useTranslation();
  const guard = useGuardStore((state) => state.guard);
  const [isLeaving, setIsLeaving] = useState(false);
  const [confirming, setConfirming] = useState<readonly AppIssue[]>([]);
  const check = useMutation(guardCheckMutation());
  const step = useShownStep();
  const resync = useSessionResync();
  const leave = useMutation({
    ...leaveMutation(),
    onSuccess: ({ ok }) => !ok && void resync(),
    onError: () => void resync(),
  });
  const closer = useCloseApps(guard, () => check.mutate());
  const issues = useMemo(() => buildIssues(asVerdicts(guard)), [guard]);

  const count = issues.apps.length + issues.manual.length;
  const [title, description] =
    guard.status === "unverified"
      ? (["securityGuard.titleUnverified", "securityGuard.descUnverified"] as const)
      : issues.manual.length === 0
        ? (["securityGuard.titleClose", "securityGuard.descClose"] as const)
        : (["securityGuard.titleFix", "securityGuard.descFix"] as const);

  return (
    <AlertDialog open={guard.status !== "clear"}>
      <AlertDialogContent className="gap-0 p-8 data-[size=default]:sm:max-w-lg short:p-6">
        {isLeaving ? (
          <>
            <AlertDialogTitle className="text-section font-semibold">
              {t("securityGuard.leaveTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-2 text-base">
              {t("securityGuard.leaveBody")}
            </AlertDialogDescription>
            <div className="mt-8 flex justify-end gap-3 short:mt-6">
              <Button variant="outline" className="h-10 px-4" onClick={() => setIsLeaving(false)}>
                {t("securityGuard.stay")}
              </Button>
              <Button
                variant="destructive"
                className="h-10 bg-destructive px-4 text-destructive-foreground hover:bg-destructive-hover"
                disabled={leave.isPending}
                onClick={() => step && leave.mutate(step)}
              >
                {t("securityGuard.leave")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <AlertDialogTitle className="text-section font-semibold">
              {t(title, { count })}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-2 text-base">
              {t(description, { count })}
            </AlertDialogDescription>
            <div className="mt-6 max-h-72 overflow-y-auto rounded-lg border empty:hidden short:mt-4 short:max-h-60">
              <IssueList
                apps={issues.apps}
                manual={issues.manual}
                unverified={issues.unverified}
                rows={closer.rows}
                disabled={closer.isClosing}
                onClose={(app) => setConfirming([app])}
              />
            </div>
            <div className="mt-8 flex justify-between gap-3 short:mt-6">
              <Button
                variant="ghost"
                className="-ms-3 h-10 px-3 text-muted-foreground"
                onClick={() => setIsLeaving(true)}
              >
                {t("securityGuard.leave")}
              </Button>
              <Button
                className="h-10 px-4"
                disabled={check.isPending || closer.isClosing}
                onClick={() => check.mutate()}
              >
                <Spinner show={check.isPending} />
                {check.isPending ? t("securityGuard.checking") : t("securityGuard.checkAgain")}
              </Button>
            </div>
          </>
        )}
        <ConfirmClose
          apps={confirming}
          onCancel={() => setConfirming([])}
          onConfirm={() => {
            closer.close(confirming);
            setConfirming([]);
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
