import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";
import { ScoreChapter } from "./score-chapter";

type Group = { title: string; items: readonly string[]; tone: "strength" | "gap" | "plain" };

export function ScoreInsights({ groups }: { groups: Group[] }) {
  const { t } = useTranslation();
  const shown = groups.filter((group) => group.items.length > 0);
  if (shown.length === 0) return null;
  return (
    <ScoreChapter id="insights" title={t("scorecard.insights")}>
      <div className="grid gap-8 md:grid-cols-2">
        {shown.map((group) => (
          <div key={group.title} className="flex flex-col gap-3">
            <SectionTitle as="h3" size="label">
              {group.title}
            </SectionTitle>
            <ul className="flex flex-col gap-2.5 text-sm">
              {group.items.map((item, index) => (
                <li key={index} className="flex gap-3 text-pretty">
                  <span
                    aria-hidden
                    className={cn(
                      "mt-2 size-1.5 shrink-0 rounded-full",
                      group.tone === "strength" && "bg-band-strong",
                      group.tone === "gap" && "bg-band-partial",
                      group.tone === "plain" && "bg-muted-foreground",
                    )}
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </ScoreChapter>
  );
}
