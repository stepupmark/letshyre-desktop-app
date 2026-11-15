import { Mic, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { hasSpeech } from "@shared/voice/speech";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LevelMeter, listenForSpeech } from "@/features/voice";

export type Recording = { audio: Uint8Array<ArrayBuffer>; mimeType: string; url: string };

type VoiceRecorderProps = {
  recording: Recording | null;
  onRecorded: (recording: Recording | null) => void;
};

const MIME_TYPE = "audio/webm;codecs=opus";

// Records one answer at a time. The stream is opened per recording and always closed again.
// A take with no speech in it is refused here, before it costs an upload.
export function VoiceRecorder({ recording, onRecorded }: VoiceRecorderProps) {
  const { t } = useTranslation("questions");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<"voice.errors.micUnavailable" | "voice.errors.noSound" | null>(
    null,
  );

  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (recorder?.state === "recording") recorder.stop();
    },
    [],
  );

  useEffect(
    () => () => {
      if (recording) URL.revokeObjectURL(recording.url);
    },
    [recording],
  );

  const start = async () => {
    setError(null);
    onRecorded(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("voice.errors.micUnavailable");
      return;
    }
    const listener = await listenForSpeech(stream, setLevel).catch(() => null);
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, { mimeType: MIME_TYPE });
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      setLevel(0);
      const speech = (await listener?.finish()) ?? null;
      const blob = new Blob(chunks, { type: MIME_TYPE });
      if (blob.size === 0 || (speech && !hasSpeech(speech))) {
        setError("voice.errors.noSound");
        return;
      }
      onRecorded({
        audio: new Uint8Array(await blob.arrayBuffer()),
        mimeType: MIME_TYPE,
        url: URL.createObjectURL(blob),
      });
    };
    recorderRef.current = recorder;
    recorder.start();
    setIsRecording(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {isRecording ? (
          <Button variant="destructive" onClick={() => recorderRef.current?.stop()}>
            <Square aria-hidden />
            {t("voice.stopRecording")}
          </Button>
        ) : recording ? (
          <Button variant="outline" onClick={() => void start()}>
            <RotateCcw aria-hidden />
            {t("voice.reRecord")}
          </Button>
        ) : (
          <Button onClick={() => void start()}>
            <Mic aria-hidden />
            {t("voice.startRecording")}
          </Button>
        )}
        {isRecording && <LevelMeter level={level} />}
        <p className="text-sm text-muted-foreground" role="status">
          {isRecording
            ? t("voice.recordingStatus")
            : recording
              ? t("voice.recordedStatus")
              : t("voice.readyStatus")}
        </p>
      </div>
      {recording && !isRecording && <audio controls src={recording.url} className="w-full" />}
      {error && <Alert>{t(error)}</Alert>}
    </div>
  );
}
