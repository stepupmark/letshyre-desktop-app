import { Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

type CountdownProps = { remainingMs: number; receivedAt: number; running: boolean };

const format = (ms: number): string => {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

// Display only: main's own clock decides when time is up.
export function Countdown({ remainingMs, receivedAt, running }: CountdownProps) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    const timer = running ? setInterval(() => setNow(performance.now()), 500) : undefined;
    return () => clearInterval(timer);
  }, [running]);

  const left = running ? Math.max(0, remainingMs - (now - receivedAt)) : remainingMs;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 font-mono text-sm tabular-nums",
        left < 60_000 && "border-destructive-border text-destructive",
      )}
      role="timer"
      aria-label={t("interviewWindow.timeLeft")}
    >
      <Clock aria-hidden className="size-4" />
      {format(left)}
    </div>
  );
}
