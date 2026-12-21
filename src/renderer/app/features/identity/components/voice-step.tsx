import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, RotateCcw } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useTranslation } from "react-i18next";
import { SetupAction, SetupBack, SetupContinue, SetupStep } from "@/features/setup";
import { useDevicesStore } from "@/features/permissions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFirstTime, useLeavingProps } from "@/components/motion";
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
  const play = useFirstTime("voice-step");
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
          <SetupContinue
            pending={submit.isPending}
            disabled={state !== "recorded"}
            onClick={submitTake}
          >
            {recording === kept ? undefined : t("identity.submitSample")}
          </SetupContinue>
        ) : (
          <span className="relative inline-flex">
            {reading && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 animate-breath rounded-lg border border-primary motion-reduce:hidden"
              />
            )}
            <SetupAction
              className="relative gap-2.5 overflow-hidden"
              disabled={
                state === "starting" || state === "processing" || (reading && !recorder.canStop)
              }
              onClick={reading ? recorder.stop : () => void recorder.start()}
            >
              {/* Fills over the first seconds, showing how long until Stop works. */}
              {live && (
                <m.span
                  aria-hidden
                  className="absolute inset-0 origin-left bg-primary-foreground/15 rtl:origin-right"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.min(1, recorder.elapsedMs / MIN_RECORDING_MS) }}
                  transition={{ duration: duration.fast, ease: "linear" }}
                />
              )}
              {state === "starting" || state === "processing" ? (
                <LoaderCircle aria-hidden className="relative animate-spin" />
              ) : (
                <span
                  aria-hidden
                  className={cn(
                    "relative size-3.25 rounded-full bg-destructive transition-[border-radius,transform,background-color] duration-(--duration-slow) ease-(--ease-out)",
                    reading && "scale-[0.86] rounded-xs bg-primary-foreground",
                  )}
                />
              )}
              <span className="relative">
                {live
                  ? t("identity.stopRecording")
                  : state === "starting"
                    ? t("identity.starting")
                    : recorder.error
                      ? t("identity.recordAgain")
                      : t("identity.startRecording")}
              </span>
            </SetupAction>
          </span>
        )
      }
    >
      <div className={cn("flex flex-col gap-4", play && "animate-item-reveal")}>
        {/* Lights up while the candidate reads, so it is clear which words are being taken. */}
        <figure
          className={cn(
            "rounded-xl border bg-subtle px-6 py-5 transition-colors duration-200",
            reading && "border-primary/45 bg-card",
          )}
        >
          <figcaption className="mb-2.5 flex min-h-5.5 items-center gap-2 text-xs font-medium text-muted-foreground">
            {t("identity.readAloud")}
            {reading && (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-foreground">
                <span
                  aria-hidden
                  className="size-1.5 animate-pulse rounded-full bg-destructive motion-reduce:animate-none"
                />
                {t("identity.voiceState.recording")}
              </span>
            )}
          </figcaption>
          <blockquote className="text-base leading-normal font-medium text-pretty before:content-['\201C'] after:content-['\201D'] sm:text-lg">
            {statement}
          </blockquote>
        </figure>

        <VoiceBar
          recorder={recorder}
          action={
            hasTake && (
              <Button
                variant="ghost"
                size="sm"
                disabled={submit.isPending}
                onClick={() => void recorder.start()}
              >
                <RotateCcw aria-hidden />
                {t("identity.reRecord")}
              </Button>
            )
          }
        />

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
