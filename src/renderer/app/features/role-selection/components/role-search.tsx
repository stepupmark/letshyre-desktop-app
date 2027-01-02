import { Search, X } from "lucide-react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoleInputError } from "../lib/role-errors";

const EXAMPLES = ["Backend Engineer", "Product Manager", "Data Scientist", "UX Designer"];

type RoleSearchProps = {
  inputId: string;
  draft: string;
  error: RoleInputError | null;
  isBusy: boolean;
  isLookingUp: boolean;
  isFound: boolean;
  onDraft: (value: string) => void;
  onExample: (role: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
};

export function RoleSearch({
  inputId,
  draft,
  error,
  isBusy,
  isLookingUp,
  isFound,
  onDraft,
  onExample,
  onSubmit,
}: RoleSearchProps) {
  const { t } = useTranslation();
  const errorId = `${inputId}-error`;
  return (
    <form noValidate role="search" className="flex flex-col gap-4" onSubmit={onSubmit}>
      <Label htmlFor={inputId} className="sr-only">
        {t("role.inputLabel")}
      </Label>
      <div className="flex gap-3">
        <div className="relative min-w-0 flex-1">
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
            className="h-11.5 rounded-lg ps-10 pe-12 text-base md:text-base [&::-webkit-search-cancel-button]:hidden"
            onChange={(event) => onDraft(event.target.value)}
          />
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
        <Button
          type="submit"
          variant={isFound ? "outline" : "default"}
          disabled={isBusy}
          className="h-11.5 press px-5"
        >
          <Spinner show={isLookingUp} />
          {t("role.findRole")}
        </Button>
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {!draft && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="me-1 text-sm text-muted-foreground">{t("role.examples")}</span>
          {EXAMPLES.map((example) => (
            <Button
              key={example}
              type="button"
              variant="outline"
              disabled={isBusy}
              className="font-normal"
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
