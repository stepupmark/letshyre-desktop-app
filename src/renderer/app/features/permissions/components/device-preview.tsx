import { Camera, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LevelMeter } from "@/features/voice";
import { Button } from "@/components/ui/button";
import { useDevicePreview } from "../hooks/use-device-preview";
import { useDevicesStore } from "../stores/devices.store";

// Its own component because the mic level redraws it every frame.
export function DevicePreview({ cameraOn, micOn }: { cameraOn: boolean; micOn: boolean }) {
  const { t } = useTranslation();
  const { cameraId, microphoneId } = useDevicesStore();
  const { videoRef, level, cameraError, retryCamera } = useDevicePreview(
    { on: cameraOn, id: cameraId },
    { on: micOn, id: microphoneId },
  );

  return (
    <section
      aria-label={t("perm.previewLabel")}
      className="flex flex-col overflow-hidden rounded-xl border bg-card"
    >
      <div className="relative grid aspect-video place-items-center bg-interview-panel text-background">
        {cameraOn && cameraError ? (
          <span className="flex flex-col items-center gap-3 px-6 text-center text-sm text-background/80">
            <span role="alert">{t(cameraError, { label: t("perm.cameraName") })}</span>
            <Button size="sm" variant="secondary" onClick={retryCamera}>
              {t("perm.tryAgain")}
            </Button>
          </span>
        ) : cameraOn ? (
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
        ) : (
          <span className="flex flex-col items-center gap-2 px-6 text-center text-sm text-background/80">
            <Camera aria-hidden className="size-6" />
            {t("perm.previewEmpty")}
          </span>
        )}
      </div>
      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-t bg-surface-tint px-4 py-2 text-sm">
        <Mic aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        {micOn ? (
          <>
            <LevelMeter level={level} />
            <span className="text-muted-foreground">{t("perm.speakToTest")}</span>
          </>
        ) : (
          <span className="text-muted-foreground">{t("perm.micEmpty")}</span>
        )}
      </div>
    </section>
  );
}
