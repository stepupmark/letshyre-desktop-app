import { LoaderCircle, Search, X } from "lucide-react";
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
  isLookingUp: boolean;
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
  isLookingUp,
  onDraft,
  onExample,
  onSubmit,
}: RoleSearchProps) {
  const { t } = useTranslation();
  const errorId = `${inputId}-error`;
  return (
    <form id={formId} noValidate role="search" className="flex flex-col gap-4" onSubmit={onSubmit}>
      <Label htmlFor={inputId} className="sr-only">
        {t("role.inputLabel")}
      </Label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-faint-foreground"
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
          className="h-11.5 rounded-lg bg-subtle ps-10 pe-12 text-sm transition-[background-color,border-color,box-shadow] duration-200 ease-(--ease-out) focus-visible:border-foreground/30 focus-visible:bg-card focus-visible:ring-foreground/5 md:text-sm [&::-webkit-search-cancel-button]:hidden"
          onChange={(event) => onDraft(event.target.value)}
        />
        {isLookingUp && (
          <LoaderCircle
            aria-hidden
            className="absolute end-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
          />
        )}
        {draft && !isBusy && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("role.clearInput")}
            className="absolute end-2.5 top-1/2 size-6 -translate-y-1/2 rounded-full text-muted-foreground hover:bg-subtle-hover"
            onClick={() => {
              onDraft("");
              document.getElementById(inputId)?.focus();
            }}
          >
            <X aria-hidden className="size-3.5" />
          </Button>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {!draft && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="me-1 text-xs text-faint-foreground">{t("role.examples")}</span>
          {EXAMPLES.map((example) => (
            <Button
              key={example}
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              className="h-7 rounded-sm bg-subtle px-2.5 text-xs font-normal text-muted-foreground hover:bg-subtle-hover hover:text-foreground active:scale-[0.982]"
              onClick={() => onExample(example)}
            >
              {example}
            </Button>
          ))}
        </div>
      )}
    </form>
  );
}
