import { Check, CircleAlert, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { DevicePicker } from "@/features/permissions";
import type { VoiceRecorder } from "../hooks/use-voice-recorder";
import { StateHeader } from "./state-header";

const TITLES = {
  idle: "identity.readyToRecord",
  starting: "identity.starting",
  recording: "identity.recordingTitle",
  processing: "identity.processing",
  recorded: "identity.recordedTitle",
} as const;

function Mark({ state, error }: Pick<VoiceRecorder, "state" | "error">) {
  if (state === "starting" || state === "processing") return <Spinner show />;
  if (state === "recorded") return <Check aria-hidden className="size-4.5" strokeWidth={2.5} />;
  if (state === "recording") {
    return (
      <span aria-hidden className="relative m-1 size-2.5 rounded-full bg-destructive">
        <span className="absolute -inset-1 animate-breath rounded-full bg-destructive motion-reduce:hidden" />
      </span>
    );
  }
  const Icon = error ? CircleAlert : Mic;
  return <Icon aria-hidden className="size-4.5" />;
}

export function VoiceStatus({ recorder }: { recorder: VoiceRecorder }) {
  const { t } = useTranslation();
  const { state, error, heard } = recorder;
  return (
    <StateHeader
      tone={
        error
          ? "danger"
          : state === "recording"
            ? "recording"
            : state === "recorded"
              ? "success"
              : "neutral"
      }
      mark={<Mark state={state} error={error} />}
      text={
        <>
          {t(error ? "identity.notRecorded" : TITLES[state])}
          {state === "recording" && heard && (
            <span className="text-sm font-normal text-foreground">{t("identity.heard")}</span>
          )}
        </>
      }
    >
      {/* A take belongs to the microphone it was made with. */}
      {state === "idle" && (
        <div className="max-w-72 min-w-0">
          <DevicePicker kind="microphone" />
        </div>
      )}
    </StateHeader>
  );
}
