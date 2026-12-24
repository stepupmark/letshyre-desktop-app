import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Fill } from "@/components/motion";
import { Panel, PanelHeader } from "@/components/panel";

type Part = { key: string; label: string; score: number | null; note?: string | null };

type ScoreBarsProps = { title: string; parts: Part[]; play: boolean };

export function ScoreBars({ title, parts, play }: ScoreBarsProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Panel aria-labelledby={titleId} className="only:col-span-full">
      <PanelHeader titleId={titleId} title={title} />
      <ul className="flex flex-col gap-4 px-6 py-5 text-sm">
        {parts.map(({ key, label, score, note }) => (
          <li
            key={key}
            className="grid min-h-6 grid-cols-[10rem_minmax(0,1fr)_auto] items-center gap-x-5"
          >
            <span>
              {label}
              {note && <span className="block text-note text-muted-foreground">{note}</span>}
            </span>
            <Fill
              amount={(score ?? 0) / 100}
              play={play}
              className="h-1.5 rounded-full bg-muted"
              fillClassName="rounded-full bg-brand"
            />
            {score === null ? (
              <span className="text-muted-foreground">{t("scorecard.partNotScored")}</span>
            ) : (
              <span className="min-w-7 text-end font-figures font-medium">{score}</span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
