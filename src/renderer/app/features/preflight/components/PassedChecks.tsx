import { ChevronRight, CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CHECK_COPY } from "../lib/check-copy";

// Passed checks matter less than what's left to fix, so they fold into one line.
export function PassedChecks({ passed, open }: { passed: readonly Verdict[]; open: boolean }) {
  const { t } = useTranslation();
  if (passed.length === 0) return null;

  return (
    <Collapsible key={String(open)} defaultOpen={open} className="rounded-xl border bg-card">
      <CollapsibleTrigger className="group flex min-h-12 w-full items-center gap-2.5 rounded-xl px-5 text-start text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring">
        <CircleCheck aria-hidden className="size-4 text-success" />
        {t("preflightIssues.passed", { count: passed.length })}
        <ChevronRight
          aria-hidden
          className="ms-auto size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col border-t px-5 py-2">
          {passed.map((verdict) => {
            const copy = CHECK_COPY[verdict.id];
            return (
              <li
                key={verdict.id}
                className="flex items-baseline justify-between gap-4 py-2 text-sm"
              >
                <span>{t(copy.title)}</span>
                <span className="text-end text-muted-foreground">{t(copy.clear)}</span>
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
