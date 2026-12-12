import { useMutation } from "@tanstack/react-query";
import { Mic } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { SetupBack, SetupStep } from "@/features/setup";
import { useDevicesStore } from "@/features/permissions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner, useLeavingProps } from "@/components/motion";
import { cn } from "@/lib/cn";
import { fadeRise } from "@/lib/motion";
import { submitVoice } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { useVoiceRecorder } from "../hooks/use-voice-recorder";
import type { Recording } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { DeviceRecovery } from "./device-recovery";
import { VoiceDeck } from "./voice-deck";

type VoiceStepProps = {
  progress: ReactNode;
  // The take main already accepted, when the candidate stepped back to it.
  kept: Recording | null;
  onSubmitted: (recording: Recording) => void;
};

export function VoiceStep({ progress, kept, onSubmitted }: VoiceStepProps) {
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

  const submitError = submit.isError
    ? submitErrorKey(submit.error, "identity.voiceSubmitFailed")
    : null;
  const errorKey = recorder.error ?? submitError;
  const reading = recorder.state === "recording";

  return (
    <SetupStep
      title={t("identity.title")}
      lead={t("identity.sidebarVoiceDesc")}
      status={recorder.recording ? t("identity.voiceReady") : t("identity.voiceNeeded")}
      back={<SetupBack disabled={submit.isPending} />}
      actions={
        <Button
          disabled={!recorder.recording || recorder.state !== "recorded" || submit.isPending}
          onClick={() => {
            const { recording } = recorder;
            if (!recording) return;
            // The same take main already accepted needs no second upload.
            if (recording === kept) onSubmitted(recording);
            else submit.mutate(recording.blob, { onSuccess: () => onSubmitted(recording) });
          }}
        >
          <Spinner show={submit.isPending} />
          {submit.isPending ? t("identity.submitting") : t("languageSelection.continue")}
        </Button>
      }
    >
      {progress}
      <section className="flex flex-col gap-5 rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <SectionTitle size="label">{t("identity.voiceLabel")}</SectionTitle>
          <p className="text-sm text-pretty text-muted-foreground">{t("identity.voiceSub")}</p>
        </div>

        {/* Lights up while the candidate reads, so it is clear which words are being taken. */}
        <figure
          className={cn(
            "flex flex-col gap-2 rounded-lg border bg-surface-tint px-5 py-4 transition-colors duration-(--duration-slow)",
            reading && "border-primary bg-brand-muted",
          )}
        >
          <figcaption className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Mic aria-hidden className={cn("size-4", reading && "text-primary")} />
            {t("identity.readAloud")}
          </figcaption>
          <blockquote className="text-xl leading-relaxed font-medium text-pretty">
            {statement}
          </blockquote>
        </figure>

        <VoiceDeck recorder={recorder} locked={submit.isPending} />

        <AnimatePresence initial={false}>
          {errorKey && (
            <m.div
              key={errorKey}
              variants={fadeRise}
              initial="hidden"
              animate="shown"
              exit="gone"
              {...leaving}
            >
              <Alert variant="destructive">
                <AlertDescription>{t(errorKey)}</AlertDescription>
              </Alert>
            </m.div>
          )}
        </AnimatePresence>
      </section>

      <DeviceRecovery errorKey={errorKey} />
    </SetupStep>
  );
}
