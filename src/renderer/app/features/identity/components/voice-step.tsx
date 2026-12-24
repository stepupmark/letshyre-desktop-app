import { useMutation } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SetupAction, SetupBack, SetupContinue, SetupStep } from "@/features/setup";
import { useDevicesStore } from "@/features/permissions";
import { Panel } from "@/components/panel";
import { RecordButton } from "@/components/record-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

type VoiceStepProps = {
  // The take main already accepted, when the candidate stepped back to it.
  kept: Recording | null;
  enter: -1 | 0 | 1;
  onSubmitted: (recording: Recording) => void;
};

const captionOf = ({ state, recording, canStop }: VoiceRecorder) => {
  if (state === "starting") return ["identity.starting", "identity.voiceHint"] as const;
  if (state === "processing") return ["identity.processing", null] as const;
  if (state === "recording") {
    return [
      "identity.recordingTitle",
      canStop ? "identity.stopWhenDone" : "identity.minRecording",
    ] as const;
  }
  return recording
    ? (["identity.recordedTitle", "identity.playbackHint"] as const)
    : (["identity.startRecording", "identity.voiceHint"] as const);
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
  const hasTake = state === "recorded" && recording !== null;
  const [title, note] = captionOf(recorder);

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
      back={<SetupBack disabled={submit.isPending || working || state === "recording"} />}
      actions={
        <>
          {hasTake && (
            <SetupAction
              variant="outline"
              disabled={submit.isPending}
              onClick={() => void recorder.start()}
            >
              <RotateCcw aria-hidden className="text-muted-foreground" />
              {t("identity.recordAgain")}
            </SetupAction>
          )}
          <SetupContinue pending={submit.isPending} disabled={!hasTake} onClick={submitTake} />
        </>
      }
    >
      <Panel className="flex flex-col items-center px-8 py-14 text-center short:py-9 cramped:py-5">
        <blockquote className="max-w-200 text-section font-medium text-balance before:content-['\201C'] after:content-['\201D']">
          {statement}
        </blockquote>
        <div className="mt-9 mb-4 short:mt-7 cramped:mt-4">
          <RecordButton
            state={
              working
                ? "working"
                : state === "recording"
                  ? "recording"
                  : hasTake
                    ? "recorded"
                    : "ready"
            }
            url={recording?.url ?? null}
            disabled={submit.isPending || (state === "recording" && !recorder.canStop)}
            onStart={() => void recorder.start()}
            onStop={recorder.stop}
          />
        </div>
        <div role="status" className="min-h-11">
          <p className="font-medium">{t(title)}</p>
          {note && (
            <p className="text-sm text-muted-foreground">
              {t(note, { seconds: MIN_RECORDING_MS / 1000 })}
            </p>
          )}
        </div>
      </Panel>
      {recorder.error && (
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>{t(recorder.error)}</AlertDescription>
        </Alert>
      )}
      <div className="mt-4 empty:hidden">
        <DeviceRecovery errorKey={recorder.error ?? submitError} />
      </div>
    </SetupStep>
  );
}
