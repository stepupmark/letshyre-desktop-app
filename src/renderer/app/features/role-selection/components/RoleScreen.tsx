import { useMutation, useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, LoaderCircle, Lock } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profileQuery } from "@/features/profile";
import { SetupStep, useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Swap } from "@/components/ui/motion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { chooseRoleMutation, lookupRoleMutation, rolePolicyQuery } from "../api/role.queries";
import { roleErrorKey } from "../lib/role-errors";
import { SkillsStage } from "./SkillsStage";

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
  const [inputError, setInputError] = useState<"role.roleRequired" | "role.invalidRole" | null>(
    null,
  );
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
        <Alert>{t("role.profileFailed")}</Alert>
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
    content = (
      <section className="flex items-start gap-4 rounded-xl border bg-card p-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border">
          <BriefcaseBusiness aria-hidden className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm text-muted-foreground">{t("role.interviewingFor")}</p>
          <p className="text-xl font-semibold tracking-tight text-balance">{assignedRole}</p>
          {!canChange && (
            <p className="mt-2 flex items-start gap-2 text-sm text-pretty text-muted-foreground">
              <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t("role.lockedNote")}
            </p>
          )}
        </div>
      </section>
    );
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
      <section className="flex flex-col gap-3">
        <h2 id={`${formId}-clarify`} className="font-semibold">
          {t("role.clarifyTitle", { role: current.asked })}
        </h2>
        <RadioGroup
          aria-labelledby={`${formId}-clarify`}
          value={picked}
          onValueChange={setPicked}
          className="sm:grid-cols-2"
        >
          {current.suggestions.map((suggestion) => (
            <RadioCard key={suggestion} value={suggestion} disabled={isBusy}>
              {suggestion}
            </RadioCard>
          ))}
        </RadioGroup>
      </section>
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
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4 rounded-xl border bg-card p-6"
        onSubmit={(event) => {
          event.preventDefault();
          const role = draft.trim();
          setInputError(role ? null : "role.roleRequired");
          if (role) lookup.mutate(role);
        }}
      >
        <h2 className="font-semibold">{t("role.inputTitle")}</h2>
        <div className="flex max-w-md flex-col gap-2">
          <Label htmlFor={inputId}>{t("role.inputLabel")}</Label>
          <Input
            id={inputId}
            value={draft}
            maxLength={120}
            placeholder={t("role.inputPlaceholder")}
            aria-invalid={inputError !== null}
            aria-describedby={inputError ? `${inputId}-error` : undefined}
            onChange={(event) => setDraft(event.target.value)}
          />
          {inputError && (
            <p id={`${inputId}-error`} className="text-sm text-destructive">
              {t(inputError)}
            </p>
          )}
        </div>
      </form>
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
      {errorKey && <Alert>{t(errorKey)}</Alert>}
    </SetupStep>
  );
}
