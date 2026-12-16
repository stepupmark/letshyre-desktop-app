import { useQuery } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupBackButton, SetupContinue, SetupStep } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner, Swap } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoleFlow } from "../hooks/use-role-flow";
import { currentRoleQuery } from "../queries/role.queries";
import { ClarifyStage, ConfirmStage, RoleInputForm } from "./role-stages";
import { SkillsStage } from "./skills-stage";

type StageView = {
  title?: string;
  lead?: string;
  leading?: ReactNode;
  back?: ReactNode;
  content: ReactNode;
  actions: ReactNode;
};

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const formId = useId();
  const profile = useQuery(profileQuery());
  const assignedRole = profile.data?.role ?? null;
  const held = useQuery(currentRoleQuery());
  const flow = useRoleFlow(assignedRole, held.data);
  const title = t("role.title");

  if (profile.isPending || held.isPending) {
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
            <Spinner show={profile.isFetching} />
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
  const backButton = (
    <SetupBackButton
      label={current.name === "input" ? t("role.assignedRole") : title}
      disabled={isBusy}
      onClick={flow.back}
    />
  );

  const view = ((): StageView => {
    if (current.name === "confirm" && assignedRole) {
      return {
        content: <ConfirmStage role={assignedRole} isBusy={isBusy} />,
        leading: (
          <>
            <p className="text-sm font-semibold">{t("role.confirmAssigned")}</p>
            <p className="text-sm text-muted-foreground">{t("role.keepRoleHint")}</p>
          </>
        ),
        actions: (
          <>
            <Button variant="outline" disabled={isBusy} onClick={() => flow.go({ name: "input" })}>
              {t("role.no")}
            </Button>
            <SetupContinue pending={isBusy} onClick={() => flow.choose({ custom: false })}>
              {t("role.yes")}
            </SetupContinue>
          </>
        ),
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
        back: backButton,
        actions: (
          <SetupContinue
            pending={isBusy}
            disabled={!flow.picked}
            onClick={() => flow.lookUp(flow.picked)}
          >
            {t("role.confirmSelection")}
          </SetupContinue>
        ),
      };
    }
    if (current.name === "skills") {
      return {
        title: t("role.reviewSkills"),
        content: (
          <SkillsStage
            role={current.role}
            skills={current.skills}
            kept={flow.kept}
            isBusy={isBusy}
            onChange={flow.setKept}
          />
        ),
        back: backButton,
        actions: (
          <SetupContinue
            pending={isBusy}
            onClick={() => flow.choose({ custom: true, role: current.role, skills: flow.kept })}
          />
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
      back: assignedRole ? backButton : undefined,
      actions: (
        <SetupContinue type="submit" form={formId} pending={isBusy}>
          {t("role.continueToInterview")}
        </SetupContinue>
      ),
    };
  })();

  return (
    <SetupStep
      centered
      title={view.title ?? title}
      lead={view.lead}
      status={flow.isLookingUp ? t("role.checkingRole") : undefined}
      error={flow.errorKey ? t(flow.errorKey) : null}
      leading={view.leading}
      back={view.back}
      busy={isBusy}
      actions={view.actions}
    >
      <Swap id={current.name} direction={flow.direction}>
        {view.content}
      </Swap>
    </SetupStep>
  );
}
