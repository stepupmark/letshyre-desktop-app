import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupAction, SetupBackButton, SetupContinue, SetupStep } from "@/features/setup";
import { Spinner, Swap, useLeavingProps } from "@/components/motion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { duration, easeOut } from "@/lib/motion";
import { useRoleFlow } from "../hooks/use-role-flow";
import { currentRoleQuery } from "../queries/role.queries";
import { AssignedRole } from "./assigned-role";
import { RoleMatches, RoleMatchesLoading } from "./role-matches";
import { RoleSearch } from "./role-search";
import { RoleStage } from "./role-stage";
import { SkillPicker } from "./skill-picker";

function Below({ id, children }: { id: string; children: ReactNode }) {
  const leaving = useLeavingProps();
  return (
    <m.div
      key={id}
      initial={{ opacity: 0, y: 5 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: duration.slow, ease: easeOut },
      }}
      exit={{ opacity: 0, transition: { duration: duration.fast } }}
      {...leaving}
    >
      {children}
    </m.div>
  );
}

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const formId = useId();
  const clarifyId = useId();
  const profile = useQuery(profileQuery());
  const assignedRole = profile.data?.role ?? null;
  const held = useQuery(currentRoleQuery());
  const flow = useRoleFlow(assignedRole, held.data);

  if (profile.isPending || held.isPending) {
    return (
      <SetupStep title={t("role.title")} status={t("role.loading")} actions={null}>
        <Skeleton className="h-40 rounded-xl" />
      </SetupStep>
    );
  }
  // Without the profile there is no telling whether a role was assigned, so the custom-role
  // search must not stand in for it.
  if (profile.isError) {
    return (
      <SetupStep
        title={t("role.title")}
        actions={
          <SetupAction disabled={profile.isFetching} onClick={() => void profile.refetch()}>
            <Spinner show={profile.isFetching} />
            {t("role.retry")}
          </SetupAction>
        }
      >
        <Alert variant="destructive">
          <AlertDescription>{t("role.profileFailed")}</AlertDescription>
        </Alert>
      </SetupStep>
    );
  }

  const { current, isBusy } = flow;
  const confirming = current.name === "confirm" && assignedRole !== null;
  const error = flow.errorKey ? t(flow.errorKey) : null;

  if (confirming) {
    return (
      <SetupStep
        title={t("role.confirmAssigned")}
        lead={t("role.focusLead")}
        stage={<AssignedRole role={assignedRole} isBusy={isBusy} />}
        error={error}
        busy={isBusy}
        actions={
          <>
            <SetupAction
              variant="outline"
              disabled={isBusy}
              onClick={() => flow.go({ name: "input" })}
            >
              {t("role.no")}
            </SetupAction>
            <SetupContinue pending={isBusy} onClick={() => flow.choose({ custom: false })}>
              {t("role.yes")}
            </SetupContinue>
          </>
        }
      />
    );
  }

  const action =
    current.name === "clarify" ? (
      <SetupContinue
        pending={isBusy}
        disabled={!flow.options || (flow.options.skills.length > 0 && flow.kept.length === 0)}
        onClick={() =>
          flow.options && flow.choose({ custom: true, role: flow.options.role, skills: flow.kept })
        }
      />
    ) : current.name === "skills" ? (
      <SetupContinue
        pending={isBusy}
        disabled={current.skills.length > 0 && flow.kept.length === 0}
        onClick={() => flow.choose({ custom: true, role: current.role, skills: flow.kept })}
      />
    ) : (
      <SetupContinue type="submit" form={formId} pending={isBusy} arrow={false}>
        {t("role.findRole")}
      </SetupContinue>
    );

  // The stage follows the choice: the role being typed, then the one found with what is kept.
  const found =
    current.name === "skills" ? current.role : current.name === "clarify" ? flow.picked : "";
  const typed = flow.draft.trim();
  const shown = found
    ? { role: found, skills: flow.kept }
    : typed
      ? { role: typed, skills: [] }
      : null;

  return (
    <SetupStep
      title={t("role.inputTitle")}
      lead={t("role.inputSub")}
      stage={shown && <RoleStage echo role={shown.role} skills={shown.skills} />}
      status={flow.isLookingUp ? t("role.checkingRole") : undefined}
      error={error}
      back={
        assignedRole ? (
          <SetupBackButton label={t("role.assignedRole")} disabled={isBusy} onClick={flow.back} />
        ) : undefined
      }
      busy={isBusy}
      actions={action}
    >
      <Swap id="custom" direction={flow.direction} className="flex flex-col gap-4">
        <RoleSearch
          formId={formId}
          inputId={inputId}
          draft={flow.draft}
          error={flow.inputError}
          isBusy={isBusy}
          isLookingUp={flow.isLookingUp}
          onDraft={flow.setDraft}
          onExample={flow.lookUpExample}
          onSubmit={(event) => {
            event.preventDefault();
            if (!isBusy) flow.submitDraft();
          }}
        />
        {/* Holds its height so the footer stays put while results come and go. */}
        <div className="min-h-65">
          <AnimatePresence mode="wait" initial={false}>
            {flow.isLookingUp ? (
              <Below id="loading">
                <RoleMatchesLoading />
              </Below>
            ) : current.name === "clarify" ? (
              <Below id={`clarify-${current.asked}`}>
                <div className="flex flex-col gap-4">
                  <RoleMatches
                    id={clarifyId}
                    asked={current.asked}
                    suggestions={current.suggestions}
                    picked={flow.picked}
                    disabled={isBusy}
                    onPick={flow.pick}
                  />
                  <AnimatePresence mode="wait" initial={false}>
                    {flow.options ? (
                      <Below id={`picked-${flow.options.role}`}>
                        <SkillPicker
                          role={flow.options.role}
                          skills={flow.options.skills}
                          kept={flow.kept}
                          isBusy={isBusy}
                          onChange={flow.setKept}
                        />
                      </Below>
                    ) : flow.isLoadingSkills ? (
                      <Below id="picked-loading">
                        <Loading label={t("role.loadingSkills")}>
                          <Skeleton className="h-30 rounded-xl" />
                        </Loading>
                      </Below>
                    ) : null}
                  </AnimatePresence>
                </div>
              </Below>
            ) : current.name === "skills" ? (
              <Below id={`skills-${current.role}`}>
                <SkillPicker
                  role={current.role}
                  skills={current.skills}
                  kept={flow.kept}
                  isBusy={isBusy}
                  onChange={flow.setKept}
                />
              </Below>
            ) : null}
          </AnimatePresence>
        </div>
      </Swap>
    </SetupStep>
  );
}
