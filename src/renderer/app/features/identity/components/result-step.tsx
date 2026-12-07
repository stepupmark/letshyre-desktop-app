import { useQuery } from "@tanstack/react-query";
import { CircleX, LoaderCircle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { SetupBackButton, SetupStep, useAdvance } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DoneMark } from "@/components/motion";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { useCountdown } from "@/lib/use-countdown";
import type { CapturedPhoto } from "../stores/identity-takes.store";

// `photo` is null when the match came from before the app was last opened.
type ResultStepProps = {
  progress: ReactNode;
  photo: CapturedPhoto | null;
  result: PhotoResult;
  retryAt: number | null;
  onRetry: () => void;
  onBack: () => void;
};

function Portrait({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex w-full max-w-44 flex-col gap-2">
      <div className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-muted text-center text-sm text-muted-foreground">
        {children}
      </div>
      <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

export function ResultStep({ progress, photo, result, retryAt, onRetry, onBack }: ResultStepProps) {
  const { t } = useTranslation();
  const profile = useQuery(profileQuery());
  const photoUrl = profile.data?.photoUrl;
  // Main fetches only the URL the profile gave it, so the photo waits for the profile.
  const registered = useQuery({ ...profilePhotoQuery(), enabled: Boolean(photoUrl) });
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
        <div className="flex justify-center gap-4 p-6">
          <Portrait caption={t("identity.registered")}>
            {registered.data ? (
              <img
                src={registered.data}
                alt={t("identity.altRegistered")}
                className="size-full object-cover"
              />
            ) : profile.isPending || (photoUrl && registered.isPending) ? (
              <span className="flex items-center gap-2 px-3" role="status">
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
                {t("identity.profilePhotoLoading")}
              </span>
            ) : (
              <span className="px-3">
                {photoUrl || profile.isError
                  ? t("identity.profilePhotoFailed")
                  : t("identity.profilePhotoNone")}
              </span>
            )}
          </Portrait>
          {photo && (
            <Portrait caption={t("identity.liveCapture")}>
              <img
                src={photo.url}
                alt={t("identity.altLiveCapture")}
                className="size-full object-cover"
              />
            </Portrait>
          )}
        </div>
      </section>

      {refusalKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(refusalKey)}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
