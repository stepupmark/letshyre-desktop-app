import { useMutation } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { useDevicesStore } from "@/features/permissions";
import { SetupBackButton, SetupContinue, SetupStep } from "@/features/setup";
import { useFaceWatch } from "@/features/vision";
import { DoneMark } from "@/components/motion";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { submitPhoto } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { useCamera } from "../hooks/use-camera";
import { useIdentityTakesStore, type CapturedPhoto } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { CameraViewfinder } from "./camera-viewfinder";
import { DeviceRecovery } from "./device-recovery";

type PhotoStepProps = {
  part: ReactNode;
  // The photo main already matched, when the candidate stepped back to it.
  kept: CapturedPhoto | null;
  onBack: () => void;
  onKept: () => void;
  onChecked: (photo: CapturedPhoto, result: PhotoResult) => void;
};

type CheckState = "done" | "current" | "waiting";

function LivenessCheck({ state, children }: { state: CheckState; children: ReactNode }) {
  return (
    <li
      className={cn(
        "flex items-center gap-2 text-sm transition-colors duration-(--duration-base)",
        state === "done" && "font-medium text-success",
        state === "current" && "font-medium text-foreground",
        state === "waiting" && "text-muted-foreground",
      )}
    >
      {state === "done" ? (
        <DoneMark className="size-4" />
      ) : (
        <span
          aria-hidden
          className={cn(
            "size-4 shrink-0 rounded-full border-2 transition-colors duration-(--duration-base)",
            state === "current" ? "border-brand" : "border-input",
          )}
        />
      )}
      {children}
    </li>
  );
}

// How far the head has to turn each way, in eye widths, for a live person.
const TURN = 0.2;

const clamp = (value: number) => Math.min(1, Math.max(-1, value));

const stateOf = (done: boolean, isNext: boolean): CheckState =>
  done ? "done" : isNext ? "current" : "waiting";

export function PhotoStep({ part, kept, onBack, onKept, onChecked }: PhotoStepProps) {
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

  // A photo held up to the camera cannot turn its head. The picture is mirrored, so the
  // candidate's left is the screen's left.
  const reach = {
    left: (watch.sample?.maxYaw ?? 0) / TURN,
    right: -(watch.sample?.minYaw ?? 0) / TURN,
  };
  const turned = { left: reach.left >= 1, right: reach.right >= 1 };
  const alive = turned.left && turned.right;
  const yaw = watch.sample?.yaw ?? null;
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

  const isFramed = framing === "ok";

  return (
    <SetupStep
      eyebrow={part}
      title={t("identity.title")}
      lead={t("identity.sidebarPhotoDesc")}
      error={submitError && t(submitError)}
      status={
        submit.isPending
          ? t("identity.verifyingIdentity")
          : photo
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
            <SetupContinue onClick={onKept} />
          </>
        ) : photo ? (
          <>
            <Button variant="outline" disabled={submit.isPending} onClick={handleRetake}>
              {t("identity.retake")}
            </Button>
            <SetupContinue
              pending={submit.isPending}
              onClick={() =>
                submit.mutate(photo.blob, { onSuccess: (result) => onChecked(photo, result) })
              }
            >
              {t("identity.confirmSubmit")}
            </SetupContinue>
          </>
        ) : (
          <Button disabled={!canCapture} onClick={() => void handleCapture()}>
            <Camera aria-hidden />
            {t("identity.captureImage")}
          </Button>
        )
      }
    >
      {/* Takes the height left in the window, and the camera keeps 4:3 inside it, so the
          candidate sees themselves without scrolling. */}
      <section className="grid min-h-48 flex-1 items-center gap-5 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="@container-[size] grid min-h-40 place-items-center self-stretch">
          <div className="w-[min(100cqw,calc(100cqh*4/3))]">
            <CameraViewfinder
              videoRef={videoRef}
              hasFrame={hasFrame}
              onPlaying={() => setHasFrame(true)}
              photo={photo}
              flash={photo !== kept}
              ready={isFramed && alive}
              turn={
                watch.unavailable || alive
                  ? null
                  : { reach, position: yaw === null ? null : clamp(-yaw / (TURN * 1.5)) }
              }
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
        <div className="flex flex-col gap-4 rounded-lg bg-surface-tint p-4">
          {!photo && !watch.unavailable && (
            <ul className="flex flex-col gap-2.5">
              <LivenessCheck state={stateOf(turned.left, true)}>
                {t("identity.turnLeft")}
              </LivenessCheck>
              <LivenessCheck state={stateOf(turned.right, turned.left)}>
                {t("identity.turnRight")}
              </LivenessCheck>
              <LivenessCheck state={stateOf(isFramed, alive)}>
                {t("identity.faceInFrame")}
              </LivenessCheck>
            </ul>
          )}
          <p className="text-sm text-pretty text-muted-foreground">{t("identity.proTip")}</p>
        </div>
      </section>
    </SetupStep>
  );
}
