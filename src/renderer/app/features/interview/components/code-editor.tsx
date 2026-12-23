import { useId, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { CODE_ANSWER_MAX } from "@shared/interview/interview.schema";
import { Button } from "@/components/ui/button";
import {
  backspace,
  caretPosition,
  insertIndent,
  newline,
  shiftLines,
  typeChar,
  type Edit,
} from "../lib/code-editing";
import { guardedInputProps } from "../lib/guarded-input";

const HISTORY_LIMIT = 200;
// Letters typed this close together undo as one word, not one at a time.
const WORD_GAP_MS = 1000;

type CodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  questionNumber: number;
  errorId?: string | undefined;
};

export function CodeEditor({ value, onChange, onBlur, questionNumber, errorId }: CodeEditorProps) {
  const { t } = useTranslation("questions");
  const [caret, setCaret] = useState(0);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const [tabMovesFocus, setTabMovesFocus] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const statusId = useId();
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const escaped = useRef(false);
  const typedAt = useRef(-Infinity);

  const change = (next: string, typing = false) => {
    const at = performance.now();
    if (!typing || at - typedAt.current > WORD_GAP_MS) {
      past.current.push(value);
      if (past.current.length > HISTORY_LIMIT) past.current.shift();
    }
    typedAt.current = typing ? at : -Infinity;
    future.current = [];
    onChange(next);
  };

  const travel = (from: typeof past, to: typeof past) => {
    const previous = from.current.pop();
    if (previous === undefined) return;
    to.current.push(value);
    typedAt.current = -Infinity;
    onChange(previous);
  };

  const apply = (edit: Edit) => {
    if (edit.text.length > CODE_ANSWER_MAX) return;
    // The caret moves in the same task as the text, or the next key lands in the wrong place.
    flushSync(() => {
      if (edit.text !== value) change(edit.text);
      setCaret(edit.start);
    });
    textareaRef.current?.setSelectionRange(edit.start, edit.end);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    const wasEscaped = escaped.current;
    escaped.current = event.key === "Escape";
    if (event.key === "Tab" && (wasEscaped || tabMovesFocus)) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase();
      const redo = key === "y" || (key === "z" && event.shiftKey);
      if (key === "z" || key === "y") {
        event.preventDefault();
        if (redo) travel(future, past);
        else travel(past, future);
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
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
    <div className="relative flex min-h-72 flex-1 flex-col overflow-hidden rounded-lg border border-code-border bg-code text-code-foreground after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] focus-within:after:ring-3 focus-within:after:ring-ring focus-within:after:ring-inset xl:not-cramped:min-h-0 xl:not-cramped:rounded-none xl:not-cramped:border-0">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-code-border bg-code-gutter px-3 py-1.5">
        <span className="text-sm font-medium text-code-muted-foreground">{t("code.yourCode")}</span>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={tabMovesFocus}
          className="min-h-7 text-sm text-code-foreground hover:bg-code-selection/60 hover:text-code-foreground aria-pressed:bg-code-selection"
          onClick={() => setTabMovesFocus(!tabMovesFocus)}
        >
          {t("code.tabMovesFocus", { defaultValue: "Tab moves focus" })}
        </Button>
      </div>
      <div className="flex min-h-0 flex-1">
        <div
          aria-hidden
          className="relative w-12 shrink-0 border-e border-code-border bg-code-gutter font-mono text-mono text-code-muted-foreground select-none"
        >
          <div ref={gutterRef} className="absolute inset-0 overflow-hidden py-3 pe-3 text-end">
            {Array.from({ length: lineCount }, (_, index) => (
              <div key={index}>{index + 1}</div>
            ))}
          </div>
        </div>
        {/* oxlint-disable-next-line local/no-bare-controls -- it shares one frame, scroll and focus ring with the line numbers */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => {
            const input = event.nativeEvent;
            const typing =
              input instanceof InputEvent &&
              input.inputType === "insertText" &&
              /^\S+$/.test(input.data ?? "");
            change(event.target.value, typing);
            setCaret(event.target.selectionStart);
          }}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
          onBlur={onBlur}
          maxLength={CODE_ANSWER_MAX}
          onKeyDown={onKeyDown}
          onScroll={(event) => {
            if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
          }}
          {...guardedInputProps}
          onPaste={(event) => {
            event.preventDefault();
            setPasteBlocked(true);
          }}
          placeholder={t("code.placeholder")}
          aria-label={t("code.editorLabel", { number: questionNumber })}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId ? `${errorId} ${statusId}` : statusId}
          className="min-w-0 flex-1 resize-none overflow-auto bg-transparent px-4 py-3 font-mono text-mono whitespace-pre [tab-size:2] caret-code-foreground selection:bg-code-selection placeholder:text-code-muted-foreground focus:outline-none"
        />
      </div>
      <p
        id={statusId}
        className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-code-border bg-code-gutter px-3 py-2 text-sm text-code-muted-foreground"
      >
        <span className="font-figures">
          {t("code.position", { line, column })} ·{" "}
          {t("code.characters", { count: value.length, max: CODE_ANSWER_MAX })}
        </span>
        <span>
          {tabMovesFocus
            ? t("code.tabFocusHint", { defaultValue: "Use Tab or Shift+Tab to leave the editor." })
            : t("code.leaveHint")}
        </span>
        {pasteBlocked && (
          <span role="status" className="w-full font-medium text-code-foreground">
            {t("code.pasteDisabled")}
          </span>
        )}
      </p>
    </div>
  );
}
