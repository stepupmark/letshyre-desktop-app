import { useMutation } from "@tanstack/react-query";
import { Camera, Circle, LoaderCircle } from "lucide-react";
import { m } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { useDevicesStore } from "@/features/permissions";
import { SetupBackButton, SetupStep } from "@/features/setup";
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
import { useIdentityTakesStore, type CapturedPhoto } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./device-recovery";

type PhotoStepProps = {
  progress: ReactNode;
  // The photo main already matched, when the candidate stepped back to it.
  kept: CapturedPhoto | null;
  onBack: () => void;
  onKept: () => void;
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

export function PhotoStep({ progress, kept, onBack, onKept, onChecked }: PhotoStepProps) {
  const { t } = useTranslation();
  const cameraId = useDevicesStore((state) => state.cameraId);
  const { videoRef, video, isLive, error: cameraError, start, capture } = useCamera(cameraId);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(kept);
  const [opensOnKept] = useState(kept !== null);
  const [hasFrame, setHasFrame] = useState(false);
  const watch = useFaceWatch(video, isLive && !photo);
  const submit = useMutation({
    mutationKey: identityKeys.photo(),
    mutationFn: async (blob: Blob) =>
      submitPhoto(new Uint8Array(await blob.arrayBuffer()), cameraId),
  });

  useEffect(() => {
    if (!opensOnKept) void start();
  }, [start, opensOnKept]);

  useEffect(
    () => () => {
      // The store owns a kept photo's URL and lets it go once a newer one replaces it.
      if (photo && photo !== useIdentityTakesStore.getState().photo) {
        URL.revokeObjectURL(photo.url);
      }
    },
    [photo],
  );

  // A photo held up to the camera cannot turn its head.
  const turned = {
    left: (watch.sample?.minYaw ?? 0) <= -TURN,
    right: (watch.sample?.maxYaw ?? 0) >= TURN,
  };
  const alive = turned.left && turned.right;
  const framing = watch.sample?.framing ?? null;
  // The on-device model is a help, never a gate: without it the candidate can still go on.
  const canCapture = isLive && hasFrame && (watch.unavailable || (alive && framing === "ok"));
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
    setPhoto(null);
    setHasFrame(false);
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
          ? photo === kept
            ? t("identity.photoKept")
            : t("identity.photoReady")
          : canCapture
            ? t("identity.framing.ok")
            : t("identity.photoNeeded")
      }
      back={
        <SetupBackButton
          label={t("identity.stepVoice")}
          onClick={onBack}
          disabled={submit.isPending}
        />
      }
      actions={
        photo === kept && kept ? (
          <>
            <Button variant="outline" onClick={handleRetake}>
              {t("identity.retake")}
            </Button>
            <Button onClick={onKept}>{t("languageSelection.continue")}</Button>
          </>
        ) : photo ? (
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
      <section className="grid items-center gap-5 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="relative aspect-4/3 w-full max-w-md overflow-hidden rounded-lg bg-interview-panel">
          {photo ? (
            <m.img
              key={photo.url}
              src={photo.url}
              alt={t("identity.altCaptured")}
              className="size-full -scale-x-100 object-cover"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: duration.base, ease: easeOut }}
            />
          ) : (
            <>
              <video
                ref={videoRef}
                muted
                playsInline
                data-playing={hasFrame || undefined}
                onPlaying={() => setHasFrame(true)}
                className="size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
              />
              <FaceOval ready={isFramed && alive} />
            </>
          )}
        </div>
        <div className="flex flex-col gap-4 rounded-lg bg-surface-tint p-4">
          <p role="status" className="text-sm font-semibold empty:hidden">
            {!photo && guidance}
          </p>
          {!photo && !watch.unavailable && (
            <ul className="flex flex-col gap-2.5">
              <LivenessCheck done={turned.left}>{t("identity.turnLeft")}</LivenessCheck>
              <LivenessCheck done={turned.right}>{t("identity.turnRight")}</LivenessCheck>
              <LivenessCheck done={isFramed}>{t("identity.faceInFrame")}</LivenessCheck>
            </ul>
          )}
          <p className="text-sm text-pretty text-muted-foreground">{t("identity.proTip")}</p>
        </div>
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
