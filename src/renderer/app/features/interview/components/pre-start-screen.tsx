import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { OpeningScreen } from "@/components/opening-screen";
import { beginMutation, exitMutation } from "../mutations/interview.mutations";
import { EndingPanel } from "./ending-panel";

const FAILURE_COPY = {
  network: { title: "startFailed.network.title", description: "startFailed.network.description" },
  server: { title: "startFailed.server.title", description: "startFailed.server.description" },
  unavailable: {
    title: "startFailed.rejected.title",
    description: "startFailed.rejected.description",
  },
} as const;

// Also shown while the interview first loads, so the screen doesn't move when it arrives.
export function Preparing({ children }: { children?: ReactNode }) {
  const { t } = useTranslation("interview");
  const { t: tCommon } = useTranslation("common");
  return (
    <OpeningScreen title={tCommon("initialLoading.heading")} note={t("preStart.preparing")}>
      {children}
    </OpeningScreen>
  );
}

export function PreStartScreen({ view }: { view: InterviewView }) {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const { t: tCommon } = useTranslation("common");
  const { mutate: begin, isPending, isError } = useMutation(beginMutation());
  const leave = useMutation(exitMutation());
  const autoStarted = useRef(false);

  useEffect(() => {
    if (view.phase !== "ready" || autoStarted.current) return;
    autoStarted.current = true;
    begin();
  }, [begin, view.phase]);

  const failure = view.startFailure
    ? FAILURE_COPY[view.startFailure]
    : isError
      ? FAILURE_COPY.server
      : null;

  if (!failure || isPending || view.phase === "starting") {
    return (
      <Preparing>
        <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
          {t("preStart.cancel")}
        </Button>
      </Preparing>
    );
  }

  return (
    <EndingPanel>
      <Alert variant="destructive" className="border-0 p-0">
        <AlertTitle className="text-section">{tCommon(failure.title)}</AlertTitle>
        <AlertDescription>{tCommon(failure.description)}</AlertDescription>
      </Alert>
      <div className="mt-7 flex flex-wrap justify-end gap-3">
        <Button
          variant="outline"
          className="h-10 px-4"
          disabled={leave.isPending}
          onClick={() => leave.mutate()}
        >
          {tDesktop("interviewWindow.leave")}
        </Button>
        <Button className="h-10 px-4" disabled={leave.isPending} onClick={() => begin()}>
          {tCommon("startFailed.retry")}
        </Button>
      </div>
    </EndingPanel>
  );
}
