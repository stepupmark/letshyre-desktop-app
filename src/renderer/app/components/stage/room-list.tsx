import { useId } from "react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";
import { duration } from "@/lib/motion";

type RoomItem = { id: string; label: string; state: "done" | "current" | "todo" };

export function RoomList({ items, className }: { items: readonly RoomItem[]; className?: string }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn("flex flex-col gap-3 short:gap-2", className)}>
      <SectionTitle id={titleId} size="label">
        {t("room.title")}
      </SectionTitle>
      <ol className="flex flex-col gap-2 text-sm short:gap-1.5">
        {items.map(({ id, label, state }) => (
          <li
            key={id}
            aria-current={state === "current" ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5",
              state === "current" ? "font-medium" : "text-muted-foreground",
            )}
          >
            <span aria-hidden className="grid size-4 shrink-0 place-items-center">
              {state === "done" && (
                <CheckDraw className="size-4 text-success" drawFor={duration.slow} />
              )}
              {state === "current" && <span className="size-2 rounded-full bg-brand" />}
            </span>
            {label}
            {state === "done" && <span className="sr-only">, {t("room.done")}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
