import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "@/components/notice";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { useTimeLeft, type ClockProps } from "../hooks/use-time-left";
import { milestoneFor } from "../lib/time-milestones";

// The soft warning shows for a short while from two minutes left.
const WARN_FROM_MS = 120_000;
const WARN_UNTIL_MS = 105_000;
const URGENT_MS = 60_000;

export function TimeAnnouncer(props: ClockProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  const passed = milestoneFor(left);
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

export function TimeWarning(props: ClockProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  if (!props.running || left > WARN_FROM_MS || left <= WARN_UNTIL_MS) return null;
  return (
    <Notice tone="warning" icon={Clock} className="max-w-xl">
      {t("interviewWindow.twoMinutes")}
    </Notice>
  );
}

export function Countdown(props: ClockProps) {
  const { t } = useTranslation();
  const left = useTimeLeft(props);
  const tone = left <= URGENT_MS ? "urgent" : left <= WARN_FROM_MS ? "warn" : "calm";
  return (
    <div
      className={cn(
        "flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-semibold tabular-nums transition-colors duration-(--duration-page)",
        tone === "calm" && "border-transparent bg-muted text-foreground",
        tone === "warn" && "border-warning/40 bg-warning-muted text-warning",
        tone === "urgent" && "border-destructive-border bg-destructive-muted text-destructive",
      )}
      role="timer"
      aria-label={t("interviewWindow.timeLeft")}
    >
      <Clock aria-hidden className="size-4" />
      {formatClock(left, { padMinutes: true })}
    </div>
  );
}
