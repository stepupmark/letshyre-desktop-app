import { Info, LayoutList } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SideSheet } from "@/components/side-sheet";
import { Button } from "@/components/ui/button";
import type { ScoreReport } from "@/lib/score-report";
import { SubHeading } from "./chapter";

export function HowScored({ sections }: { sections: ScoreReport["sections"] }) {
  const { t } = useTranslation();
  const total = sections.reduce((sum, { count }) => sum + count, 0);
  return (
    <SideSheet
      title={t("scorecard.howScored.title")}
      description={t("scorecard.howScored.body")}
      trigger={
        <Button variant="ghost" className="-ms-2.5 font-normal text-muted-foreground">
          <Info aria-hidden />
          {t("scorecard.howScored.open")}
        </Button>
      }
    >
      <section className="flex flex-col gap-3">
        <SubHeading icon={LayoutList}>{t("scorecard.types")}</SubHeading>
        <ul className="flex flex-col gap-3 text-sm">
          {sections.map(({ key, count }) => (
            <li key={key} className="flex items-baseline justify-between gap-3">
              {t(`scorecard.section.${key}`)}
              <span className="text-note text-muted-foreground">
                {t("scorecard.howScored.share", { count, total })}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <p className="rounded-lg bg-subtle p-3 text-sm text-muted-foreground">
        {t("scorecard.howScored.note")}
      </p>
    </SideSheet>
  );
}
