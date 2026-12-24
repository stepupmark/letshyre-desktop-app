import { List, Mic, PencilLine } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Panel, PanelHeader } from "@/components/panel";
import { Button } from "@/components/ui/button";

const QUESTIONS = [
  { label: "dashboard.practiceChoice", icon: List },
  { label: "dashboard.practiceWritten", icon: PencilLine },
  { label: "dashboard.practiceVoice", icon: Mic },
] as const;

type PracticePanelProps = { disabled: boolean; starting: boolean; onStart: () => void };

export function PracticePanel({ disabled, starting, onStart }: PracticePanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <Panel aria-labelledby={titleId} className="flex flex-col">
      <PanelHeader titleId={titleId} title={t("dashboard.practiceTitle")} />
      <div className="flex flex-1 flex-col px-6 py-5 text-sm short:py-4">
        <p className="text-muted-foreground">{t("dashboard.practiceNote")}</p>
        <ul className="my-5 flex flex-col gap-3 short:my-4 short:gap-2">
          {QUESTIONS.map(({ label, icon: Icon }) => (
            <li key={label} className="flex items-center gap-3">
              <Icon aria-hidden strokeWidth={1.75} className="size-4.5 text-brand-text" />
              {t(label)}
            </li>
          ))}
        </ul>
        <Button
          variant="outline"
          className="mt-auto h-10 w-full"
          disabled={disabled}
          onClick={onStart}
        >
          <Spinner show={starting} />
          {t("dashboard.practice")}
        </Button>
      </div>
    </Panel>
  );
}
