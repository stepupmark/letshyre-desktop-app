import { useMutation } from "@tanstack/react-query";
import { Camera, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { PHOTO_ATTEMPTS, type PhotoResult } from "@shared/setup/setup.schema";
import { useDevicesStore } from "@/features/permissions";
import { SetupBackButton, SetupContinue, SetupStep } from "@/features/setup";
import { useFaceWatch } from "@/features/vision";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/format-clock";
import { useCountdown } from "@/lib/use-countdown";
import { submitPhoto } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { useCamera } from "../hooks/use-camera";
import { useIdentityTakesStore, type CapturedPhoto } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { CameraViewfinder } from "./camera-viewfinder";
import { DeviceRecovery } from "./device-recovery";
import { LivenessChecks, type CheckState } from "./liveness-checks";
import { RetakeVerifiedDialog } from "./retake-verified-dialog";

type PhotoStepProps = {
  // The photo main already matched, when the candidate stepped back to it.
  kept: CapturedPhoto | null;
  // While main pauses photo tries after too many misses.
  retryAt: number | null;
  attemptsLeft: number;
  onBack: () => void;
  onKept: () => void;
  onChecked: (photo: CapturedPhoto, result: PhotoResult) => void;
};

// How far the head has to turn each way, in eye widths, for a live person.
const TURN = 0.2;

const stateOf = (done: boolean, isNext: boolean): CheckState =>
  done ? "done" : isNext ? "current" : "waiting";

export function PhotoStep({
  kept,
  retryAt,
  attemptsLeft,
  onBack,
  onKept,
  onChecked,
}: PhotoStepProps) {
  const { t } = useTranslation();
  const cameraId = useDevicesStore((state) => state.cameraId);
  const { videoRef, video, isLive, error: cameraError, start, capture } = useCamera(cameraId);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(kept);
  const [opensOnKept] = useState(kept !== null);
  const [hasFrame, setHasFrame] = useState(false);
  const [askRetake, setAskRetake] = useState(false);
  const wait = useCountdown(retryAt);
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

  // A photo held up to the camera cannot turn its head. The picture is mirrored, so the
  // candidate's left is the screen's left.
  const reach = {
    left: (watch.sample?.maxYaw ?? 0) / TURN,
    right: -(watch.sample?.minYaw ?? 0) / TURN,
  };
  const turned = { left: reach.left >= 1, right: reach.right >= 1 };
  const alive = turned.left && turned.right;
  const framing = watch.sample?.framing ?? null;
  // The on-device model is a help, never a gate: without it the candidate can still go on.
  const canCapture =
    wait === 0 && isLive && hasFrame && (watch.unavailable || (alive && framing === "ok"));
  // The turns are led by the cues on the picture and the list beside it; only framing needs words.
  const guidance =
    watch.unavailable || !alive || !framing || framing === "ok"
      ? null
      : t(`identity.framing.${framing}`);

  const handleCapture = async () => {
    const blob = await capture();
    if (blob) setPhoto({ blob, url: URL.createObjectURL(blob) });
  };

  const handleRetake = () => {
    setAskRetake(false);
    setPhoto(null);
    setHasFrame(false);
    void start();
  };

  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.faceVerificationFailed")
    : null;

  const isFramed = framing === "ok";

  return (
    <SetupStep
      title={t("identity.title")}
      lead={t("identity.sidebarPhotoDesc")}
      error={submitError && t(submitError)}
      status={
        submit.isPending
          ? t("identity.verifyingIdentity")
          : wait > 0 && photo !== kept
            ? t("identity.retryIn", { time: formatClock(wait * 1000) })
            : photo
              ? photo === kept
                ? t("identity.photoKept")
                : t("identity.photoReady")
              : canCapture
                ? t("identity.framing.ok")
                : attemptsLeft < PHOTO_ATTEMPTS
                  ? t("identity.photoTriesLeft", { count: attemptsLeft })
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
        <SetupContinue
          disabled={!photo || (wait > 0 && photo !== kept)}
          pending={submit.isPending}
          onClick={() => {
            if (!photo) return;
            if (photo === kept) onKept();
            else submit.mutate(photo.blob, { onSuccess: (result) => onChecked(photo, result) });
          }}
        >
          {photo && photo !== kept ? t("identity.confirmSubmit") : undefined}
        </SetupContinue>
      }
    >
      {/* Takes the height left in the window, and the camera keeps 4:3 inside it, so the
          candidate sees themselves without scrolling. */}
      <div className="grid min-h-48 flex-1 gap-x-8 gap-y-6 md:grid-cols-[minmax(0,28rem)_minmax(16rem,26rem)] md:gap-x-10">
        <div className="@container-[size] grid min-h-40 place-items-start self-stretch">
          <div className="w-[min(100cqw,calc(100cqh*4/3),28rem)]">
            <CameraViewfinder
              videoRef={videoRef}
              hasFrame={hasFrame}
              onPlaying={() => setHasFrame(true)}
              photo={photo}
              flash={photo !== kept}
              ready={!photo && isFramed && alive}
              guidance={photo ? null : guidance}
              error={
                cameraError && (
                  <>
                    <p role="alert" className="text-pretty">
                      {t(cameraError, { label: t("perm.cameraName") })}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => void start()}>
                        {t("perm.tryAgain")}
                      </Button>
                      <DeviceRecovery errorKey={cameraError} variant="secondary" />
                    </div>
                  </>
                )
              }
            />
          </div>
        </div>
        <div className="flex flex-col gap-4 short:gap-3">
          {!watch.unavailable && (
            <LivenessChecks
              left={photo ? "done" : stateOf(turned.left, true)}
              right={photo ? "done" : stateOf(turned.right, true)}
              framed={photo ? "done" : stateOf(alive && isFramed, alive)}
              reach={reach}
            />
          )}
          <div className="flex flex-wrap gap-2">
            {photo ? (
              <Button
                variant="outline"
                disabled={submit.isPending}
                onClick={() => (photo === kept ? setAskRetake(true) : handleRetake())}
              >
                <RotateCcw aria-hidden />
                {t("identity.retake")}
              </Button>
            ) : (
              <Button disabled={!canCapture} onClick={() => void handleCapture()}>
                <Camera aria-hidden />
                {t("identity.captureImage")}
              </Button>
            )}
          </div>
          <p className="text-sm text-pretty text-muted-foreground short:hidden">
            {t("identity.proTip")}
          </p>
          <RetakeVerifiedDialog
            open={askRetake}
            onKeep={() => setAskRetake(false)}
            onRetake={handleRetake}
          />
        </div>
      </div>
    </SetupStep>
  );
}
