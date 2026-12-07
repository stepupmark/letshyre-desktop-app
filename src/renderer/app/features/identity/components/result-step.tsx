import { CircleX, LoaderCircle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { SetupBackButton, SetupStep, useAdvance } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DoneMark } from "@/components/motion";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { useCountdown } from "@/lib/use-countdown";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { PhotoComparison } from "./photo-comparison";

// `photo` is null when the match came from before the app was last opened.
type ResultStepProps = {
  progress: ReactNode;
  photo: CapturedPhoto | null;
  result: PhotoResult;
  retryAt: number | null;
  onRetry: () => void;
  onBack: () => void;
};

export function ResultStep({ progress, photo, result, retryAt, onRetry, onBack }: ResultStepProps) {
  const { t } = useTranslation();
  const { advance, refusalKey, isPending } = useAdvance("role");
  const { match, reason, attemptsLeft } = result;
  const wait = useCountdown(retryAt);

  return (
    <SetupStep
      title={t("identity.title")}
      lead={t("identity.sidebarResultDesc")}
      statusTone={match ? "success" : "muted"}
      back={
        <SetupBackButton
          label={t("identity.stepPhoto")}
          onClick={onBack}
          disabled={isPending || wait > 0}
        />
      }
      status={
        match
          ? t("identity.identityVerified")
          : wait > 0
            ? t("identity.retryIn", { time: formatClock(wait * 1000) })
            : attemptsLeft > 0
              ? t("identity.attemptsLeft", { count: attemptsLeft })
              : t("identity.retryReady")
      }
      actions={
        match ? (
          <Button disabled={isPending} onClick={() => advance()}>
            {isPending && <LoaderCircle aria-hidden className="animate-spin" />}
            {t("languageSelection.continue")}
          </Button>
        ) : (
          <Button disabled={wait > 0} onClick={onRetry}>
            <RotateCcw aria-hidden />
            {t("identity.retakePhoto")}
          </Button>
        )
      }
    >
      {progress}
      <section className="flex flex-col overflow-hidden rounded-xl border bg-card">
        <div
          role="status"
          className={cn(
            "flex items-start gap-3 border-b px-6 py-4",
            match ? "bg-success-muted" : "bg-destructive-muted",
          )}
        >
          {match ? (
            <DoneMark className="mt-0.5 size-5" />
          ) : (
            <CircleX aria-hidden className="mt-0.5 size-5 shrink-0 text-destructive" />
          )}
          <div className="flex flex-col gap-1">
            <p className={cn("font-semibold", match ? "text-success" : "text-destructive")}>
              {match ? t("identity.identityVerified") : t("identity.verificationFailed")}
            </p>
            <p className="text-sm text-pretty text-foreground">
              {match
                ? photo
                  ? t("identity.verifiedMessage")
                  : t("identity.alreadyVerified")
                : reason
                  ? t(`identity.reason.${reason}`)
                  : t("identity.noMatchMessage")}
            </p>
          </div>
        </div>
        <PhotoComparison photo={photo} match={match} />
      </section>

      {refusalKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(refusalKey)}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
