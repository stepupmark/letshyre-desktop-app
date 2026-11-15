import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery } from "@/features/dashboard";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { CapturedPhoto } from "./PhotoStep";

type ResultStepProps = { photo: CapturedPhoto; match: boolean; onRetry: () => void };

export function ResultStep({ photo, match, onRetry }: ResultStepProps) {
  const { t } = useTranslation();
  const registered = useQuery(profilePhotoQuery());
  const { advance, refusalKey, isPending } = useAdvance("role");

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4">
        <figure className="flex flex-col gap-2">
          <div className="aspect-square overflow-hidden rounded-xl bg-muted">
            {registered.data && (
              <img
                src={registered.data}
                alt={t("identity.altRegistered")}
                className="size-full object-cover"
              />
            )}
          </div>
          <figcaption className="text-center text-xs font-medium text-muted-foreground">
            {t("identity.registered")}
          </figcaption>
        </figure>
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
            {match ? t("identity.verifiedMessage") : t("identity.noMatchMessage")}
          </p>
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
