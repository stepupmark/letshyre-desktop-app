import { useTranslation } from "react-i18next";
import { Panel, PanelHeader } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";

type Group = { title: string; items: readonly string[] };

export function ScoreInsights({ groups }: { groups: Group[] }) {
  const { t } = useTranslation();
  const shown = groups.filter((group) => group.items.length > 0);
  if (shown.length === 0) return null;
  return (
    <Panel aria-labelledby="insights">
      <PanelHeader titleId="insights" title={t("scorecard.insights")} />
      <div className="grid gap-x-12 gap-y-6 px-6 py-5 md:grid-cols-2">
        {shown.map((group) => (
          <div key={group.title}>
            <SectionTitle as="h3" size="label" className="text-sm">
              {group.title}
            </SectionTitle>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 ps-5 text-sm marker:text-faint-foreground">
              {group.items.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Panel>
  );
}
