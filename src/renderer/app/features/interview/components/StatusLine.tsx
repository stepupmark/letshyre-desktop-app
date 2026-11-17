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

// Main's view of the connection, camera and recording, plus a tick when an answer is taken.
export function StatusLine({ questionNumber }: { questionNumber: number }) {
  const { t } = useTranslation();
  const [health, setHealth] = useState<Health>({ online: true, camera: true, recording: true });
  const [seen, setSeen] = useState(questionNumber);
  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => subscribe("interview.health", setHealth), []);

  if (questionNumber !== seen) {
    setSeen(questionNumber);
    if (questionNumber > seen) setSaved(seen);
  }
  useEffect(() => {
    if (saved === null) return;
    const timer = setTimeout(() => setSaved(null), SAVED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  const problem = problemOf(health);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <p role="status" className={cn("flex items-center gap-2", problem && "text-amber-900")}>
        <span
          aria-hidden
          className={cn("size-2 rounded-full", problem ? "bg-amber-500" : "bg-emerald-600")}
        />
        {problem ? t(problem) : t("interviewWindow.statusGood")}
      </p>
      <p role="status" className="flex items-center gap-1.5 font-medium text-primary">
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
