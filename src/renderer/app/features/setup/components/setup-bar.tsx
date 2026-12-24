import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { SessionStep } from "@shared/session/session-machine";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DisplayMenu } from "@/features/display";
import { routeForStep, useSessionResync } from "@/features/session";
import { useShownStep } from "../hooks/use-shown-step";
import { stepsAt } from "../lib/setup-steps";
import { leaveMutation } from "../mutations/setup.mutations";
import { useIdentityStageStore } from "../stores/identity-stage.store";
import { StepTrack } from "./step-track";

export function SetupBar({ step, practice }: { step: SessionStep; practice: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const resync = useSessionResync();
  const shown = useShownStep();
  const identityStage = useIdentityStageStore((state) => state.stage);
  const [leaving, setLeaving] = useState(false);
  const leave = useMutation({
    ...leaveMutation(),
    onSuccess: ({ ok }) => {
      if (ok) void navigate(routeForStep("authenticated"), { replace: true });
      else void resync();
    },
    onError: () => void resync(),
    onSettled: () => setLeaving(false),
  });

  return (
    <header className="sticky top-0 z-20 border-b bg-card [view-transition-name:setup-bar] cramped:static">
      <div className="mx-auto grid min-h-15 max-w-setup grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-8 short:min-h-13.5">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="LetsHyre" className="h-5 w-auto" />
          {practice && (
            <span className="text-sm font-medium text-brand-text max-md:sr-only">
              {t("practice.badge")}
              <span className="sr-only">. {t("practice.setupNote")}</span>
            </span>
          )}
        </div>
        <StepTrack {...stepsAt(step, identityStage)} />
        <div className="flex items-center justify-self-end">
          <DisplayMenu compact />
          <Button variant="outline" className="ms-2 h-8.5 px-3" onClick={() => setLeaving(true)}>
            {t("setupBar.exit")}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={leaving}
        title={t("securityGuard.leaveTitle")}
        body={t("securityGuard.leaveBody")}
        cancelLabel={t("securityGuard.stay")}
        confirmLabel={t("securityGuard.leave")}
        tone="destructive"
        pending={leave.isPending}
        onCancel={() => setLeaving(false)}
        onConfirm={() => shown && leave.mutate(shown)}
      />
    </header>
  );
}
