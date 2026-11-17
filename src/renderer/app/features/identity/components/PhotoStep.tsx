import { useMutation } from "@tanstack/react-query";
import { Camera, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { useDevicesStore } from "@/features/permissions";
import { useFaceWatch } from "@/features/vision";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitPhoto } from "../api/identity.api";
import { useCamera } from "../hooks/useCamera";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./DeviceRecovery";

export type CapturedPhoto = { blob: Blob; url: string };

type PhotoStepProps = { onChecked: (photo: CapturedPhoto, result: PhotoResult) => void };

// How far the head has to turn each way, in eye widths, for a live person.
const TURN = 0.2;

export function PhotoStep({ onChecked }: PhotoStepProps) {
  const { t } = useTranslation();
  const cameraId = useDevicesStore((state) => state.cameraId);
  const { videoRef, video, isLive, error: cameraError, start, capture } = useCamera(cameraId);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const watch = useFaceWatch(video, isLive && !photo);
  const submit = useMutation({
    mutationKey: ["identity", "photo"],
    mutationFn: async (blob: Blob) =>
      submitPhoto(new Uint8Array(await blob.arrayBuffer()), cameraId),
  });

  useEffect(() => {
    void start();
  }, [start]);

  // A photo held up to the camera cannot turn its head.
  const turned = {
    left: (watch.sample?.minYaw ?? 0) <= -TURN,
    right: (watch.sample?.maxYaw ?? 0) >= TURN,
  };
  const alive = turned.left && turned.right;
  const framing = watch.sample?.framing ?? null;
  // The on-device model is a help, never a gate: without it the candidate can still go on.
  const canCapture = isLive && (watch.unavailable || (alive && framing === "ok"));
  const guidance = watch.unavailable
    ? null
    : !alive
      ? turned.left || turned.right
        ? t("identity.liveness.half")
        : t("identity.liveness.prompt")
      : framing
        ? t(`identity.framing.${framing}`)
        : null;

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
      <p className="text-center text-sm text-muted-foreground" role="status">
        {photo ? t("identity.proTip") : (guidance ?? t("identity.proTip"))}
      </p>

      {errorKey && <Alert>{t(errorKey)}</Alert>}
      <DeviceRecovery errorKey={cameraError} />

      <div className="flex justify-end gap-3">
        {photo ? (
          <>
            <Button variant="outline" disabled={submit.isPending} onClick={handleRetake}>
              {t("identity.retake")}
            </Button>
            <Button
              disabled={submit.isPending}
              onClick={() =>
                submit.mutate(photo.blob, { onSuccess: (result) => onChecked(photo, result) })
              }
            >
              {submit.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
              {submit.isPending ? t("identity.verifyingIdentity") : t("identity.confirmSubmit")}
            </Button>
          </>
        ) : (
          <Button disabled={!canCapture} onClick={() => void handleCapture()}>
            <Camera aria-hidden />
            {t("identity.captureImage")}
          </Button>
        )}
      </div>
    </div>
  );
}
