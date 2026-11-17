import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, Mic, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDevicesStore } from "@/features/permissions";
import { LevelMeter } from "@/features/voice";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitVoice } from "../api/identity.api";
import { MAX_RECORDING_MS, useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./DeviceRecovery";

const clock = (ms: number) => `0:${String(Math.floor(ms / 1000)).padStart(2, "0")}`;

type VoiceStepProps = { onSubmitted: () => void };

export function VoiceStep({ onSubmitted }: VoiceStepProps) {
  const { t } = useTranslation();
  const microphoneId = useDevicesStore((state) => state.microphoneId);
  const recorder = useVoiceRecorder(microphoneId);
  const statement = t("attestation.statement");
  const submit = useMutation({
    mutationKey: ["identity", "voice"],
    mutationFn: async (blob: Blob) =>
      submitVoice(new Uint8Array(await blob.arrayBuffer()), blob.type, statement, microphoneId),
  });

  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.voiceSubmitFailed")
    : null;
  const errorKey = recorder.error ?? submitError;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t("identity.voiceLabel")}</h2>
        <p className="text-sm text-muted-foreground">{t("identity.voiceSub")}</p>
      </div>
      <blockquote className="rounded-lg border-s-4 border-primary bg-accent p-4 text-lg">
        {statement}
      </blockquote>

      <div className="flex flex-wrap items-center gap-3">
        {recorder.state === "recording" ? (
          <Button variant="destructive" disabled={!recorder.canStop} onClick={recorder.stop}>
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
          <span className="font-mono text-sm text-muted-foreground" role="timer">
            {clock(recorder.elapsedMs)} / {clock(MAX_RECORDING_MS)}
          </span>
        )}
        {recorder.state === "recording" && <LevelMeter level={recorder.level} />}
        {recorder.state === "processing" && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            {t("identity.processing")}
          </span>
        )}
        {recorder.recording && (
          <audio
            controls
            controlsList="nodownload noplaybackrate"
            src={recorder.recording.url}
            aria-label={t("identity.listenBack")}
            className="h-10"
          />
        )}
      </div>

      {errorKey && <Alert>{t(errorKey)}</Alert>}
      <DeviceRecovery errorKey={errorKey} />

      <div className="flex justify-end">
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
      </div>
    </div>
  );
}
