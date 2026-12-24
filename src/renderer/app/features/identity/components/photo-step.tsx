import { useMutation } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { PHOTO_ATTEMPTS, type PhotoResult } from "@shared/setup/setup.schema";
import { DevicePicker, useDevicesStore } from "@/features/permissions";
import { SetupAction, SetupBackButton, SetupContinue, SetupStep } from "@/features/setup";
import { useFaceWatch } from "@/features/vision";
import { Panel } from "@/components/panel";
import { cn } from "@/lib/cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/format-clock";
import { useCountdown } from "@/lib/use-countdown";
import { submitPhoto } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { useCamera } from "../hooks/use-camera";
import { useCaptureCountdown } from "../hooks/use-capture-countdown";
import { useIdentityTakesStore, type CapturedPhoto } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { CameraViewfinder } from "./camera-viewfinder";
import { DeviceRecovery } from "./device-recovery";
import { HeadTurnHelp } from "./head-turn-help";
import { LivenessChecks, type CheckState } from "./liveness-checks";
import { RegisteredPhoto } from "./registered-photo";
import { RetakeVerifiedDialog } from "./retake-verified-dialog";

type PhotoStepProps = {
  // The photo main already matched, when the candidate stepped back to it.
  kept: CapturedPhoto | null;
  // While main pauses photo tries after too many misses.
  retryAt: number | null;
  attemptsLeft: number;
  enter: -1 | 0 | 1;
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
  enter,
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
    mutationFn: async ({ blob, headTurn }: CapturedPhoto) =>
      submitPhoto(new Uint8Array(await blob.arrayBuffer()), cameraId, headTurn),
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
  const turned = {
    left: (watch.sample?.maxYaw ?? 0) >= TURN,
    right: -(watch.sample?.minYaw ?? 0) >= TURN,
  };
  const alive = turned.left && turned.right;
  const declined = useIdentityTakesStore((state) => state.headTurnDeclined);
  const facing = alive || declined;
  const framing = watch.sample?.framing ?? null;
  // The on-device model is a help, never a gate: without it the candidate can still go on.
  const canCapture =
    wait === 0 && isLive && hasFrame && (watch.unavailable || (facing && framing === "ok"));
  const guidance = canCapture
    ? t("identity.readyToCapture")
    : watch.unavailable || !isLive || !hasFrame
      ? null
      : !facing && !turned.left
        ? t("identity.turnLeft")
        : !facing && !turned.right
          ? t("identity.turnRight")
          : framing && framing !== "ok"
            ? t(`identity.framing.${framing}`)
            : t("identity.faceInFrame");

  const handleCapture = async () => {
    const blob = await capture();
    const headTurn = alive ? "done" : declined ? "declined" : "unchecked";
    if (blob) setPhoto({ blob, url: URL.createObjectURL(blob), headTurn });
  };

  const countdown = useCaptureCountdown(canCapture && !photo, () => void handleCapture());

  const handleRetake = () => {
    setAskRetake(false);
    setPhoto(null);
    setHasFrame(false);
    void start();
  };

  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.faceVerificationFailed")
    : null;

  return (
    <SetupStep
      title={t("identity.photoTitle")}
      lead={t("identity.sidebarPhotoDesc")}
      enter={enter}
      aside={!photo && <DevicePicker kind="camera" showSingle={false} />}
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
              : attemptsLeft < PHOTO_ATTEMPTS
                ? t("identity.attemptsLeft", { count: attemptsLeft })
                : t("identity.photoHint")
      }
      back={
        <SetupBackButton
          label={t("identity.stepVoice")}
          onClick={onBack}
          disabled={submit.isPending}
        />
      }
      actions={
        photo ? (
          <>
            <SetupAction
              variant="outline"
              disabled={submit.isPending}
              onClick={() => (photo === kept ? setAskRetake(true) : handleRetake())}
            >
              {t("identity.retake")}
            </SetupAction>
            <SetupContinue
              disabled={wait > 0 && photo !== kept}
              pending={submit.isPending}
              onClick={() => {
                if (photo === kept) onKept();
                else submit.mutate(photo, { onSuccess: (result) => onChecked(photo, result) });
              }}
            >
              {photo === kept ? undefined : t("identity.verifyPhoto")}
            </SetupContinue>
          </>
        ) : countdown.count !== null ? (
          <SetupAction variant="outline" onClick={countdown.cancel}>
            {t("identity.cancelCountdown")}
          </SetupAction>
        ) : (
          <SetupAction disabled={!canCapture} aria-keyshortcuts="Space" onClick={countdown.start}>
            <Camera aria-hidden />
            {t("identity.capturePhoto")}
          </SetupAction>
        )
      }
    >
      {cameraError && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription className="flex flex-col items-start gap-3">
            {t(cameraError, { label: t("perm.cameraName") })}
            <span className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void start()}>
                {t("perm.tryAgain")}
              </Button>
              <DeviceRecovery errorKey={cameraError} />
            </span>
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_19.75rem] lg:grid-cols-[minmax(0,1fr)_23.25rem] short:gap-4">
        <CameraViewfinder
          videoRef={videoRef}
          hasFrame={hasFrame}
          failed={cameraError !== null}
          onPlaying={() => setHasFrame(true)}
          photo={photo}
          flash={photo !== kept}
          guidance={photo || cameraError ? null : guidance}
          countdown={countdown.count}
        />
        <Panel className={cn("flex flex-col p-5 short:p-4", watch.unavailable && "self-start")}>
          <figure>
            <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-muted short:aspect-16/10">
              <RegisteredPhoto />
            </div>
            <figcaption className="mt-2.5 text-center text-sm text-muted-foreground short:mt-1.5">
              {t("identity.registered")}
            </figcaption>
          </figure>
          {!watch.unavailable && (
            <LivenessChecks
              left={photo ? "done" : stateOf(turned.left, true)}
              right={photo ? "done" : stateOf(turned.right, turned.left)}
              framed={photo ? "done" : stateOf(facing && framing === "ok", facing)}
              headTurnDeclined={declined}
            />
          )}
          {!watch.unavailable && !photo && !facing && (
            <HeadTurnHelp
              onDecline={() => useIdentityTakesStore.setState({ headTurnDeclined: true })}
            />
          )}
        </Panel>
      </div>
      <RetakeVerifiedDialog
        open={askRetake}
        onKeep={() => setAskRetake(false)}
        onRetake={handleRetake}
      />
    </SetupStep>
  );
}
