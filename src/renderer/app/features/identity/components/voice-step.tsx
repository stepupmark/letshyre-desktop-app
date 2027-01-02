import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { SetupBack, SetupContinue, SetupStep } from "@/features/setup";
import { useDevicesStore } from "@/features/permissions";
import { Panel } from "@/components/panel";
import { submitVoice } from "../services/identity.service";
import { identityKeys } from "../queries/identity.queries";
import { useVoiceRecorder } from "../hooks/use-voice-recorder";
import type { Recording } from "../stores/identity-takes.store";
import { submitErrorKey } from "../lib/identity-errors";
import { VoiceControls } from "./voice-controls";
import { VoiceStatus } from "./voice-status";

type VoiceStepProps = {
  // The take main already accepted, when the candidate stepped back to it.
  kept: Recording | null;
  enter: -1 | 0 | 1;
  onSubmitted: (recording: Recording) => void;
};

export function VoiceStep({ kept, enter, onSubmitted }: VoiceStepProps) {
  const { t } = useTranslation();
  const microphoneId = useDevicesStore((state) => state.microphoneId);
  const recorder = useVoiceRecorder(microphoneId, kept);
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
  const working = state === "starting" || state === "processing";
  const isRecording = state === "recording";
  const hasTake = state === "recorded" && recording !== null;

  const record = () => {
    submit.reset();
    void recorder.start();
  };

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
      enter={enter}
      error={submitError && t(submitError)}
      // Going back mid-take would drop it without a word.
      back={<SetupBack disabled={submit.isPending || working || isRecording} />}
      actions={
        <SetupContinue pending={submit.isPending} disabled={!hasTake} onClick={submitTake} />
      }
    >
      <Panel>
        <VoiceStatus recorder={recorder} />
        <div className="flex flex-col items-center gap-9 px-8 pt-13 pb-11 short:gap-7 short:pt-9 short:pb-7 cramped:gap-4 cramped:py-4">
          <blockquote className="max-w-prose text-center text-step font-medium text-balance before:content-['\201C'] after:content-['\201D']">
            {statement}
          </blockquote>
          <VoiceControls recorder={recorder} sending={submit.isPending} onRecord={record} />
        </div>
      </Panel>
    </SetupStep>
  );
}
