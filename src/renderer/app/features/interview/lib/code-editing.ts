// Editor keystrokes for the code answer box, ported from the interview site's codeEditing.js.
export const INDENT = "  ";

export type Edit = { text: string; start: number; end: number };

const PAIRS: Readonly<Record<string, string>> = {
  "(": ")",
  "[": "]",
  "{": "}",
  '"': '"',
  "'": "'",
  "`": "`",
};
const CLOSERS = new Set([")", "]", "}"]);
const QUOTES = new Set(['"', "'", "`"]);
const WORD = /[\w$]/;

const lineStartOf = (text: string, pos: number): number => text.lastIndexOf("\n", pos - 1) + 1;

const replace = (text: string, from: number, to: number, insert: string, caret: number): Edit => ({
  text: text.slice(0, from) + insert + text.slice(to),
  start: caret,
  end: caret,
});

export const insertIndent = (text: string, start: number, end: number): Edit =>
  replace(text, start, end, INDENT, start + INDENT.length);

// Shifts every line the selection touches, so selected code is never replaced.
export const shiftLines = (
  text: string,
  start: number,
  end: number,
  outdent: boolean,
): Edit | null => {
  const lineStart = lineStartOf(text, start);
  const lastChar = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const nextBreak = text.indexOf("\n", lastChar);
  const blockEnd = nextBreak === -1 ? text.length : nextBreak;

  const deltas: number[] = [];
  const lines = text
    .slice(lineStart, blockEnd)
    .split("\n")
    .map((line) => {
      if (!outdent) {
        deltas.push(INDENT.length);
        return INDENT + line;
      }
      const removed = line.startsWith(INDENT) ? INDENT.length : line.startsWith(" ") ? 1 : 0;
      deltas.push(-removed);
      return line.slice(removed);
    });

  const total = deltas.reduce((sum, delta) => sum + delta, 0);
  if (total === 0) return null;
  const newStart = Math.max(lineStart, start + (deltas[0] ?? 0));
  return {
    text: text.slice(0, lineStart) + lines.join("\n") + text.slice(blockEnd),
    start: newStart,
    end: start === end ? newStart : Math.max(newStart, end + total),
  };
};

export const newline = (text: string, start: number, end: number): Edit => {
  const line = text.slice(lineStartOf(text, start), start);
  const indent = /^[ \t]*/.exec(line)?.[0] ?? "";
  const trimmed = line.trimEnd();
  const opensBlock = /[{[(:]$/.test(trimmed);
  const splitsPair = /[{[(]$/.test(trimmed) && CLOSERS.has(text[end] ?? "");
  const insert = `\n${indent}${opensBlock ? INDENT : ""}`;
  return replace(
    text,
    start,
    end,
    insert + (splitsPair ? `\n${indent}` : ""),
    start + insert.length,
  );
};

export const backspace = (text: string, start: number, end: number): Edit | null => {
  if (start !== end || start === 0) return null;
  const close = PAIRS[text[start - 1] ?? ""];
  if (!close || close !== text[start]) return null;
  return replace(text, start - 1, start + 1, "", start - 1);
};

export const typeChar = (text: string, start: number, end: number, ch: string): Edit | null => {
  const prev = text[start - 1];
  const next = text[end];

  if (start === end && next === ch && (CLOSERS.has(ch) || QUOTES.has(ch))) {
    return { text, start: start + 1, end: start + 1 };
  }
  if (ch === "}" && start === end) {
    const lineStart = lineStartOf(text, start);
    const before = text.slice(lineStart, start);
    if (!before || before.trim()) return null;
    const kept = before.slice(0, Math.max(0, before.length - INDENT.length));
    return replace(text, lineStart, start, `${kept}}`, lineStart + kept.length + 1);
  }

  const close = PAIRS[ch];
  if (!close) return null;
  if (start !== end) {
    return {
      text: text.slice(0, start) + ch + text.slice(start, end) + close + text.slice(end),
      start: start + 1,
      end: end + 1,
    };
  }
  if (next && WORD.test(next)) return null;
  if (QUOTES.has(ch) && prev && WORD.test(prev)) return null;
  return replace(text, start, end, ch + close, start + 1);
};

export const caretPosition = (text: string, pos: number) => ({
  line: text.slice(0, pos).split("\n").length,
  column: pos - lineStartOf(text, pos) + 1,
});
