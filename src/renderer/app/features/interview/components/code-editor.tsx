import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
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
  action: ReactNode;
  errorId?: string | undefined;
};

export function CodeEditor({
  value,
  onChange,
  onBlur,
  questionNumber,
  action,
  errorId,
}: CodeEditorProps) {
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
    <div className="flex min-h-72 flex-1 flex-col md:not-cramped:min-h-0">
      <div className="border-y">
        <div className="mx-auto flex min-h-11 w-full max-w-interview flex-wrap items-center gap-x-1 px-5 py-1 text-sm transition-opacity duration-(--duration-base) in-data-sent:opacity-50 sm:px-8 lg:px-12">
          <span className="me-auto font-semibold">{t("code.yourCode")}</span>
          <Button
            type="button"
            variant="ghost"
            aria-pressed={tabMovesFocus}
            className="font-normal text-muted-foreground aria-pressed:bg-brand-muted aria-pressed:text-brand-text"
            onClick={() => setTabMovesFocus(!tabMovesFocus)}
          >
            {t("code.tabMovesFocus")}
          </Button>
          {action}
        </div>
      </div>
      <div className="min-h-0 flex-1 bg-code text-code-foreground transition-colors duration-(--duration-base) in-data-sent:bg-subtle">
        <div className="mx-auto flex h-full w-full max-w-interview px-5 sm:px-8 lg:px-12">
          <div
            aria-hidden
            className="relative w-7 shrink-0 font-mono text-mono text-code-muted-foreground select-none"
          >
            <div ref={gutterRef} className="absolute inset-0 overflow-hidden py-4 text-start">
              {Array.from({ length: lineCount }, (_, index) => (
                <div key={index}>{index + 1}</div>
              ))}
            </div>
          </div>
          {/* oxlint-disable-next-line local/no-bare-controls -- it shares one frame and scroll with the line numbers */}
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
            className="min-w-0 flex-1 resize-none overflow-auto bg-transparent px-3 py-4 font-mono text-mono whitespace-pre [tab-size:2] caret-code-foreground selection:bg-code-selection placeholder:text-code-muted-foreground focus:outline-none"
          />
        </div>
      </div>
      <div className="border-t text-sm text-muted-foreground">
        <p
          id={statusId}
          className="mx-auto flex min-h-10 w-full max-w-interview flex-wrap items-center justify-between gap-x-4 px-5 py-1.5 transition-opacity duration-(--duration-base) in-data-sent:opacity-50 sm:px-8 lg:px-12"
        >
          {pasteBlocked ? (
            <span role="status" className="font-medium text-foreground">
              {t("code.pasteDisabled")}
            </span>
          ) : (
            <span className="font-figures">{t("code.position", { line, column })}</span>
          )}
          <span>{t(tabMovesFocus ? "code.tabFocusHint" : "code.leaveHint")}</span>
        </p>
      </div>
    </div>
  );
}
