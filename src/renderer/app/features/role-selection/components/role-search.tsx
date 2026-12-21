import { Search, X } from "lucide-react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoleInputError } from "../lib/role-errors";

const EXAMPLES = ["Backend Engineer", "Product Manager", "Data Scientist", "UX Designer"];

type RoleSearchProps = {
  formId: string;
  inputId: string;
  draft: string;
  error: RoleInputError | null;
  isBusy: boolean;
  onDraft: (value: string) => void;
  onExample: (role: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
};

export function RoleSearch({
  formId,
  inputId,
  draft,
  error,
  isBusy,
  onDraft,
  onExample,
  onSubmit,
}: RoleSearchProps) {
  const { t } = useTranslation();
  const errorId = `${inputId}-error`;
  return (
    <form id={formId} noValidate role="search" className="flex flex-col gap-3" onSubmit={onSubmit}>
      <Label htmlFor={inputId} className="sr-only">
        {t("role.inputLabel")}
      </Label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id={inputId}
          type="search"
          value={draft}
          disabled={isBusy}
          maxLength={120}
          autoComplete="off"
          placeholder={t("role.inputPlaceholder")}
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          className="h-12 rounded-lg bg-card ps-11 pe-12 text-base [&::-webkit-search-cancel-button]:hidden"
          onChange={(event) => onDraft(event.target.value)}
        />
        {draft && !isBusy && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("role.clearInput")}
            className="absolute end-2.5 top-1/2 -translate-y-1/2"
            onClick={() => {
              onDraft("");
              document.getElementById(inputId)?.focus();
            }}
          >
            <X aria-hidden />
          </Button>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">{t("role.examples")}</span>
        {EXAMPLES.map((example) => (
          <Button
            key={example}
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            className="font-normal"
            onClick={() => onExample(example)}
          >
            {example}
          </Button>
        ))}
      </div>
    </form>
  );
}
