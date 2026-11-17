import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { profilePhotoQuery } from "@/features/dashboard";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { CapturedPhoto } from "./PhotoStep";

// `photo` is null when main already holds a match from earlier in this setup.
type ResultStepProps = { photo: CapturedPhoto | null; result: PhotoResult; onRetry: () => void };

export function ResultStep({ photo, result, onRetry }: ResultStepProps) {
  const { t } = useTranslation();
  const registered = useQuery(profilePhotoQuery());
  const { advance, refusalKey, isPending } = useAdvance("role");
  const { match, reason, attemptsLeft } = result;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4">
        <figure className="flex flex-col gap-2">
          <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-muted p-3 text-center text-xs text-muted-foreground">
            {registered.data ? (
              <img
                src={registered.data}
                alt={t("identity.altRegistered")}
                className="size-full object-cover"
              />
            ) : registered.isPending ? (
              <span className="flex items-center gap-2" role="status">
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
                {t("identity.profilePhotoLoading")}
              </span>
            ) : (
              <span>{t("identity.profilePhotoFailed")}</span>
            )}
          </div>
          <figcaption className="text-center text-xs font-medium text-muted-foreground">
            {t("identity.registered")}
          </figcaption>
        </figure>
        {photo && (
          <figure className="flex flex-col gap-2">
            <div className="aspect-square overflow-hidden rounded-xl bg-muted">
              <img
                src={photo.url}
                alt={t("identity.altLiveCapture")}
                className="size-full object-cover"
              />
            </div>
            <figcaption className="text-center text-xs font-medium text-muted-foreground">
              {t("identity.liveCapture")}
            </figcaption>
          </figure>
        )}
      </div>

      <div role="status" className="flex items-start gap-3 rounded-lg border p-4">
        {match ? (
          <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
        ) : (
          <CircleX aria-hidden className="size-5 shrink-0 text-destructive" />
        )}
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            {match ? t("identity.identityVerified") : t("identity.verificationFailed")}
          </p>
          <p className="text-sm text-muted-foreground">
            {match
              ? photo
                ? t("identity.verifiedMessage")
                : t("identity.alreadyVerified")
              : reason
                ? t(`identity.reason.${reason}`)
                : t("identity.noMatchMessage")}
          </p>
          {!match && (
            <p className="text-sm text-muted-foreground">
              {t("identity.attemptsLeft", { count: attemptsLeft })}
            </p>
          )}
        </div>
      </div>

      {refusalKey && <Alert>{t(refusalKey)}</Alert>}

      <div className="flex justify-end">
        {match ? (
          <Button disabled={isPending} onClick={() => advance()}>
            {t("languageSelection.continue")}
          </Button>
        ) : (
          <Button onClick={onRetry}>{t("identity.tryAgain")}</Button>
        )}
      </div>
    </div>
  );
}
