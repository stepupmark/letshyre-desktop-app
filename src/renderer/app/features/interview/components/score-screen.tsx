import { useMutation } from "@tanstack/react-query";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import type { Scorecard } from "@shared/interview/interview.schema";
import type { EndReason } from "@shared/interview/termination";
import { ScoreReportView } from "@/components/scorecard";
import { fromInterview } from "@/lib/score-report";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { cn } from "@/lib/cn";
import { finishMutation } from "../mutations/interview.mutations";
import { EndingPanel } from "./ending-panel";
import { UploadStatus } from "./upload-status";

const ENDINGS = {
  completed: "completed",
  expired: "expired",
  terminated: "terminated",
  "auto-submitted": "autoSubmitted",
  pending: "pending",
} as const satisfies Record<EndReason, string>;

type ScoreScreenProps = {
  scorecard: Scorecard | null;
  endReason: EndReason | null;
  practice: boolean;
  cameraChecked: boolean;
  voiceChecked: boolean;
  pendingOnDisk: boolean | null;
  submissionRefused: boolean;
};

export function ScoreScreen({
  scorecard,
  endReason,
  practice,
  cameraChecked,
  voiceChecked,
  pendingOnDisk,
  submissionRefused,
}: ScoreScreenProps) {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const finish = useMutation(finishMutation());
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus();
  }, []);
  const pendingEnding = submissionRefused
    ? "refused"
    : pendingOnDisk === true
      ? "pending"
      : pendingOnDisk === false
        ? "temporary"
        : "saving";
  const ending = practice
    ? endReason === "completed"
      ? "practice"
      : "practiceEnded"
    : endReason === "pending"
      ? pendingEnding
      : ENDINGS[endReason ?? "completed"];

  if (!scorecard) {
    return (
      <EndingPanel>
        <div ref={heading} tabIndex={-1} className="outline-none" aria-live="polite">
          <PageTitle size="notice">{t(`scoreCard.ending.${ending}.title`)}</PageTitle>
          <p className="mt-1 text-muted-foreground">{t(`scoreCard.ending.${ending}.subtitle`)}</p>
        </div>
        <div className="mt-6 empty:hidden">
          {practice ? (
            <ul aria-label={t("rehearsal.checklist")} className="divide-y text-sm">
              <RehearsalCheck
                done={cameraChecked}
                text={t(cameraChecked ? "rehearsal.cameraReady" : "rehearsal.cameraHelp")}
              />
              <RehearsalCheck
                done={voiceChecked}
                text={t(voiceChecked ? "rehearsal.voiceReady" : "rehearsal.voiceHelp")}
              />
            </ul>
          ) : (
            <UploadStatus />
          )}
        </div>
        <Button
          className="mt-7 h-10 self-end px-5"
          disabled={finish.isPending}
          onClick={() => finish.mutate()}
        >
          {tDesktop("interviewWindow.leave")}
        </Button>
      </EndingPanel>
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      <ScoreReportView
        report={fromInterview(scorecard)}
        animationId="completion"
        header={
          <>
            <div ref={heading} tabIndex={-1} className="outline-none">
              <PageTitle size="heading">{t(`scoreCard.ending.${ending}.title`)}</PageTitle>
              <p className="mt-0.5 text-muted-foreground">
                {t(`scoreCard.ending.${ending}.subtitle`)}
              </p>
            </div>
            <Button
              className="mt-4 h-10 px-4"
              disabled={finish.isPending}
              onClick={() => finish.mutate()}
            >
              {tDesktop("interviewWindow.leave")}
            </Button>
          </>
        }
        notice={practice ? undefined : <UploadStatus />}
        renderAudio={(q) => (
          <p className="text-sm text-muted-foreground">
            {tDesktop(q.hasAudio ? "scorecard.audioSaved" : "scorecard.noAudio")}
          </p>
        )}
      />
    </div>
  );
}

function RehearsalCheck({ done, text }: { done: boolean; text: string }) {
  const Icon = done ? CircleCheck : TriangleAlert;
  return (
    <li className="flex gap-3 py-3.5">
      <Icon
        aria-hidden
        className={cn("size-4.5 shrink-0", done ? "text-success" : "text-warning")}
      />
      {text}
    </li>
  );
}
