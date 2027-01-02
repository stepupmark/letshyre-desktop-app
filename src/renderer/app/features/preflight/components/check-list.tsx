import { CircleCheck, CircleDashed } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import { FactRow } from "@/components/fact-row";
import { Panel } from "@/components/panel";
import { CHECK_COPY, SHOWN_CHECKS } from "../lib/check-copy";

// The scan reports once at the end, so every check waits and clears together.
export function CheckList({ clear }: { clear: boolean }) {
  const { t } = useTranslation();
  return (
    <Panel>
      <ul>
        {SHOWN_CHECKS.map(({ id, icon: Icon }) => (
          <li key={id} className="border-t first:border-t-0">
            <FactRow
              icon={<Icon aria-hidden strokeWidth={1.75} />}
              label={t(CHECK_COPY[id].title)}
              end={
                clear ? (
                  <CircleCheck
                    aria-hidden
                    strokeWidth={1.75}
                    className="size-5 animate-in text-success duration-(--duration-slow) fade-in-0"
                  />
                ) : (
                  <CircleDashed aria-hidden strokeWidth={1.75} className="size-5 text-input" />
                )
              }
            >
              {t(CHECK_COPY[id][clear ? "clear" : "why"])}
            </FactRow>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function AlreadyClear({ verdicts }: { verdicts: readonly Verdict[] }) {
  const { t } = useTranslation();
  const passed = new Set(
    verdicts.filter(({ status }) => status === "pass").map((verdict) => verdict.id),
  );
  const names = SHOWN_CHECKS.filter(({ id }) => passed.has(id)).map(({ id }) =>
    t(CHECK_COPY[id].title),
  );
  if (names.length === 0) return null;
  return (
    <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground short:mt-3">
      <CircleCheck aria-hidden strokeWidth={1.75} className="size-4.5 shrink-0 text-success" />
      {t("preflight.alreadyClear", { names: names.join(", ") })}
    </p>
  );
}
