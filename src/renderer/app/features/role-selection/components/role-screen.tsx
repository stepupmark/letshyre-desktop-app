import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupContinue, SetupStep } from "@/features/setup";
import { Spinner } from "@/components/motion";
import { Panel } from "@/components/panel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoleFlow } from "../hooks/use-role-flow";
import { currentRoleQuery } from "../queries/role.queries";
import { AssignedSkills } from "./assigned-skills";
import { CustomRole } from "./custom-role";
import { RoleCard } from "./role-card";

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const formId = useId();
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
      <SetupStep title={t("role.title")} actions={<SetupContinue disabled />}>
        <Alert variant="destructive">
          <AlertDescription className="flex flex-col items-start gap-3">
            {t("role.profileFailed")}
            <Button
              variant="outline"
              disabled={profile.isFetching}
              onClick={() => void profile.refetch()}
            >
              <Spinner show={profile.isFetching} />
              {t("role.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </SetupStep>
    );
  }

  const { current, isBusy, kept } = flow;
  const chosen =
    current.name === "clarify" ? flow.options : current.name === "skills" ? current : null;
  const custom = <CustomRole flow={flow} formId={formId} inputId={inputId} />;

  return (
    <SetupStep
      title={t("role.title")}
      lead={t("role.inputSub")}
      status={flow.isLookingUp ? t("role.checkingRole") : undefined}
      error={flow.errorKey && t(flow.errorKey)}
      busy={isBusy}
      actions={
        current.name === "input" ? (
          <SetupContinue type="submit" form={formId} pending={isBusy} arrow={false}>
            {t("role.findRole")}
          </SetupContinue>
        ) : (
          <SetupContinue
            pending={isBusy}
            disabled={
              current.name !== "confirm" &&
              (!chosen || (chosen.skills.length > 0 && kept.length === 0))
            }
            onClick={() => {
              if (current.name === "confirm") flow.choose({ custom: false });
              else if (chosen) flow.choose({ custom: true, role: chosen.role, skills: kept });
            }}
          />
        )
      }
    >
      {assignedRole ? (
        <RadioGroup
          aria-label={t("role.title")}
          className="gap-3.5"
          value={current.name === "confirm" ? "assigned" : "other"}
          onValueChange={(value) => flow.go({ name: value === "assigned" ? "confirm" : "input" })}
        >
          <RoleCard
            value="assigned"
            selected={current.name === "confirm"}
            disabled={isBusy}
            title={assignedRole}
            note={t("role.profileRole")}
          >
            <AssignedSkills role={assignedRole} isBusy={isBusy} />
          </RoleCard>
          <RoleCard
            value="other"
            selected={current.name !== "confirm"}
            disabled={isBusy}
            title={t("role.otherRole")}
            {...(current.name === "confirm" ? { note: t("role.otherRoleNote") } : {})}
          >
            {custom}
          </RoleCard>
        </RadioGroup>
      ) : (
        <Panel className="px-6 pt-3 pb-6">{custom}</Panel>
      )}
    </SetupStep>
  );
}
