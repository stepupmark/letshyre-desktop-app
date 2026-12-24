import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import type { useRoleFlow } from "../hooks/use-role-flow";
import { RoleMatches } from "./role-matches";
import { RoleSearch } from "./role-search";
import { SkillPicker } from "./skill-picker";

type CustomRoleProps = { flow: ReturnType<typeof useRoleFlow>; formId: string; inputId: string };

function LoadingChips({ label }: { label: string }) {
  return (
    <Loading label={label} className="flex gap-2">
      <Skeleton className="h-8.5 w-32" />
      <Skeleton className="h-8.5 w-36" />
      <Skeleton className="h-8.5 w-28" />
    </Loading>
  );
}

export function CustomRole({ flow, formId, inputId }: CustomRoleProps) {
  const { t } = useTranslation();
  const clarifyId = useId();
  const { current, isBusy } = flow;
  const skills = current.name === "skills" ? current.skills : flow.options?.skills;

  return (
    <div className="flex flex-col gap-4.5 pt-3">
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
      {flow.isLookingUp ? (
        <LoadingChips label={t("role.checkingRole")} />
      ) : (
        <>
          {current.name === "clarify" && (
            <RoleMatches
              id={clarifyId}
              asked={current.asked}
              suggestions={current.suggestions}
              picked={flow.picked}
              disabled={isBusy}
              onPick={flow.pick}
            />
          )}
          {current.name === "clarify" && flow.isLoadingSkills && (
            <LoadingChips label={t("role.loadingSkills")} />
          )}
          {(current.name === "clarify" || current.name === "skills") && skills && (
            <SkillPicker skills={skills} kept={flow.kept} isBusy={isBusy} onChange={flow.setKept} />
          )}
        </>
      )}
    </div>
  );
}
