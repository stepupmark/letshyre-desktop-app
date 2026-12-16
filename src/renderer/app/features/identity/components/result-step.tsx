import { RotateCcw } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { SetupBackButton, SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { useFirstTime } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/format-clock";
import { duration, easeOut } from "@/lib/motion";
import { useCountdown } from "@/lib/use-countdown";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { PhotoComparison } from "./photo-comparison";
import { VerdictHeader } from "./verdict-header";

// `photo` is null when the match came from before the app was last opened.
type ResultStepProps = {
  part: ReactNode;
  photo: CapturedPhoto | null;
  result: PhotoResult;
  retryAt: number | null;
  onRetry: () => void;
  onBack: () => void;
};

export function ResultStep({ part, photo, result, retryAt, onRetry, onBack }: ResultStepProps) {
  const { t } = useTranslation();
  const { advance, refusalKey, isPending } = useAdvance("role");
  const { match, reason, attemptsLeft } = result;
  const wait = useCountdown(retryAt);
  // The reveal plays once for each new photo, not on every return to this step.
  const play = useFirstTime(`identity-result:${photo?.url ?? "kept"}`);

  return (
    <SetupStep
      eyebrow={part}
      title={t("identity.title")}
      error={refusalKey && t(refusalKey)}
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
            <RotateCcw aria-hidden />
            {t("identity.retakePhoto")}
          </Button>
        )
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-4 short:gap-5 short:py-0">
        <PhotoComparison photo={photo} match={match} play={play} />
        <m.div
          initial={play ? { opacity: 0, y: 8 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: duration.slow, ease: easeOut, delay: photo ? 0.55 : 0 }}
        >
          <VerdictHeader
            match={match}
            withMark={!photo}
            title={match ? t("identity.identityVerified") : t("identity.verificationFailed")}
            message={
              match
                ? photo
                  ? null
                  : t("identity.alreadyVerified")
                : reason
                  ? t(`identity.reason.${reason}`)
                  : t("identity.noMatchMessage")
            }
          />
        </m.div>
      </div>
    </SetupStep>
  );
}
