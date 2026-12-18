import { CircleCheck, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { IpcEventPayload } from "@shared/ipc/contract";
import { subscribe } from "@/lib/ipc-client";

export type Health = IpcEventPayload<"interview.health">;

const SAVED_SHOWN_MS = 4000;

export type InterviewHealth = { health: Health; saved: number | null };

// Lives above the question panel, which remounts for every question.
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

export function HealthStatus({ health, practice }: { health: Health; practice: boolean }) {
  const { t } = useTranslation();
  const problems = (
    [
      !health.online && "interviewWindow.statusOffline",
      !health.camera && "interviewWindow.statusCamera",
      !health.recording && "interviewWindow.statusRecording",
      !health.scanner && "interviewWindow.statusScanner",
    ] as const
  ).filter((problem) => problem !== false);

  return (
    <div role="status" className="text-sm">
      {problems.length > 0 ? (
        <ul className="flex flex-col gap-2 font-medium text-warning">
          {problems.map((problem) => (
            <li key={problem} className="flex gap-2 text-pretty">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t(problem)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex gap-2 text-pretty text-muted-foreground">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          {t(practice ? "practice.statusReady" : "interviewWindow.statusGood")}
        </p>
      )}
    </div>
  );
}

export function SavedNotice({ saved }: { saved: number | null }) {
  const { t } = useTranslation("questions");
  return (
    <p role="status" className="flex items-center gap-1.5 text-sm text-success empty:hidden">
      {saved !== null && (
        <>
          <CircleCheck aria-hidden className="size-3.5" />
          {t("shell.answerSubmitted", {
            number: saved,
            defaultValue: "Answer to question {number} submitted",
          })}
        </>
      )}
    </p>
  );
}
