import {
  ArrowRight,
  Check,
  Lightbulb,
  Search,
  ThumbsUp,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Panel } from "@/components/panel";
import { cn } from "@/lib/cn";
import type { ScoreReport } from "@/lib/score-report";
import { SubHeading } from "./chapter";

type ListProps = {
  icon: LucideIcon;
  title: string;
  items: string[];
  marker: LucideIcon;
  tone: "success" | "warning" | "brand";
};

function List({ icon, title, items, marker: Marker, tone }: ListProps) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <SubHeading icon={icon}>{title}</SubHeading>
      <ul className="flex flex-col gap-2.5 text-sm">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2.5">
            <Marker
              aria-hidden
              className={cn(
                "mt-0.5 size-4 shrink-0",
                tone === "success" && "text-success",
                tone === "warning" && "text-warning",
                tone === "brand" && "text-brand-text rtl:-scale-x-100",
              )}
            />
            <span dir="auto">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreInsights({ report }: { report: ScoreReport }) {
  const { t } = useTranslation();
  return (
    <Panel className="grid gap-x-10 gap-y-7 p-6 md:auto-cols-fr md:grid-flow-col short:p-5">
      <List
        icon={ThumbsUp}
        title={t("scorecard.strengths")}
        items={report.strengths}
        marker={Check}
        tone="success"
      />
      <List
        icon={TrendingUp}
        title={t("scorecard.improve")}
        items={report.improve}
        marker={Search}
        tone="warning"
      />
      <List
        icon={Lightbulb}
        title={t("scorecard.recommendations")}
        items={report.recommendations}
        marker={ArrowRight}
        tone="brand"
      />
    </Panel>
  );
}
