import { useTranslation } from "react-i18next";
import type { ConnectionView, InterviewView } from "@shared/interview/interview-machine";
import { BackOnline, ReconnectPanel } from "@/features/reconnect";
import { formatClock } from "@/lib/format-clock";
import { useTimeLeft } from "../hooks/use-time-left";
import { LeaveButton } from "./leave-button";

// Our own trouble pauses for longer than a candidate needs to think about, so the time left is
// named only near its end.
const COUNT_FROM_MS = 5 * 60_000;

type Offline = Extract<ConnectionView, { state: "offline" }>;

function PauseNote({ connection, receivedAt }: { connection: Offline; receivedAt: number }) {
  const { t } = useTranslation();
  const { cause, pauseLeftMs } = connection;
  const left = useTimeLeft({ remainingMs: pauseLeftMs, receivedAt, running: pauseLeftMs > 0 });
  if (pauseLeftMs === 0)
    return (
      <p role="status">
        {t(cause === "network" ? "reconnect.clock.usedUp" : "reconnect.clock.running")}{" "}
        {t("reconnect.clock.timeOut")}
      </p>
    );
  if (left > COUNT_FROM_MS) return <p>{t("reconnect.clock.paused")}</p>;
  return (
    <p>
      {t("reconnect.clock.pausedFor")}{" "}
      <span className="font-figures font-semibold text-foreground">{formatClock(left)}</span>
    </p>
  );
}

type ConnectionScreenProps = { view: InterviewView; receivedAt: number; onLeave: () => void };

// In place of the question while the interview is offline, and for a moment after.
export function ConnectionScreen({ view, receivedAt, onLeave }: ConnectionScreenProps) {
  const { connection } = view;
  if (connection.state === "online") return null;
  return (
    <>
      {connection.state === "back" ? (
        <BackOnline wasPaused={!view.clockRunning} />
      ) : (
        <ReconnectPanel cause={connection.cause} />
      )}
      <footer className="sticky bottom-0 z-10 mt-auto border-t bg-card cramped:static">
        <div className="mx-auto flex min-h-18 w-full max-w-interview flex-wrap items-center justify-end gap-x-6 gap-y-2 px-5 py-2.5 sm:px-8 lg:px-12 short:min-h-15.5">
          <div className="min-w-0 flex-1 basis-40 text-sm text-muted-foreground">
            {connection.state === "offline" && (
              <PauseNote connection={connection} receivedAt={receivedAt} />
            )}
          </div>
          <LeaveButton onLeave={onLeave} />
        </div>
      </footer>
    </>
  );
}
