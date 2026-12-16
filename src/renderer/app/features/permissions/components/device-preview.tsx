import { Camera, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LevelMeter } from "@/features/voice";
import { Button } from "@/components/ui/button";
import { DoneMark } from "@/components/motion";
import { useDevicePreview } from "../hooks/use-device-preview";
import { useDevicesStore } from "../stores/devices.store";

// Its own component because the mic level redraws it every frame.
export function DevicePreview({ cameraOn, micOn }: { cameraOn: boolean; micOn: boolean }) {
  const { t } = useTranslation();
  const { cameraId, microphoneId } = useDevicesStore();
  const { videoRef, level, heard, cameraError, retryCamera } = useDevicePreview(
    { on: cameraOn, id: cameraId },
    { on: micOn, id: microphoneId },
  );
  const showVideo = cameraOn && !cameraError;

  return (
    // The card grows with the window but stops at a 4:3 picture: 75cqw plus the inset and mic bar.
    <div className="@container flex min-h-0 flex-col">
      <section
        aria-label={t("perm.previewLabel")}
        className="flex max-h-[calc(75cqw+60px)] min-h-0 flex-1 flex-col gap-2 rounded-xl border bg-card p-2"
      >
        <div className="relative grid min-h-40 flex-1 place-items-center overflow-hidden rounded-lg bg-interview-panel text-background">
          {cameraOn && cameraError ? (
            <span className="flex flex-col items-center gap-3 px-6 text-center text-sm text-background/80">
              <span role="alert">{t(cameraError, { label: t("perm.cameraName") })}</span>
              <Button size="sm" variant="secondary" onClick={retryCamera}>
                {t("perm.tryAgain")}
              </Button>
            </span>
          ) : showVideo ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                onPlaying={(event) => {
                  event.currentTarget.dataset.playing = "";
                }}
                className="absolute inset-0 size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
              />
              <p className="absolute inset-x-3 bottom-3 mx-auto w-fit rounded-md bg-scrim/60 px-3 py-1.5 text-center text-sm text-on-media">
                {t("perm.framingHint")}
              </p>
            </>
          ) : (
            <span className="flex flex-col items-center gap-3 px-6 text-center text-sm text-background/80">
              <span className="flex size-12 items-center justify-center rounded-full border border-background/30">
                <Camera aria-hidden className="size-5" />
              </span>
              {t("perm.previewEmpty")}
            </span>
          )}
        </div>
        <div className="flex min-h-12 items-center gap-3 px-2 py-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border">
            <Mic aria-hidden className="size-4" />
          </span>
          {micOn ? (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
              <LevelMeter level={level} className="w-auto min-w-32 flex-1" />
              <span role="status" className="flex items-center gap-1.5 text-sm">
                {heard ? (
                  <>
                    <DoneMark className="size-4" />
                    <span className="font-medium text-success">{t("perm.heard")}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">{t("perm.speakToTest")}</span>
                )}
              </span>
            </div>
          ) : (
            <span className="text-sm text-pretty text-muted-foreground">{t("perm.micEmpty")}</span>
          )}
        </div>
      </section>
    </div>
  );
}
