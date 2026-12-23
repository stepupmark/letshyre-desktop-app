import { useId } from "react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";

type RoomItem = { id: string; label: string; state: "done" | "current" | "todo" };

export function RoomList({ items }: { items: readonly RoomItem[] }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <SectionTitle id={titleId} size="label">
        {t("room.title")}
      </SectionTitle>
      <ol className="flex flex-col gap-2 text-sm">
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
              {state === "done" && <CheckDraw className="size-4 text-success" />}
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
