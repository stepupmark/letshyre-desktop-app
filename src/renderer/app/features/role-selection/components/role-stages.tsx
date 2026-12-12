import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, CircleAlert, ListChecks, Search } from "lucide-react";
import { useId, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { SetupContinue } from "@/features/setup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioCard } from "@/components/radio-card";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Loading } from "@/components/loading";
import type { RoleInputError } from "../lib/role-errors";
import { assignedSkillsQuery } from "../queries/role.queries";

type ConfirmStageProps = {
  role: string;
  isBusy: boolean;
  onKeepRole: () => void;
  onChangeRole: () => void;
  error: string | null;
};

export function ConfirmStage({ role, isBusy, onKeepRole, onChangeRole, error }: ConfirmStageProps) {
  const { t } = useTranslation();
  const roleId = useId();
  const skillsId = useId();
  const lookup = useQuery(assignedSkillsQuery(role));
  const skills = lookup.data?.kind === "skills" ? lookup.data.skills : [];

  return (
    <section aria-labelledby={roleId} className="overflow-hidden rounded-xl border bg-card">
      <header className="flex items-start gap-4 bg-interview-panel px-5 py-6 text-interview-panel-foreground sm:items-center sm:gap-5 sm:px-8 sm:py-8">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-interview-panel-foreground/15 bg-interview-panel-foreground/10 text-interview-panel-muted sm:size-13">
          <BriefcaseBusiness aria-hidden className="size-5 sm:size-6" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-interview-panel-muted">{t("role.assignedRole")}</p>
          <SectionTitle id={roleId} size="step" className="mt-1 wrap-anywhere">
            {role}
          </SectionTitle>
        </div>
      </header>
      <section aria-labelledby={skillsId} className="grid gap-4 px-5 py-6 sm:px-8">
        <SectionTitle as="h3" id={skillsId} size="label">
          {t("role.assignedSkillsTitle")}
        </SectionTitle>
        {skills.length > 0 ? (
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {skills.map((skill) => (
              <li
                key={skill}
                className="flex min-h-12 items-center gap-3 rounded-lg border bg-background/55 px-3 py-2 text-sm font-medium"
              >
                <span
                  aria-hidden
                  className="grid size-7 shrink-0 place-items-center rounded-md bg-brand-muted text-brand-text"
                >
                  <ListChecks className="size-4" />
                </span>
                <span className="min-w-0 wrap-anywhere">{skill}</span>
              </li>
            ))}
          </ul>
        ) : lookup.isFetching ? (
          <Loading
            label={t("role.assignedSkillsLoading")}
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
          >
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="hidden h-12 rounded-lg sm:block" />
            <Skeleton className="hidden h-12 rounded-lg lg:block" />
          </Loading>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <p role="status" className="text-muted-foreground">
              {t("role.assignedSkillsUnavailable")}
            </p>
            {lookup.isError && (
              <Button
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => void lookup.refetch()}
              >
                {t("role.retry")}
              </Button>
            )}
          </div>
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-4 border-t bg-background/55 px-5 py-4 sm:px-8">
        <div>
          <p className="text-sm font-semibold">{t("role.confirmAssigned")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("role.keepRoleHint")}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:ms-auto sm:w-auto sm:justify-end">
          <Button
            variant="outline"
            className="min-h-11 flex-auto whitespace-normal sm:flex-none"
            disabled={isBusy}
            onClick={onChangeRole}
          >
            {t("role.no")}
          </Button>
          <SetupContinue
            className="min-h-11 flex-auto whitespace-normal sm:flex-none"
            pending={isBusy}
            onClick={onKeepRole}
          >
            {t("role.yes")}
          </SetupContinue>
        </div>
        {error && (
          <p
            role="alert"
            className="flex basis-full items-start gap-2 text-sm text-pretty text-destructive"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

type ClarifyStageProps = {
  id: string;
  asked: string;
  suggestions: string[];
  picked: string;
  disabled: boolean;
  onPick: (value: string) => void;
};

export function ClarifyStage({
  id,
  asked,
  suggestions,
  picked,
  disabled,
  onPick,
}: ClarifyStageProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-7">
      <SectionTitle id={id}>{t("role.clarifyTitle", { role: asked })}</SectionTitle>
      <RadioGroup
        aria-labelledby={id}
        value={picked}
        onValueChange={onPick}
        className="sm:grid-cols-2"
      >
        {suggestions.map((suggestion) => (
          <RadioCard key={suggestion} value={suggestion} disabled={disabled}>
            {suggestion}
          </RadioCard>
        ))}
      </RadioGroup>
    </section>
  );
}

type RoleInputFormProps = {
  formId: string;
  inputId: string;
  draft: string;
  error: RoleInputError | null;
  isBusy: boolean;
  onDraft: (value: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
};

export function RoleInputForm({
  formId,
  inputId,
  draft,
  error,
  isBusy,
  onDraft,
  onSubmit,
}: RoleInputFormProps) {
  const { t } = useTranslation();
  const examples = [
    t("role.exampleEngineering", { defaultValue: "Frontend Developer" }),
    t("role.exampleProduct", { defaultValue: "Product Manager" }),
    t("role.exampleData", { defaultValue: "Data Analyst" }),
  ];
  return (
    <form
      id={formId}
      noValidate
      className="grid overflow-hidden rounded-xl border bg-card md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
      onSubmit={onSubmit}
    >
      <section className="flex flex-col items-start gap-4 bg-interview-panel p-6 text-interview-panel-foreground sm:p-8">
        <span className="grid size-10 place-items-center rounded-lg bg-interview-panel-foreground/10 text-interview-panel-muted">
          <BriefcaseBusiness aria-hidden className="size-5" />
        </span>
        <SectionTitle size="step" className="max-w-64 text-balance">
          {t("role.inputTitle")}
        </SectionTitle>
        <p className="max-w-64 text-sm text-pretty text-interview-panel-muted">
          {t("role.inputSub")}
        </p>
      </section>
      <div className="flex min-w-0 flex-col justify-center gap-3 p-6 sm:p-8">
        <Label htmlFor={inputId} className="font-semibold">
          {t("role.inputLabel")}
        </Label>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={inputId}
            value={draft}
            disabled={isBusy}
            maxLength={120}
            placeholder={t("role.inputPlaceholder")}
            aria-invalid={error !== null}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className="h-12 rounded-lg bg-background ps-12 text-base"
            onChange={(event) => onDraft(event.target.value)}
          />
        </div>
        {error && (
          <p id={`${inputId}-error`} className="text-sm text-destructive">
            {t(error)}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="basis-full text-xs font-medium text-muted-foreground">
            {t("role.examples", { defaultValue: "Try an example" })}
          </span>
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              disabled={isBusy}
              aria-pressed={draft === example}
              onClick={() => onDraft(example)}
              className="min-h-9 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-brand-muted aria-pressed:text-brand-text"
            >
              {example}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
