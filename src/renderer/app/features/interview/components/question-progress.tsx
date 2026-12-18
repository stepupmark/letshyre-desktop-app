import { useTranslation } from "react-i18next";
import { Fill } from "@/components/motion";
import { cn } from "@/lib/cn";

const MAX_SEGMENTS = 20;

export function QuestionProgress({ number, total }: { number: number; total: number }) {
  const { t } = useTranslation();
  const label = t("interviewWindow.progressLabel");
  const valueText = t("interviewWindow.progressValue", { answered: number - 1, total });
  if (total > MAX_SEGMENTS) {
    return (
      <progress
        aria-label={label}
        aria-valuetext={valueText}
        max={total}
        value={number - 1}
        className="h-1 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:bg-brand"
      />
    );
  }
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={number - 1}
      aria-valuetext={valueText}
      className="flex gap-1"
    >
      {Array.from({ length: total }, (_, index) => (
        <Fill
          key={index}
          amount={index < number ? 1 : 0}
          play={false}
          className="h-1 flex-1 rounded-full bg-border"
          fillClassName={cn(
            "transition-colors duration-(--duration-base)",
            index < number - 1 ? "bg-brand" : "bg-brand/40",
          )}
        />
      ))}
    </div>
  );
}
