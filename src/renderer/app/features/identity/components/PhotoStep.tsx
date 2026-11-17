import { useMutation } from "@tanstack/react-query";
import { Camera, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDevicesStore } from "@/features/permissions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitPhoto } from "../api/identity.api";
import { useCamera } from "../hooks/useCamera";
import { submitErrorKey } from "../lib/identity-errors";

export type CapturedPhoto = { blob: Blob; url: string };

type PhotoStepProps = { onChecked: (photo: CapturedPhoto, match: boolean) => void };

export function PhotoStep({ onChecked }: PhotoStepProps) {
  const { t } = useTranslation();
  const cameraId = useDevicesStore((state) => state.cameraId);
  const { videoRef, isLive, error: cameraError, start, capture } = useCamera(cameraId);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const submit = useMutation({
    mutationKey: ["identity", "photo"],
    mutationFn: async (blob: Blob) =>
      submitPhoto(new Uint8Array(await blob.arrayBuffer()), cameraId),
  });

  useEffect(() => {
    void start();
  }, [start]);

  const handleCapture = async () => {
    const blob = await capture();
    if (blob) setPhoto({ blob, url: URL.createObjectURL(blob) });
  };

  const handleRetake = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    void start();
  };

  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.faceVerificationFailed")
    : null;
  const errorKey = cameraError ?? submitError;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t("identity.sidebarPhotoTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("identity.sidebarPhotoDesc")}</p>
      </div>

      <div className="relative mx-auto aspect-4/3 w-full max-w-md overflow-hidden rounded-xl bg-foreground/90">
        {photo ? (
          <img
            src={photo.url}
            alt={t("identity.altCaptured")}
            className="size-full -scale-x-100 object-cover"
          />
        ) : (
          <video ref={videoRef} muted playsInline className="size-full -scale-x-100 object-cover" />
        )}
      </div>
      <p className="text-center text-sm text-muted-foreground">{t("identity.proTip")}</p>

      {errorKey && <Alert>{t(errorKey)}</Alert>}

      <div className="flex justify-end gap-3">
        {photo ? (
          <>
            <Button variant="outline" disabled={submit.isPending} onClick={handleRetake}>
              {t("identity.retake")}
            </Button>
            <Button
              disabled={submit.isPending}
              onClick={() =>
                submit.mutate(photo.blob, { onSuccess: ({ match }) => onChecked(photo, match) })
              }
            >
              {submit.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
              {submit.isPending ? t("identity.verifyingIdentity") : t("identity.confirmSubmit")}
            </Button>
          </>
        ) : (
          <Button disabled={!isLive} onClick={() => void handleCapture()}>
            <Camera aria-hidden />
            {t("identity.captureImage")}
          </Button>
        )}
      </div>
    </div>
  );
}
