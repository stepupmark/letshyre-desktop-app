import { useTranslation } from "react-i18next";
import type { CheckId } from "@shared/policy/scan.schema";
import { CheckDraw } from "@/components/motion";
import { CHECK_COPY } from "../lib/check-copy";

// The scan reports once at the end, so every check waits and ticks off together.
export function CheckGrid({ ids, passed }: { ids: readonly CheckId[]; passed: boolean }) {
  const { t } = useTranslation();
  return (
    <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 short:gap-y-3">
      {ids.map((id) => (
        <li key={id} className="flex gap-2.5">
          <span aria-hidden className="mt-1 grid size-4 shrink-0 place-items-center">
            {passed ? (
              <CheckDraw className="size-4 text-success" />
            ) : (
              <span className="size-1.5 rounded-full bg-faint-foreground" />
            )}
          </span>
          <div className="min-w-0">
            <p className="font-medium">{t(CHECK_COPY[id].title)}</p>
            <p className="text-sm text-muted-foreground">
              {t(passed ? CHECK_COPY[id].clear : CHECK_COPY[id].why)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
