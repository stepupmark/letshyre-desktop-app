import type { ReactNode } from "react";
import type { Question } from "@shared/interview/interview.schema";
import type { useAnswerDraft } from "../hooks/use-answer-draft";
import type { AnswerKind } from "../lib/answer-kind";
import { CodeEditor } from "./code-editor";
import { OptionList } from "./option-list";
import { TextAnswer } from "./text-answer";
import type { Recording } from "../hooks/use-answer-recorder";
import { VoiceRecorder } from "./voice-recorder";

type AnswerFieldProps = {
  kind: AnswerKind;
  question: Question;
  questionNumber: number;
  label: string;
  draft: ReturnType<typeof useAnswerDraft>;
  recording: Recording | null;
  onRecorded: (take: Recording) => void;
  onPartial: (take: Pick<Recording, "audio" | "mimeType"> | null) => void;
  onClosed: (take: Pick<Recording, "audio" | "mimeType"> | null) => void;
  onTaking: (taking: boolean) => void;
  remainingMs: number;
  practice: boolean;
  paused: boolean;
  isLast: boolean;
  sent: boolean;
  onSkip: () => void;
  editorAction: ReactNode;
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
  onClosed,
  onTaking,
  remainingMs,
  practice,
  paused,
  isLast,
  sent,
  onSkip,
  editorAction,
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
          action={editorAction}
          errorId={errorId}
        />
      );
    case "voice":
      return (
        <VoiceRecorder
          recording={recording}
          onRecorded={onRecorded}
          onPartial={onPartial}
          onClosed={onClosed}
          onTaking={onTaking}
          remainingMs={remainingMs}
          maxTakeMs={practice ? 30_000 : undefined}
          paused={paused}
          isLast={isLast}
          sent={sent}
          onSkip={onSkip}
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
