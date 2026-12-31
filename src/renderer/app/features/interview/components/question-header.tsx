import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { cn } from "@/lib/cn";
import type { ClockProps } from "../hooks/use-time-left";
import { QUESTION_TYPE, questionTypeOf } from "../lib/answer-kind";
import { Countdown } from "./countdown";

type QuestionHeaderProps = {
  view: InterviewView;
  clock: ClockProps;
  // An answer has been on its way long enough to say what the clock is doing.
  waiting: boolean;
  arrived: boolean;
};

// Stays mounted while the questions change, so the clock never jumps.
export function QuestionHeader({ view, clock, waiting, arrived }: QuestionHeaderProps) {
  const { t } = useTranslation();
  const { t: tQuestions } = useTranslation("questions");
  const { questionNumber: number, totalQuestions: total, question } = view;
  return (
    <header className="sticky top-0 z-10 bg-card cramped:static">
      <div className="mx-auto flex min-h-18 w-full max-w-interview flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2.5 sm:px-8 lg:px-12 short:min-h-15.5">
        <p
          key={number}
          className={cn(
            "flex flex-wrap items-baseline gap-x-3 text-sm",
            arrived && "animate-arrive",
          )}
        >
          <span className="font-figures font-semibold">
            {total === null
              ? t("interviewWindow.question", { number })
              : t("interviewWindow.questionOf", { number, total })}
          </span>
          {question && (
            // The question's own heading says it again for screen readers.
            <span aria-hidden className="text-muted-foreground">
              {tQuestions(QUESTION_TYPE[questionTypeOf(question)])}
            </span>
          )}
        </p>
        <Countdown
          {...clock}
          paused={(waiting || view.connection.state !== "online") && !view.clockRunning}
        />
      </div>
    </header>
  );
}
