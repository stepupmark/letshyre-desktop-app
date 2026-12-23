import { useTranslation } from "react-i18next";
import { Fill } from "@/components/motion";

// More questions than this and the segments get too thin to count.
const MAX_SEGMENTS = 20;

// Stays mounted while the questions change, so a segment fills as its answer is accepted.
export function QuestionProgress({ number, total }: { number: number; total: number | null }) {
  const { t } = useTranslation();
  const answered = Math.max(0, number - 1);
  return (
    <div className="flex items-center gap-5 px-5 pt-5 sm:px-8 lg:px-12">
      <div className="flex min-w-0 flex-1 gap-1">
        {total !== null &&
          (total <= MAX_SEGMENTS ? (
            Array.from({ length: total }, (_, index) => (
              <Fill
                key={index}
                amount={index < answered ? 1 : 0}
                play={false}
                className="h-1 min-w-0 flex-1 rounded-full bg-border"
                fillClassName="bg-brand"
              />
            ))
          ) : (
            <Fill
              amount={answered / total}
              play={false}
              className="h-1 min-w-0 flex-1 rounded-full bg-border"
              fillClassName="bg-brand"
            />
          ))}
      </div>
      <p className="shrink-0 font-figures text-sm font-medium text-muted-foreground">
        {total === null
          ? t("interviewWindow.question", { number })
          : t("interviewWindow.questionOf", { number, total })}
      </p>
    </div>
  );
}
