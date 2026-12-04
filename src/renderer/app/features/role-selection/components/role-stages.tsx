import { BriefcaseBusiness, Lock } from "lucide-react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioCard } from "@/components/radio-card";
import { RadioGroup } from "@/components/ui/radio-group";

// What each role stage shows; RoleScreen keeps the state and the buttons.

export type RoleInputError = "role.roleRequired" | "role.invalidRole";

export function ConfirmStage({ role, canChange }: { role: string; canChange: boolean }) {
  const { t } = useTranslation();
  return (
    <section className="flex items-start gap-4 rounded-xl border bg-card p-6">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border">
        <BriefcaseBusiness aria-hidden className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm text-muted-foreground">{t("role.interviewingFor")}</p>
        <p className="text-xl font-semibold tracking-tight text-balance">{role}</p>
        {!canChange && (
          <p className="mt-2 flex items-start gap-2 text-sm text-pretty text-muted-foreground">
            <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("role.lockedNote")}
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
    <section className="flex flex-col gap-3">
      <h2 id={id} className="font-semibold">
        {t("role.clarifyTitle", { role: asked })}
      </h2>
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
  onDraft: (value: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
};

export function RoleInputForm({
  formId,
  inputId,
  draft,
  error,
  onDraft,
  onSubmit,
}: RoleInputFormProps) {
  const { t } = useTranslation();
  return (
    <form
      id={formId}
      noValidate
      className="flex flex-col gap-4 rounded-xl border bg-card p-6"
      onSubmit={onSubmit}
    >
      <h2 className="font-semibold">{t("role.inputTitle")}</h2>
      <div className="flex max-w-md flex-col gap-2">
        <Label htmlFor={inputId}>{t("role.inputLabel")}</Label>
        <Input
          id={inputId}
          value={draft}
          maxLength={120}
          placeholder={t("role.inputPlaceholder")}
          aria-invalid={error !== null}
          aria-describedby={error ? `${inputId}-error` : undefined}
          onChange={(event) => onDraft(event.target.value)}
        />
        {error && (
          <p id={`${inputId}-error`} className="text-sm text-destructive">
            {t(error)}
          </p>
        )}
      </div>
    </form>
  );
}
