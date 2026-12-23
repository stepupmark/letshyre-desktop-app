import { ChevronRight, CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CheckGrid } from "./check-grid";

export function PassedChecks({
  passed,
  allClear,
}: {
  passed: readonly Verdict[];
  allClear: boolean;
}) {
  const { t } = useTranslation();
  const ids = passed.map((verdict) => verdict.id);
  if (ids.length === 0) return null;
  if (allClear) return <CheckGrid ids={ids} passed />;

  return (
    <Collapsible className="border-y">
      <CollapsibleTrigger className="group flex min-h-12 w-full items-center gap-2.5 rounded-md text-start text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring">
        <CircleCheck aria-hidden className="size-4 text-success" />
        {t("preflightIssues.passed", { count: ids.length })}
        <ChevronRight
          aria-hidden
          className="ms-auto size-4 text-muted-foreground transition-transform group-data-panel-open:rotate-90 rtl:-scale-x-100"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2 pb-5">
        <CheckGrid ids={ids} passed />
      </CollapsibleContent>
    </Collapsible>
  );
}
