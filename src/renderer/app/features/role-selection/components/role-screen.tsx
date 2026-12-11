import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupStep } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Swap } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoleFlow } from "../hooks/use-role-flow";
import { ClarifyStage, ConfirmStage, RoleInputForm } from "./role-stages";
import { SkillsStage } from "./skills-stage";

type StageView = { title?: string; lead?: string; content: ReactNode; actions: ReactNode };

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const formId = useId();
  const profile = useQuery(profileQuery());
  const assignedRole = profile.data?.role ?? null;
  const flow = useRoleFlow(assignedRole);
  const title = t("role.title");

  if (profile.isPending) {
    return (
      <SetupStep centered title={title} status={t("role.loading")} actions={null}>
        <Skeleton className="h-32 rounded-xl" />
      </SetupStep>
    );
  }
  // Without the profile there is no telling whether a role was assigned, so the custom-role
  // form must not stand in for it.
  if (profile.isError) {
    return (
      <SetupStep
        centered
        title={title}
        actions={
          <Button disabled={profile.isFetching} onClick={() => void profile.refetch()}>
            {profile.isFetching && <LoaderCircle aria-hidden className="animate-spin" />}
            {t("role.retry")}
          </Button>
        }
      >
        <Alert variant="destructive">
          <AlertDescription>{t("role.profileFailed")}</AlertDescription>
        </Alert>
      </SetupStep>
    );
  }

  const { current, isBusy } = flow;
  const spinner = isBusy && <LoaderCircle aria-hidden className="animate-spin" />;
  const backButton = (
    <Button variant="ghost" className="h-10 px-3" disabled={isBusy} onClick={flow.back}>
      <ArrowLeft aria-hidden className="rtl:rotate-180" />
      {t("role.back")}
    </Button>
  );

  const view = ((): StageView => {
    if (current.name === "confirm" && assignedRole) {
      return {
        content: (
          <ConfirmStage
            role={assignedRole}
            isBusy={isBusy}
            onKeepRole={() => flow.choose({ custom: false })}
            onChangeRole={() => flow.go({ name: "input" })}
          />
        ),
        actions: null,
      };
    }
    if (current.name === "clarify") {
      return {
        lead: t("role.clarifySub"),
        content: (
          <ClarifyStage
            id={`${formId}-clarify`}
            asked={current.asked}
            suggestions={current.suggestions}
            picked={flow.picked}
            disabled={isBusy}
            onPick={flow.setPicked}
          />
        ),
        actions: (
          <>
            {backButton}
            <Button
              className="h-10 px-4"
              disabled={isBusy || !flow.picked}
              onClick={() => flow.lookUp(flow.picked)}
            >
              {t("role.confirmSelection")}
              {spinner || <ArrowRight aria-hidden className="rtl:rotate-180" />}
            </Button>
          </>
        ),
      };
    }
    if (current.name === "skills") {
      return {
        title: t("role.reviewSkills", { defaultValue: "Review your skills" }),
        content: (
          <SkillsStage
            role={current.role}
            skills={current.skills}
            kept={flow.kept}
            isBusy={isBusy}
            onChange={flow.setKept}
          />
        ),
        actions: (
          <>
            {backButton}
            <Button
              className="h-10 px-4"
              disabled={isBusy}
              onClick={() => flow.choose({ custom: true, role: current.role, skills: flow.kept })}
            >
              {t("languageSelection.continue")}
              {spinner || <ArrowRight aria-hidden className="rtl:rotate-180" />}
            </Button>
          </>
        ),
      };
    }
    return {
      content: (
        <RoleInputForm
          formId={formId}
          inputId={inputId}
          draft={flow.draft}
          error={flow.inputError}
          isBusy={isBusy}
          onDraft={flow.setDraft}
          onSubmit={(event) => {
            event.preventDefault();
            if (!isBusy) flow.submitDraft();
          }}
        />
      ),
      actions: (
        <>
          {assignedRole && backButton}
          <Button type="submit" form={formId} className="h-10 px-4" disabled={isBusy}>
            {flow.isLookingUp ? t("role.checkingRole") : t("role.continueToInterview")}
            {spinner || <ArrowRight aria-hidden className="rtl:rotate-180" />}
          </Button>
        </>
      ),
    };
  })();

  return (
    <SetupStep centered title={view.title ?? title} lead={view.lead} actions={view.actions}>
      <Swap id={current.name} direction={flow.direction}>
        {view.content}
      </Swap>
      {flow.errorKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(flow.errorKey)}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
