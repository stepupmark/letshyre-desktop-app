import { Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

type CountdownProps = { remainingMs: number; receivedAt: number; running: boolean };

const format = (ms: number): string => {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

// The soft warning shows for a short while from two minutes left.
const WARN_FROM_MS = 120_000;
const WARN_UNTIL_MS = 105_000;

// Display only: main's own clock decides when time is up.
const useTimeLeft = ({ remainingMs, receivedAt, running }: CountdownProps): number => {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = running ? setInterval(() => setNow(performance.now()), 500) : undefined;
    return () => clearInterval(timer);
  }, [running]);
  return running ? Math.max(0, remainingMs - (now - receivedAt)) : remainingMs;
};

export function TimeWarning(props: CountdownProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  if (!props.running || left > WARN_FROM_MS || left <= WARN_UNTIL_MS) return null;
  return (
    <p
      role="status"
      className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950"
    >
      {t("interviewWindow.twoMinutes")}
    </p>
  );
}

export function Countdown(props: CountdownProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);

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
