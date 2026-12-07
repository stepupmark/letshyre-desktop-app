import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, Mic, Square } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SetupStep } from "@/features/setup";
import { formatClock } from "@/lib/format-clock";
import { useDevicesStore } from "@/features/permissions";
import { LevelMeter } from "@/features/voice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitVoice } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { MAX_RECORDING_MS, MIN_RECORDING_MS, useVoiceRecorder } from "../hooks/use-voice-recorder";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./device-recovery";

type VoiceStepProps = { progress: ReactNode; onSubmitted: () => void };

export function VoiceStep({ progress, onSubmitted }: VoiceStepProps) {
  const { t } = useTranslation();
  const microphoneId = useDevicesStore((state) => state.microphoneId);
  const recorder = useVoiceRecorder(microphoneId);
  const minId = useId();
  const statement = t("attestation.statement");
  const submit = useMutation({
    mutationKey: identityKeys.voice(),
    mutationFn: async (blob: Blob) =>
      submitVoice(new Uint8Array(await blob.arrayBuffer()), blob.type, statement, microphoneId),
  });

  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.voiceSubmitFailed")
    : null;
  const errorKey = recorder.error ?? submitError;

  return (
    <SetupStep
      title={t("identity.title")}
      lead={t("identity.sidebarVoiceDesc")}
      status={recorder.recording ? t("identity.voiceReady") : t("identity.voiceNeeded")}
      actions={
        <Button
          disabled={!recorder.recording || submit.isPending}
          onClick={() => {
            if (recorder.recording) {
              submit.mutate(recorder.recording.blob, { onSuccess: onSubmitted });
            }
          }}
        >
          {submit.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
          {submit.isPending ? t("identity.submitting") : t("languageSelection.continue")}
        </Button>
      }
    >
      {progress}
      <section className="flex flex-col gap-5 rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{t("identity.voiceLabel")}</h2>
          <p className="text-sm text-pretty text-muted-foreground">{t("identity.voiceSub")}</p>
        </div>
        <blockquote className="rounded-lg border-s-4 border-primary bg-surface-tint px-5 py-4 text-lg leading-relaxed text-pretty">
          {statement}
        </blockquote>

        <div className="flex min-h-12 flex-wrap items-center gap-4">
          {recorder.state === "recording" ? (
            <Button
              variant="destructive"
              disabled={!recorder.canStop}
              aria-describedby={recorder.canStop ? undefined : minId}
              onClick={recorder.stop}
            >
              <Square aria-hidden />
              {t("identity.stopRecording")}
            </Button>
          ) : (
            <Button
              variant={recorder.recording ? "outline" : "default"}
              disabled={
                submit.isPending || recorder.state === "starting" || recorder.state === "processing"
              }
              onClick={() => void recorder.start()}
            >
              <Mic aria-hidden />
              {recorder.state === "starting"
                ? t("identity.starting")
                : recorder.recording
                  ? t("identity.retake")
                  : t("identity.startRecording")}
            </Button>
          )}
          {recorder.state === "recording" && (
            <>
              <span
                className="flex items-center gap-2 text-sm font-medium tabular-nums"
                role="timer"
              >
                <span aria-hidden className="size-2 rounded-full bg-destructive" />
                {formatClock(recorder.elapsedMs, { round: Math.floor })} /{" "}
                {formatClock(MAX_RECORDING_MS)}
              </span>
              <LevelMeter level={recorder.level} />
              {!recorder.canStop && (
                <span id={minId} className="text-sm text-muted-foreground">
                  {t("identity.minRecording", { seconds: MIN_RECORDING_MS / 1000 })}
                </span>
              )}
            </>
          )}
          {recorder.state === "processing" && (
            <span className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              {t("identity.processing")}
            </span>
          )}
          {recorder.recording && recorder.state !== "recording" && (
            <audio
              controls
              controlsList="nodownload noplaybackrate"
              src={recorder.recording.url}
              aria-label={t("identity.listenBack")}
              className="h-10 min-w-0 flex-1"
            />
          )}
        </div>
      </section>

      {errorKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(errorKey)}</AlertDescription>
        </Alert>
      )}
      <DeviceRecovery errorKey={errorKey} />
    </SetupStep>
  );
}
