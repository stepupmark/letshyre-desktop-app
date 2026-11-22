import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

export type CountdownProps = { remainingMs: number; receivedAt: number; running: boolean };

const format = (ms: number): string => {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

// The soft warning shows for a short while from two minutes left.
const WARN_FROM_MS = 120_000;
const WARN_UNTIL_MS = 105_000;
const URGENT_MS = 60_000;

// Read out once each, never per tick. Under a minute the clock is already red on screen.
const MILESTONES = [300_000, 120_000, 60_000, 30_000] as const;

// Display only: main's own clock decides when time is up.
const useTimeLeft = ({ remainingMs, receivedAt, running }: CountdownProps): number => {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = running ? setInterval(() => setNow(performance.now()), 500) : undefined;
    return () => clearInterval(timer);
  }, [running]);
  return running ? Math.max(0, remainingMs - (now - receivedAt)) : remainingMs;
};

export function TimeAnnouncer(props: CountdownProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  const passed = MILESTONES.filter((mark) => left <= mark).at(-1) ?? null;
  // Starting late (a restore) should not read out every milestone already gone.
  const last = useRef(passed);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (passed === null || passed === last.current) return;
    last.current = passed;
    setMessage(
      passed === 30_000
        ? t("interviewWindow.secondsLeft")
        : t("interviewWindow.minutesLeft", { minutes: passed / 60_000 }),
    );
  }, [passed, t]);

  return (
    <p className="sr-only" aria-live={passed === 30_000 ? "assertive" : "polite"}>
      {message}
    </p>
  );
}

export function TimeWarning(props: CountdownProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  if (!props.running || left > WARN_FROM_MS || left <= WARN_UNTIL_MS) return null;
  return (
    <p className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-lg border border-warning/40 bg-warning-soft px-4 py-2.5 text-sm font-medium text-warning">
      <Clock aria-hidden className="size-4 shrink-0" />
      {t("interviewWindow.twoMinutes")}
    </p>
  );
}

export function Countdown(props: CountdownProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  const tone = left <= URGENT_MS ? "urgent" : left <= WARN_FROM_MS ? "warn" : "calm";

  return (
    <div
      className={cn(
        "flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-semibold tabular-nums",
        tone === "calm" && "bg-card text-foreground",
        tone === "warn" && "border-warning/40 bg-warning-soft text-warning",
        tone === "urgent" && "border-destructive-border bg-destructive-soft text-destructive",
      )}
      role="timer"
      aria-label={t("interviewWindow.timeLeft")}
    >
      <Clock aria-hidden className="size-4" />
      {format(left)}
    </div>
  );
}
