import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { CODE_ANSWER_MAX } from "@shared/interview/interview.schema";
import {
  backspace,
  caretPosition,
  insertIndent,
  newline,
  shiftLines,
  typeChar,
  type Edit,
} from "../lib/code-editing";

type CodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  questionNumber: number;
};

// Pasting, cutting and dropping are off: the answer has to be typed here.
export function CodeEditor({ value, onChange, onBlur, questionNumber }: CodeEditorProps) {
  const { t } = useTranslation("questions");
  const [caret, setCaret] = useState(0);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const statusId = useId();

  const apply = (edit: Edit) => {
    if (edit.text.length > CODE_ANSWER_MAX) return;
    onChange(edit.text);
    setCaret(edit.start);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.selectionStart = edit.start;
      textareaRef.current.selectionEnd = edit.end;
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const { selectionStart: start, selectionEnd: end } = event.currentTarget;
    let edit: Edit | null = null;
    if (event.key === "Tab") {
      event.preventDefault();
      edit =
        start === end && !event.shiftKey
          ? insertIndent(value, start, end)
          : shiftLines(value, start, end, event.shiftKey);
    } else if (event.key === "Enter") {
      edit = newline(value, start, end);
    } else if (event.key === "Backspace") {
      edit = backspace(value, start, end);
    } else if (event.key.length === 1) {
      edit = typeChar(value, start, end, event.key);
    }
    if (!edit) return;
    event.preventDefault();
    apply(edit);
  };

  const lineCount = Math.max(1, value.split("\n").length);
  const { line, column } = caretPosition(value, Math.min(caret, value.length));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-80 overflow-hidden rounded-lg border bg-card focus-within:ring-2 focus-within:ring-ring">
        <div
          ref={gutterRef}
          aria-hidden
          className="w-12 overflow-hidden border-e bg-muted py-3 pe-3 text-end font-mono text-sm leading-6 text-muted-foreground select-none"
        >
          {Array.from({ length: lineCount }, (_, index) => (
            <div key={index}>{index + 1}</div>
          ))}
        </div>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setCaret(event.target.selectionStart);
          }}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
          onBlur={onBlur}
          maxLength={CODE_ANSWER_MAX}
          onKeyDown={onKeyDown}
          onScroll={(event) => {
            if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
          }}
          onPaste={(event) => {
            event.preventDefault();
            setPasteBlocked(true);
          }}
          onCopy={(event) => event.preventDefault()}
          onCut={(event) => event.preventDefault()}
          onDrop={(event) => event.preventDefault()}
          onContextMenu={(event) => event.preventDefault()}
          placeholder={t("code.placeholder")}
          aria-label={t("code.editorLabel", { number: questionNumber })}
          aria-describedby={statusId}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="flex-1 resize-none overflow-auto bg-transparent px-4 py-3 font-mono text-sm leading-6 whitespace-pre [tab-size:2] focus:outline-none"
        />
      </div>
      <p id={statusId} className="flex justify-between text-xs text-muted-foreground">
        <span>
          {t("code.position", { line, column })} ·{" "}
          {t("code.characters", { count: value.length, max: CODE_ANSWER_MAX })}
        </span>
        {pasteBlocked && <span role="status">{t("code.pasteDisabled")}</span>}
      </p>
    </div>
  );
}
