import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { IpcEventPayload } from "@shared/ipc/contract";
import { subscribe } from "@/lib/ipc-client";
import { cn } from "@/lib/cn";

type Health = IpcEventPayload<"interview.health">;

const SAVED_SHOWN_MS = 4000;

export type InterviewHealth = { health: Health; saved: number | null };

// Main's view of the connection, camera and recording, plus a tick when an answer is taken.
// It lives above the question, which remounts for every new one.
export function useInterviewHealth(questionNumber: number): InterviewHealth {
  const [health, setHealth] = useState<Health>({
    online: true,
    camera: true,
    recording: true,
    scanner: true,
  });
  const [seen, setSeen] = useState(questionNumber);
  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => subscribe("interview.health", setHealth), []);

  if (questionNumber !== seen) {
    setSeen(questionNumber);
    if (questionNumber > seen && seen > 0) setSaved(seen);
  }
  useEffect(() => {
    if (saved === null) return undefined;
    const timer = setTimeout(() => setSaved(null), SAVED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  return { health, saved };
}

export function StatusLine({ health, saved, practice }: InterviewHealth & { practice: boolean }) {
  const { t } = useTranslation();
  const { t: tQuestions } = useTranslation("questions");
  const problems = (
    [
      !health.online && "interviewWindow.statusOffline",
      !health.camera && "interviewWindow.statusCamera",
      !health.recording && "interviewWindow.statusRecording",
      !health.scanner && "interviewWindow.statusScanner",
    ] as const
  ).filter((problem) => problem !== false);
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-sm">
      <div
        role="status"
        className={cn(
          "flex flex-wrap items-baseline gap-x-3 gap-y-0.5",
          problems.length ? "font-medium text-warning" : "text-muted-foreground",
        )}
      >
        {problems.length ? (
          problems.map((problem) => (
            <span className="inline-flex items-baseline gap-1.5" key={problem}>
              <span aria-hidden className="size-1.5 shrink-0 self-center rounded-full bg-warning" />
              {t(problem)}
            </span>
          ))
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-success" />
            {t(practice ? "practice.statusReady" : "interviewWindow.statusGood")}
          </span>
        )}
      </div>
      <p role="status" className="flex items-center gap-1.5 text-success empty:hidden">
        {saved !== null && (
          <>
            <CircleCheck aria-hidden className="size-3.5" />
            {tQuestions("shell.answerSubmitted", {
              number: saved,
              defaultValue: "Answer to question {number} submitted",
            })}
          </>
        )}
      </p>
    </div>
  );
}
