import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, Mic, RotateCcw, Square } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useTranslation } from "react-i18next";
import { SetupBack, SetupContinue, SetupStep } from "@/features/setup";
import { useDevicesStore } from "@/features/permissions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLeavingProps } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, fadeRise } from "@/lib/motion";
import { submitVoice } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import {
  MIN_RECORDING_MS,
  useVoiceRecorder,
  type VoiceRecorder,
} from "../hooks/use-voice-recorder";
import type { Recording } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./device-recovery";
import { VoiceBar } from "./voice-bar";

type VoiceStepProps = {
  // The take main already accepted, when the candidate stepped back to it.
  kept: Recording | null;
  onSubmitted: (recording: Recording) => void;
};

const captionKey = ({ state, recording, canStop }: VoiceRecorder) => {
  if (state === "processing") return "identity.processing";
  if (state === "recording") return canStop ? "identity.stopWhenDone" : "identity.minRecording";
  return recording ? "identity.playbackHint" : "identity.voiceHint";
};

export function VoiceStep({ kept, onSubmitted }: VoiceStepProps) {
  const { t } = useTranslation();
  const microphoneId = useDevicesStore((state) => state.microphoneId);
  const recorder = useVoiceRecorder(microphoneId, kept);
  const leaving = useLeavingProps();
  const statement = t("attestation.statement");
  const submit = useMutation({
    mutationKey: identityKeys.voice(),
    mutationFn: async (blob: Blob) =>
      submitVoice(new Uint8Array(await blob.arrayBuffer()), blob.type, statement, microphoneId),
  });

  const { state, recording } = recorder;
  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.voiceSubmitFailed")
    : null;
  const reading = state === "recording";
  const live = reading || state === "processing";
  // Going back mid-take would drop it without a word.
  const busyRecording = live || state === "starting";
  const hasTake = Boolean(recording) && !live;

  const submitTake = () => {
    if (!recording) return;
    // The same take main already accepted needs no second upload.
    if (recording === kept) onSubmitted(recording);
    else submit.mutate(recording.blob, { onSuccess: () => onSubmitted(recording) });
  };

  return (
    <SetupStep
      title={t("identity.voiceTitle")}
      lead={t("identity.sidebarVoiceDesc")}
      error={submitError && t(submitError)}
      status={t(captionKey(recorder), { seconds: MIN_RECORDING_MS / 1000 })}
      back={<SetupBack disabled={submit.isPending || busyRecording} />}
      actions={
        hasTake ? (
          <>
            <Button
              variant="outline"
              disabled={submit.isPending}
              onClick={() => void recorder.start()}
            >
              <RotateCcw aria-hidden />
              {t("identity.reRecord")}
            </Button>
            <SetupContinue
              pending={submit.isPending}
              disabled={state !== "recorded"}
              onClick={submitTake}
            >
              {recording === kept ? undefined : t("identity.submitSample")}
            </SetupContinue>
          </>
        ) : live ? (
          <Button
            variant="outline"
            className="relative overflow-hidden"
            disabled={!recorder.canStop || state === "processing"}
            onClick={recorder.stop}
          >
            {/* Fills over the first seconds, showing how long until Stop works. */}
            <m.span
              aria-hidden
              className="absolute inset-0 origin-left bg-destructive/10 rtl:origin-right"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: Math.min(1, recorder.elapsedMs / MIN_RECORDING_MS) }}
              transition={{ duration: duration.fast, ease: "linear" }}
            />
            {state === "processing" ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Square aria-hidden className="fill-destructive text-destructive" />
            )}
            {t("identity.stopRecording")}
          </Button>
        ) : (
          <Button disabled={state === "starting"} onClick={() => void recorder.start()}>
            {state === "starting" ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Mic aria-hidden />
            )}
            {state === "starting"
              ? t("identity.starting")
              : recorder.error
                ? t("identity.recordAgain")
                : t("identity.startRecording")}
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {/* Lights up while the candidate reads, so it is clear which words are being taken. */}
        <figure
          className={cn(
            "flex flex-col gap-3 rounded-xl border bg-card px-6 py-5 transition-colors duration-(--duration-slow)",
            reading && "border-primary bg-brand-muted",
          )}
        >
          <figcaption className="flex min-h-6 items-center gap-2 text-sm font-medium text-muted-foreground">
            <Mic aria-hidden className={cn("size-4", reading && "text-primary")} />
            {t("identity.readAloud")}
            {reading && (
              <Badge variant="outline" className="ms-1 h-6 gap-1.5 bg-card px-2.5 text-foreground">
                <span
                  aria-hidden
                  className="size-1.5 animate-pulse rounded-full bg-destructive motion-reduce:animate-none"
                />
                {t("identity.voiceState.recording")}
              </Badge>
            )}
          </figcaption>
          <blockquote className="text-xl leading-relaxed font-medium text-pretty">
            {statement}
          </blockquote>
        </figure>

        <VoiceBar recorder={recorder} />

        <AnimatePresence initial={false}>
          {recorder.error && (
            <m.div
              key={recorder.error}
              variants={fadeRise}
              initial="hidden"
              animate="shown"
              exit="gone"
              {...leaving}
            >
              <Alert variant="destructive">
                <AlertDescription>{t(recorder.error)}</AlertDescription>
              </Alert>
            </m.div>
          )}
        </AnimatePresence>
        <DeviceRecovery errorKey={recorder.error ?? submitError} />
      </div>
    </SetupStep>
  );
}
