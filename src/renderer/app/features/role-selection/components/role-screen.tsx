import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupStep, useAdvance } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Swap } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { chooseRoleMutation, lookupRoleMutation } from "../mutations/role.mutations";
import { rolePolicyQuery } from "../queries/role.queries";
import { roleErrorKey } from "../lib/role-errors";
import { ClarifyStage, ConfirmStage, RoleInputForm, type RoleInputError } from "./role-stages";
import { SkillsStage } from "./skills-stage";

type Stage =
  | { name: "confirm" }
  | { name: "input" }
  | { name: "clarify"; asked: string; suggestions: string[] }
  | { name: "skills"; role: string; skills: string[] };

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const formId = useId();
  const profile = useQuery(profileQuery());
  const assignedRole = profile.data?.role ?? null;
  // Locked until the server says otherwise; main refuses a change either way.
  const canChange = useQuery(rolePolicyQuery()).data?.canChange === true;
  const [stage, setStageState] = useState<Stage | null>(null);
  // Stages move forward unless the candidate goes back; the content slides to match.
  const [direction, setDirection] = useState<1 | -1>(1);
  const setStage = (next: Stage, towards: 1 | -1 = 1) => {
    setDirection(towards);
    setStageState(next);
  };
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState("");
  const [kept, setKept] = useState<string[]>([]);
  const [inputError, setInputError] = useState<RoleInputError | null>(null);
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("rules");

  const lookup = useMutation({
    ...lookupRoleMutation(),
    onSuccess: (result, asked) => {
      if (result.kind === "invalid") {
        setInputError("role.invalidRole");
        setStage({ name: "input" });
      } else if (result.kind === "clarify") {
        setPicked("");
        setStage({ name: "clarify", asked, suggestions: result.suggestions });
      } else {
        setKept(result.skills);
        setStage({ name: "skills", role: result.role, skills: result.skills });
      }
    },
  });
  const choose = useMutation({
    ...chooseRoleMutation(),
    onSuccess: () => advance(),
  });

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

  const first: Stage = assignedRole ? { name: "confirm" } : { name: "input" };
  const current: Stage = stage ?? first;
  // An old error belongs to the stage it happened on.
  const go = (next: Stage, towards: 1 | -1 = 1) => {
    lookup.reset();
    choose.reset();
    setInputError(null);
    setStage(next, towards);
  };
  const back = () => go(current.name === "input" ? first : { name: "input" }, -1);
  const errorKey = lookup.isError
    ? roleErrorKey(lookup.error)
    : choose.isError
      ? roleErrorKey(choose.error)
      : refusalKey;
  const isBusy = lookup.isPending || choose.isPending || isAdvancing;
  const spinner = isBusy && <LoaderCircle aria-hidden className="animate-spin" />;
  const backButton = (
    <Button variant="ghost" disabled={isBusy} onClick={back}>
      {t("role.back")}
    </Button>
  );

  let lead: string;
  let content: ReactNode;
  let actions: ReactNode;

  if (current.name === "confirm" && assignedRole) {
    lead = t("role.sidebarDesc");
    content = <ConfirmStage role={assignedRole} canChange={canChange} />;
    actions = (
      <>
        {canChange && (
          <Button variant="outline" disabled={isBusy} onClick={() => go({ name: "input" })}>
            {t("role.no")}
          </Button>
        )}
        <Button disabled={isBusy} onClick={() => choose.mutate({ custom: false })}>
          {spinner}
          {t("role.yes")}
        </Button>
      </>
    );
  } else if (current.name === "clarify") {
    lead = t("role.clarifySub");
    content = (
      <ClarifyStage
        id={`${formId}-clarify`}
        asked={current.asked}
        suggestions={current.suggestions}
        picked={picked}
        disabled={isBusy}
        onPick={setPicked}
      />
    );
    actions = (
      <>
        {backButton}
        <Button disabled={isBusy || !picked} onClick={() => lookup.mutate(picked)}>
          {spinner}
          {t("role.confirmSelection")}
        </Button>
      </>
    );
  } else if (current.name === "skills") {
    lead = t("role.skillsSub");
    content = (
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t("role.skillsTitle", { role: current.role })}</h2>
        <SkillsStage skills={current.skills} kept={kept} isBusy={isBusy} onChange={setKept} />
      </section>
    );
    actions = (
      <>
        {backButton}
        <Button
          disabled={isBusy}
          onClick={() => choose.mutate({ custom: true, role: current.role, skills: kept })}
        >
          {spinner}
          {t("languageSelection.continue")}
        </Button>
      </>
    );
  } else {
    lead = t("role.inputSub");
    content = (
      <RoleInputForm
        formId={formId}
        inputId={inputId}
        draft={draft}
        error={inputError}
        onDraft={setDraft}
        onSubmit={(event) => {
          event.preventDefault();
          const role = draft.trim();
          setInputError(role ? null : "role.roleRequired");
          if (role) lookup.mutate(role);
        }}
      />
    );
    actions = (
      <>
        {assignedRole && backButton}
        <Button type="submit" form={formId} disabled={isBusy}>
          {lookup.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
          {lookup.isPending ? t("role.checkingRole") : t("role.continueToInterview")}
        </Button>
      </>
    );
  }

  return (
    <SetupStep title={title} lead={lead} actions={actions}>
      <Swap id={current.name} direction={direction}>
        {content}
      </Swap>
      {errorKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(errorKey)}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
