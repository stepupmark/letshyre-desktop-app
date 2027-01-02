import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { PHOTO_ATTEMPTS, type PhotoResult } from "@shared/setup/setup.schema";
import { useDevicesStore } from "@/features/permissions";
import { SetupBackButton, SetupContinue, SetupStep } from "@/features/setup";
import { useFaceWatch } from "@/features/vision";
import { Panel } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";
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
import { PhotoControls } from "./photo-controls";
import { PhotoStatus, type PhotoGuide } from "./photo-status";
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
  const handleCapture = async () => {
    const blob = await capture();
    const headTurn = alive ? "done" : declined ? "declined" : "unchecked";
    if (blob) setPhoto({ blob, url: URL.createObjectURL(blob), headTurn });
  };

  const countdown = useCaptureCountdown(canCapture && !photo, () => void handleCapture());

  const guide = ((): PhotoGuide => {
    if (photo) return "taken";
    if (cameraError) return "failed";
    if (!isLive || !hasFrame) return "starting";
    if (countdown.count !== null) return "counting";
    if (canCapture || watch.unavailable) return "ready";
    if (!framing) return "starting";
    if (framing !== "ok") return framing;
    if (!facing && !turned.left) return "turnLeft";
    if (!facing && !turned.right) return "turnRight";
    return "straight";
  })();

  const handleRetake = () => {
    setAskRetake(false);
    submit.reset();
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
        <SetupContinue
          disabled={!photo || (wait > 0 && photo !== kept)}
          pending={submit.isPending}
          onClick={() => {
            if (!photo) return;
            if (photo === kept) onKept();
            else submit.mutate(photo, { onSuccess: (result) => onChecked(photo, result) });
          }}
        />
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
          header={<PhotoStatus guide={guide} />}
          countdown={countdown.count}
          controls={
            <PhotoControls
              stage={photo ? "taken" : countdown.count === null ? "live" : "counting"}
              disabled={photo ? submit.isPending : !canCapture}
              onCapture={countdown.start}
              onCancel={countdown.cancel}
              onRetake={() => (photo === kept ? setAskRetake(true) : handleRetake())}
            />
          }
        />
        <Panel className="flex flex-col">
          <header className="flex min-h-14 shrink-0 items-center border-b px-6 short:min-h-12">
            <SectionTitle size="label" className="font-medium">
              {t("identity.profilePhoto")}
            </SectionTitle>
          </header>
          <div className="relative min-h-40 flex-1 overflow-hidden bg-muted">
            <RegisteredPhoto />
          </div>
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
