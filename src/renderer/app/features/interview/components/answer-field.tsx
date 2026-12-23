import type { Question } from "@shared/interview/interview.schema";
import type { useAnswerDraft } from "../hooks/use-answer-draft";
import type { AnswerKind } from "../lib/answer-kind";
import { CodeEditor } from "./code-editor";
import { OptionList } from "./option-list";
import { TextAnswer } from "./text-answer";
import { VoiceRecorder, type Recording } from "./voice-recorder";

type AnswerFieldProps = {
  kind: AnswerKind;
  question: Question;
  questionNumber: number;
  label: string;
  draft: ReturnType<typeof useAnswerDraft>;
  recording: Recording | null;
  onRecorded: (take: Recording) => void;
  onPartial: (take: Pick<Recording, "audio" | "mimeType"> | null) => void;
  remainingMs: number;
  practice: boolean;
  errorId: string | undefined;
};

export function AnswerField({
  kind,
  question,
  questionNumber,
  label,
  draft,
  recording,
  onRecorded,
  onPartial,
  remainingMs,
  practice,
  errorId,
}: AnswerFieldProps) {
  switch (kind) {
    case "options":
      return (
        <OptionList
          options={question.options}
          selected={draft.answer}
          onSelect={draft.choose}
          label={label}
          errorId={errorId}
        />
      );
    case "code":
      return (
        <CodeEditor
          value={draft.answer}
          onChange={draft.edit}
          onBlur={draft.flushDraft}
          questionNumber={questionNumber}
          errorId={errorId}
        />
      );
    case "voice":
      return (
        <VoiceRecorder
          recording={recording}
          onRecorded={onRecorded}
          onPartial={onPartial}
          remainingMs={remainingMs}
          maxTakeMs={practice ? 30_000 : undefined}
          errorId={errorId}
        />
      );
    default:
      return (
        <TextAnswer
          value={draft.answer}
          onChange={draft.edit}
          onBlur={draft.flushDraft}
          errorId={errorId}
        />
      );
  }
}
