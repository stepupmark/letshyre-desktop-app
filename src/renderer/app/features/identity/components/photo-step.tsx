import { useMutation } from "@tanstack/react-query";
import { Camera, Circle, LoaderCircle } from "lucide-react";
import { m } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { useDevicesStore } from "@/features/permissions";
import { SetupStep } from "@/features/setup";
import { useFaceWatch } from "@/features/vision";
import { FaceOval } from "@/components/face-oval";
import { DoneMark } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitPhoto } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { useCamera } from "../hooks/use-camera";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./device-recovery";

export type CapturedPhoto = { blob: Blob; url: string };

type PhotoStepProps = {
  progress: ReactNode;
  onChecked: (photo: CapturedPhoto, result: PhotoResult) => void;
};

function LivenessCheck({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li
      className={cn(
        "flex items-center gap-1.5 text-sm",
        done ? "font-medium text-success" : "text-muted-foreground",
      )}
    >
      {done ? <DoneMark className="size-4" /> : <Circle aria-hidden className="size-4" />}
      {children}
    </li>
  );
}

// How far the head has to turn each way, in eye widths, for a live person.
const TURN = 0.2;

export function PhotoStep({ progress, onChecked }: PhotoStepProps) {
  const { t } = useTranslation();
  const cameraId = useDevicesStore((state) => state.cameraId);
  const { videoRef, video, isLive, error: cameraError, start, capture } = useCamera(cameraId);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const watch = useFaceWatch(video, isLive && !photo);
  const submit = useMutation({
    mutationKey: identityKeys.photo(),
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

  const isFramed = framing === "ok";

  return (
    <SetupStep
      title={t("identity.title")}
      lead={t("identity.sidebarPhotoDesc")}
      status={
        photo
          ? t("identity.photoReady")
          : canCapture
            ? t("identity.framing.ok")
            : t("identity.photoNeeded")
      }
      actions={
        photo ? (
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
        )
      }
    >
      {progress}
      <section className="flex flex-col items-center gap-4 rounded-xl border bg-card p-6">
        <div className="relative aspect-4/3 w-full max-w-md overflow-hidden rounded-xl bg-foreground">
          {photo ? (
            <>
              {/* The frame settles in place under a short shutter flash. */}
              <m.img
                key={photo.url}
                src={photo.url}
                alt={t("identity.altCaptured")}
                className="size-full -scale-x-100 object-cover"
                initial={{ scale: 1.03 }}
                animate={{ scale: 1 }}
                transition={{ duration: duration.page, ease: easeOut }}
              />
              <m.span
                key={`flash:${photo.url}`}
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-on-media"
                initial={{ opacity: 0.7 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: easeOut }}
              />
            </>
          ) : (
            <>
              <video
                ref={videoRef}
                muted
                playsInline
                onPlaying={(event) => {
                  event.currentTarget.dataset.playing = "";
                }}
                className="size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
              />
              <FaceOval ready={isFramed && alive} />
              {guidance && (
                <p className="absolute inset-x-0 bottom-0 bg-scrim/65 px-4 py-2.5 text-center text-sm font-medium text-on-media">
                  {guidance}
                </p>
              )}
            </>
          )}
        </div>
        {!photo && !watch.unavailable && (
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <LivenessCheck done={turned.left}>{t("identity.turnLeft")}</LivenessCheck>
            <LivenessCheck done={turned.right}>{t("identity.turnRight")}</LivenessCheck>
            <LivenessCheck done={isFramed}>{t("identity.faceInFrame")}</LivenessCheck>
          </ul>
        )}
        <p className="text-center text-sm text-pretty text-muted-foreground">
          {t("identity.proTip")}
        </p>
      </section>

      {errorKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(errorKey)}</AlertDescription>
        </Alert>
      )}
      <DeviceRecovery errorKey={cameraError} />
    </SetupStep>
  );
}
