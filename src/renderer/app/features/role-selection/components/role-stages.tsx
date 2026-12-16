import { useQuery } from "@tanstack/react-query";
import { useId, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioCard } from "@/components/radio-card";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Loading } from "@/components/loading";
import type { RoleInputError } from "../lib/role-errors";
import { assignedSkillsQuery } from "../queries/role.queries";

export function ConfirmStage({ role, isBusy }: { role: string; isBusy: boolean }) {
  const { t } = useTranslation();
  const roleId = useId();
  const skillsId = useId();
  const lookup = useQuery(assignedSkillsQuery(role));
  const skills = lookup.data?.kind === "skills" ? lookup.data.skills : [];

  return (
    <section aria-labelledby={roleId} className="rounded-xl border bg-card">
      <header className="flex flex-col gap-1 border-b px-5 py-5 sm:px-8">
        <p className="text-sm font-medium text-muted-foreground">{t("role.assignedRole")}</p>
        <SectionTitle id={roleId} className="wrap-anywhere">
          {role}
        </SectionTitle>
      </header>
      <section aria-labelledby={skillsId} className="grid gap-4 px-5 py-6 sm:px-8">
        <SectionTitle as="h3" id={skillsId} size="label">
          {t("role.assignedSkillsTitle")}
        </SectionTitle>
        {skills.length > 0 ? (
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {skills.map((skill) => (
              <li key={skill} className="flex items-center gap-2.5">
                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand" />
                <span className="min-w-0 wrap-anywhere">{skill}</span>
              </li>
            ))}
          </ul>
        ) : lookup.isFetching ? (
          <Loading
            label={t("role.assignedSkillsLoading")}
            className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="hidden h-4 w-28 sm:block" />
            <Skeleton className="hidden h-4 w-36 lg:block" />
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
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  return (
    <form
      id={formId}
      noValidate
      className="flex flex-col gap-3 rounded-xl border bg-card p-6 sm:p-8"
      onSubmit={onSubmit}
    >
      <Label htmlFor={inputId} className="text-base font-semibold">
        {t("role.inputTitle")}
      </Label>
      <p id={hintId} className="-mt-1 text-sm text-pretty text-muted-foreground">
        {t("role.inputSub")}
      </p>
      <Input
        id={inputId}
        value={draft}
        disabled={isBusy}
        maxLength={120}
        placeholder={t("role.inputPlaceholder")}
        aria-invalid={error !== null}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        className="h-12 rounded-lg bg-background px-4 text-base"
        onChange={(event) => onDraft(event.target.value)}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      <p className="text-sm text-pretty text-muted-foreground">{t("role.examplesHint")}</p>
    </form>
  );
}
