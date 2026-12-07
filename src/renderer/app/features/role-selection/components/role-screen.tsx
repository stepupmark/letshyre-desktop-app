import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupStep } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Swap } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { rolePolicyQuery } from "../queries/role.queries";
import { useRoleFlow } from "../hooks/use-role-flow";
import { ClarifyStage, ConfirmStage, RoleInputForm } from "./role-stages";
import { SkillsStage } from "./skills-stage";

type StageView = { lead: string; content: ReactNode; actions: ReactNode };

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const formId = useId();
  const profile = useQuery(profileQuery());
  const assignedRole = profile.data?.role ?? null;
  // Locked until the server says otherwise; main refuses a change either way.
  const canChange = useQuery(rolePolicyQuery()).data?.canChange === true;
  const flow = useRoleFlow(assignedRole);
  const title = t("role.title");

  if (profile.isPending) {
    return (
      <SetupStep title={title} status={t("role.loading")} actions={null}>
        <Skeleton className="h-32 rounded-xl" />
      </SetupStep>
    );
  }
  // Without the profile there is no telling whether a role was assigned, so the custom-role
  // form must not stand in for it.
  if (profile.isError) {
    return (
      <SetupStep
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
    <Button variant="ghost" disabled={isBusy} onClick={flow.back}>
      {t("role.back")}
    </Button>
  );

  const view = ((): StageView => {
    if (current.name === "confirm" && assignedRole) {
      return {
        lead: t("role.sidebarDesc"),
        content: <ConfirmStage role={assignedRole} canChange={canChange} />,
        actions: (
          <>
            {canChange && (
              <Button
                variant="outline"
                disabled={isBusy}
                onClick={() => flow.go({ name: "input" })}
              >
                {t("role.no")}
              </Button>
            )}
            <Button disabled={isBusy} onClick={() => flow.choose({ custom: false })}>
              {spinner}
              {t("role.yes")}
            </Button>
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
        actions: (
          <>
            {backButton}
            <Button disabled={isBusy || !flow.picked} onClick={() => flow.lookUp(flow.picked)}>
              {spinner}
              {t("role.confirmSelection")}
            </Button>
          </>
        ),
      };
    }
    if (current.name === "skills") {
      return {
        lead: t("role.skillsSub"),
        content: (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">{t("role.skillsTitle", { role: current.role })}</h2>
            <SkillsStage
              skills={current.skills}
              kept={flow.kept}
              isBusy={isBusy}
              onChange={flow.setKept}
            />
          </section>
        ),
        actions: (
          <>
            {backButton}
            <Button
              disabled={isBusy}
              onClick={() => flow.choose({ custom: true, role: current.role, skills: flow.kept })}
            >
              {spinner}
              {t("languageSelection.continue")}
            </Button>
          </>
        ),
      };
    }
    return {
      lead: t("role.inputSub"),
      content: (
        <RoleInputForm
          formId={formId}
          inputId={inputId}
          draft={flow.draft}
          error={flow.inputError}
          onDraft={flow.setDraft}
          onSubmit={(event) => {
            event.preventDefault();
            flow.submitDraft();
          }}
        />
      ),
      actions: (
        <>
          {assignedRole && backButton}
          <Button type="submit" form={formId} disabled={isBusy}>
            {flow.isLookingUp && <LoaderCircle aria-hidden className="animate-spin" />}
            {flow.isLookingUp ? t("role.checkingRole") : t("role.continueToInterview")}
          </Button>
        </>
      ),
    };
  })();

  return (
    <SetupStep title={title} lead={view.lead} actions={view.actions}>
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
