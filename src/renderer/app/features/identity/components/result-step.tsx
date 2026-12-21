import { Lightbulb } from "lucide-react";
import { m } from "motion/react";
import { useTranslation } from "react-i18next";
import { PHOTO_ATTEMPTS, type PhotoResult } from "@shared/setup/setup.schema";
import { SetupBackButton, SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { useFirstTime } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { duration, easeOut } from "@/lib/motion";
import { useCountdown } from "@/lib/use-countdown";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { PhotoComparison } from "./photo-comparison";

// `photo` is null when the match came from before the app was last opened.
type ResultStepProps = {
  photo: CapturedPhoto | null;
  result: PhotoResult;
  retryAt: number | null;
  onRetry: () => void;
  onBack: () => void;
};

export function ResultStep({ photo, result, retryAt, onRetry, onBack }: ResultStepProps) {
  const { t } = useTranslation();
  const { advance, refusalKey, isPending } = useAdvance("role");
  const { match, reason, attemptsLeft } = result;
  const wait = useCountdown(retryAt);
  // The reveal plays once for each new photo, not on every return to this step.
  const play = useFirstTime(`identity-result:${photo?.url ?? "kept"}`);

  const lead = match
    ? photo
      ? t("identity.matchedLead")
      : t("identity.alreadyVerified")
    : reason
      ? t(`identity.reason.${reason}`)
      : t("identity.noMatchMessage");

  return (
    <SetupStep
      title={match ? t("identity.identityVerified") : t("identity.verificationFailed")}
      lead={<span role="status">{lead}</span>}
      error={refusalKey && t(refusalKey)}
      aside={
        <>
          {!match && (
            <span className="inline-flex h-7 items-center rounded-md border bg-subtle px-2.5 font-mono text-xs text-muted-foreground">
              {t("identity.attemptOf", {
                number: Math.min(PHOTO_ATTEMPTS, PHOTO_ATTEMPTS - attemptsLeft),
                total: PHOTO_ATTEMPTS,
              })}
            </span>
          )}
          <span
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
              match
                ? "border-success/15 bg-success-muted text-success"
                : "border-destructive-border bg-destructive-muted text-destructive",
            )}
          >
            <span
              aria-hidden
              className={cn("size-1.5 rounded-full", match ? "bg-success" : "bg-destructive")}
            />
            {match ? t("identity.matched") : t("identity.noMatch")}
          </span>
        </>
      }
      back={
        <SetupBackButton
          label={t("identity.stepPhoto")}
          onClick={onBack}
          disabled={isPending || wait > 0}
        />
      }
      status={
        match
          ? null
          : wait > 0
            ? t("identity.retryIn", { time: formatClock(wait * 1000) })
            : attemptsLeft > 0
              ? t("identity.attemptsLeft", { count: attemptsLeft })
              : t("identity.retryReady")
      }
      actions={
        match ? (
          <SetupContinue pending={isPending} onClick={() => advance()} />
        ) : (
          <Button disabled={wait > 0} onClick={onRetry}>
            {t("identity.retakePhoto")}
          </Button>
        )
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-6 short:gap-4">
        <PhotoComparison photo={photo} match={match} play={play} />
        {!match && (
          <m.p
            initial={play ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: duration.slow, ease: easeOut, delay: 0.5 }}
            className="flex items-center gap-2 rounded-[0.625rem] border bg-subtle px-4 py-2.5 text-[0.78rem] text-pretty text-muted-foreground"
          >
            <Lightbulb aria-hidden className="size-4 shrink-0 text-brand-text" />
            {t("identity.retryTips")}
          </m.p>
        )}
      </div>
    </SetupStep>
  );
}
