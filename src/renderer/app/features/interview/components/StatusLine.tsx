import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { IpcEventPayload } from "@shared/ipc/contract";
import { subscribe } from "@/lib/ipc-client";
import { cn } from "@/lib/cn";

type Health = IpcEventPayload<"interview.health">;

const SAVED_SHOWN_MS = 4000;

const problemOf = (health: Health) => {
  if (!health.online) return "interviewWindow.statusOffline";
  if (!health.camera) return "interviewWindow.statusCamera";
  if (!health.recording) return "interviewWindow.statusRecording";
  return null;
};

export type InterviewHealth = { health: Health; saved: number | null };

// Main's view of the connection, camera and recording, plus a tick when an answer is taken.
// It lives above the question, which remounts for every new one.
export function useInterviewHealth(questionNumber: number): InterviewHealth {
  const [health, setHealth] = useState<Health>({ online: true, camera: true, recording: true });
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

export function StatusLine({ health, saved }: InterviewHealth) {
  const { t } = useTranslation();
  const problem = problemOf(health);
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-sm">
      <p
        role="status"
        className={cn(
          "flex items-center gap-2",
          problem ? "font-medium text-warning" : "text-muted-foreground",
        )}
      >
        <span
          aria-hidden
          className={cn("size-2 shrink-0 rounded-full", problem ? "bg-warning" : "bg-success")}
        />
        {problem ? t(problem) : t("interviewWindow.statusGood")}
      </p>
      <p role="status" className="flex items-center gap-1.5 text-success empty:hidden">
        {saved !== null && (
          <>
            <CircleCheck aria-hidden className="size-3.5" />
            {t("interviewWindow.saved", { number: saved })}
          </>
        )}
      </p>
    </div>
  );
}
