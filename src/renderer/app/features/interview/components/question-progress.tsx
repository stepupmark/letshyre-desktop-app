import { useTranslation } from "react-i18next";
import { Fill } from "@/components/motion";

export function QuestionProgress({ number, total }: { number: number; total: number }) {
  const { t } = useTranslation();
  return (
    <div
      role="progressbar"
      aria-label={t("interviewWindow.progressLabel")}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={number - 1}
      aria-valuetext={t("interviewWindow.progressValue", { answered: number - 1, total })}
    >
      <Fill
        amount={number / total}
        play={false}
        className="h-1 bg-brand-muted"
        fillClassName="bg-brand"
      />
    </div>
  );
}
